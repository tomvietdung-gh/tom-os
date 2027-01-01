import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, mkdir, symlink, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Queue } from './queue.mjs';
import { validateConfig, enqueueSchedules, runWorkflow } from './workflows.mjs';
import { createRuntime,processOne } from './server.mjs';
import { botCommand, telegramConfigured } from './telegram.mjs';
const makeConfig = root => validateConfig({workspaces:[{id:'pilot',label:'Pilot',root,statusFiles:['STATUS.md'],reviewFiles:['PACKAGE.md'],staleAfterDays:7}],
  schedules:[{workspace:'pilot',workflow:'repo-brief',everyMinutes:60,enabled:true}]});
const job=()=>({workspace:'pilot',workflow:'repo-brief'});
async function fixture(t) {
  const root=await mkdtemp(path.join(os.tmpdir(),'tom-auto-test-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await writeFile(path.join(root,'STATUS.md'),'# Status\n**Cập nhật:** 2026-12-21\n- Waiting');
  await writeFile(path.join(root,'PACKAGE.md'),'# Package\nDraft evidence');
  return root;
}
function memory(t,clock) {const q=new Queue(':memory:',{clock});t.after(()=>q.close());return q;}

test('enqueue idempotency is scoped to workspace and workflow',t=>{
  const q=memory(t);
  const a=q.enqueue({...job(),key:'x'}),b=q.enqueue({...job(),key:'x'});
  assert.equal(a.id,b.id);assert.equal(b.created,false);
  assert.notEqual(q.enqueue({...job(),workspace:'other',key:'x'}).id,a.id);
  assert.throws(()=>q.enqueue({...job(),workflow:'shell'}));
});
test('persistence across process restarts and atomic claim between connections',async t=>{
  const root=await fixture(t),file=path.join(root,'queue.sqlite');
  let a=new Queue(file);const id=a.enqueue(job()).id;a.close();
  a=new Queue(file);const b=new Queue(file);t.after(()=>{a.close();b.close()});
  const c=a.claim();assert.equal(c.id,id);assert.equal(b.claim(),null);
  a.complete(id,c.lease_token,{ok:true});assert.equal(b.get(id).status,'succeeded');
});
test('expired lease fencing; no stale completion',t=>{
  let now=0;const q=memory(t,()=>now),id=q.enqueue(job()).id,first=q.claim({leaseMs:100});
  now=101;const second=q.claim({leaseMs:100});assert.equal(second.id,id);
  assert.throws(()=>q.complete(id,first.lease_token,{}));
  q.complete(id,second.lease_token,{ok:true});assert.equal(q.get(id).attempts,2);
});
test('retry bounded and backoff observed',t=>{
  let now=0;const q=memory(t,()=>now),id=q.enqueue({...job(),maxAttempts:2}).id;
  let claim=q.claim();assert.equal(q.fail(id,claim.lease_token,'temporary'),'queued');assert.equal(q.claim(),null);
  now=5000;claim=q.claim();assert.equal(q.fail(id,claim.lease_token,'again'),'failed');assert.equal(q.claim(),null);
});
test('review gate binds exact result digest and cannot approve twice',t=>{
  const q=memory(t),id=q.enqueue({...job(),workflow:'review-bundle'}).id,c=q.claim();
  assert.equal(q.complete(id,c.lease_token,{files:['draft']}).status,'awaiting_approval');
  assert.throws(()=>q.decide(id,'0'.repeat(64),'approved'));
  const hash=q.get(id).result_digest;assert.equal(q.decide(id,hash,'approved').status,'approved');
  assert.throws(()=>q.decide(id,hash,'approved'));
  assert.ok(q.snapshot().events.some(e=>e.kind==='approved'&&e.details.digest===hash));
});
test('scheduler only queues one job per current bucket',async t=>{
  const config=makeConfig(await fixture(t)),q=memory(t,()=>0);
  enqueueSchedules(q,config,0);enqueueSchedules(q,config,12000);
  assert.equal(q.snapshot().counts.queued,1);
  enqueueSchedules(q,config,3600000);assert.equal(q.snapshot().counts.queued,2);
  assert.throws(()=>validateConfig({...config,schedules:[{workspace:'pilot',workflow:'review-bundle',everyMinutes:60,enabled:true}]}));
});
test('stale status and missing date are explicit; sources not edited',async t=>{
  const root=await fixture(t),config=makeConfig(root),original=await readFile(path.join(root,'STATUS.md'),'utf8');
  const result=await runWorkflow(config,job(),Date.parse('2027-01-01T12:00Z'));
  assert.equal(result.files[0].sourceUpdated,'2026-12-21');assert.equal(result.files[0].stale,true);
  assert.equal(result.remoteVerified,false);assert.ok(result.flags.some(x=>x.includes('STATUS')));
  assert.equal(await readFile(path.join(root,'STATUS.md'),'utf8'),original);
  await writeFile(path.join(root,'STATUS.md'),'# Status\nNo explicit date');
  const next=await runWorkflow(config,job());assert.equal(next.files[0].stale,null);
});
test('review blocked when artifact missing',async t=>{
  const root=await fixture(t),config=makeConfig(root);
  await rm(path.join(root,'PACKAGE.md'));await assert.rejects(runWorkflow(config,{...job(),workflow:'review-bundle'}),/incomplete/);
});
test('rejects traversal, symlink escapes, and arbitrary workflow',async t=>{
  const root=await fixture(t),config=makeConfig(root);
  assert.throws(()=>validateConfig({...config,workspaces:[{...config.workspaces[0],statusFiles:['../private.md']}]}));
  await symlink(os.tmpdir(),path.join(root,'outside'),'dir');
  const bad=validateConfig({...config,workspaces:[{...config.workspaces[0],statusFiles:['outside/payload']} ]});
  await assert.rejects(runWorkflow(config,{...job(),workflow:'exec'}),/Unknown/);
  const outside=await mkdtemp(path.join(os.tmpdir(),'outside-'));
  t.after(()=>rm(outside,{recursive:true,force:true}));
  await writeFile(path.join(outside,'secret.md'),'private');
  await symlink(path.join(outside,'secret.md'),path.join(root,'escaped.md'));
  const escapeConfig=validateConfig({...config,workspaces:[{...config.workspaces[0],statusFiles:['escaped.md']}]});
  await assert.rejects(runWorkflow(escapeConfig,job()),/leaves workspace/);
});
test('Telegram rejects other users/groups; command retried is idempotent',async t=>{
  const q=memory(t),config=makeConfig(await fixture(t)),ctx={queue:q,config};
  const m={from:{id:1},chat:{id:1,type:'private'},message_id:5,text:'/run pilot'};
  assert.equal(botCommand(ctx,m,'2'),null);assert.equal(botCommand(ctx,{...m,chat:{id:1,type:'group'}},'1'),null);
  assert.match(botCommand(ctx,m,'1'),/Job:/);botCommand(ctx,m,'1');assert.equal(q.snapshot().counts.queued,1);
  assert.equal(telegramConfigured({}),null);assert.throws(()=>telegramConfigured({TOM_AUTOMATION_BOT_TOKEN:'token'}));
});
test('HTTP end-to-end with local origin, queue worker and approval',async t=>{
  const root=await fixture(t),config=makeConfig(root);config.schedules=[];
  const q=memory(t),runtime=await createRuntime({config,queue:q,port:0,runWorker:false});t.after(()=>runtime.close());
  const base='http://127.0.0.1:'+runtime.port;
  const post=(url,body,origin=base)=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
  assert.equal((await fetch(base+'/')).status,200);
  assert.equal((await post('/api/run',job(),'https://evil.example')).status,403);
  assert.equal((await post('/api/run',{...job(),workflow:'shell'})).status,400);
  const started=await post('/api/run',{...job(),workflow:'review-bundle',requestId:'api-test'});assert.equal(started.status,202);
  const {id}=await started.json();assert.equal(await processOne(q,config),true);
  const snap=await (await fetch(base+'/api/snapshot')).json();assert.equal(snap.jobs[0].status,'awaiting_approval');
  assert.equal(snap.health.livePublishing,false);const hash=snap.jobs[0].result_digest;
  assert.equal((await post('/api/review',{id,digest:'0'.repeat(64),decision:'approved'})).status,400);
  assert.equal((await post('/api/review',{id,digest:hash,decision:'approved'})).status,200);
  assert.equal(q.get(id).status,'approved');
});
