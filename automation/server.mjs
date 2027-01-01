import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Queue,WORKFLOWS } from './queue.mjs';
import { validateConfig,runWorkflow,enqueueSchedules } from './workflows.mjs';
import { telegramConfigured,runTelegram } from './telegram.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
function json(res,code,body) {
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  if(!(req.headers['content-type'] || '').startsWith('application/json')) throw new Error('JSON required');
  let bytes=0;const chunks=[];
  for await(const chunk of req) {
    bytes+=chunk.length;
    if(bytes>8192) throw new Error('Request too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function processOne(queue,config,runner=runWorkflow) {
  const job=queue.claim();
  if(!job) return false;
  try {
    const result=await runner(config,job);
    queue.complete(job.id,job.lease_token,result);
  } catch(e) {
    try {queue.fail(job.id,job.lease_token,e?.message || 'Workflow failed');}
    catch { /* Stale workers must not overwrite a newer attempt. */ }
  }
  return true;
}

export async function createRuntime({config,queue,port=5181,telegram=null,tickMs=2000,runWorker=true}) {
  const html=await readFile(path.join(here,'dashboard.html'));
  const controller=new AbortController();
  let active=false,heartbeat=null,lastWorkerError=null,botTask;
  const tick=async()=>{
    if(active||controller.signal.aborted) return;
    active=true;
    try {
      enqueueSchedules(queue,config);
      await processOne(queue,config);
      heartbeat=new Date().toISOString();
      lastWorkerError=null;
    } catch {lastWorkerError=new Date().toISOString();}
    finally{active=false;}
  };
  const http=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const host=req.headers.host;
    // Reject DNS rebinding and browser cross-origin mutations. Never bind to public interfaces.
    const actualPort=http.address()?.port ?? port;
    const expected='127.0.0.1:'+actualPort;
    if(host!==expected){json(res,403,{error:'Loopback only'});return;}
    if(req.method==='POST'&&req.headers.origin!=='http://'+expected){json(res,403,{error:'Same-origin required'});return;}
    try {
      if(req.method==='GET'&&req.url==='/'){
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return;
      }
      if(req.method==='GET'&&req.url==='/api/snapshot'){
        json(res,200,{...queue.snapshot(),workspaces:config.workspaces.map(({id,label})=>({id,label})),
          workflows:WORKFLOWS,schedules:config.schedules,health:{heartbeat,lastWorkerError,
            botConfigured:Boolean(telegram),botLastOk:queue.getMeta('telegram_last_ok'),
            botLastError:queue.getMeta('telegram_last_error'),mode:'local',livePublishing:false}});return;
      }
      if(req.method==='POST'&&req.url==='/api/run'){
        const body=await readJson(req);
        if(!config.workspaces.some(w=>w.id===body.workspace)||!Object.hasOwn(WORKFLOWS,body.workflow)){
          json(res,400,{error:'Unknown workspace/workflow'});return;
        }
        const result=queue.enqueue({workspace:body.workspace,workflow:body.workflow,actor:'local-owner',key:body.requestId});
        json(res,202,result);return;
      }
      if(req.method==='POST'&&req.url==='/api/review'){
        const body=await readJson(req);
        json(res,200,queue.decide(body.id,body.digest,body.decision,'local-owner'));return;
      }
      json(res,404,{error:'Not found'});
    } catch(e) {
      // Avoid emitting file paths, credentials or request data in errors.
      json(res,400,{error:'Request refused. Check input or whether review is still pending.'});
    }
  });
  await new Promise((resolve,reject)=>{http.once('error',reject);http.listen(port,'127.0.0.1',resolve);});
  const timer=runWorker?setInterval(()=>void tick(),tickMs):null;
  if(runWorker)void tick();
  if(telegram)botTask=runTelegram({queue,config},telegram,controller.signal);
  return {port:http.address().port,tick,async close(){
    controller.abort();if(timer)clearInterval(timer);
    await new Promise(resolve=>http.close(resolve));
    while(active)await new Promise(resolve=>setTimeout(resolve,25));
    if(botTask)await botTask;
  }};
}
async function main() {
  const configFlag=process.argv.indexOf('--config');
  const cfgPath=configFlag>=0?process.argv[configFlag+1]:path.join(here,'config.local.json');
  const config=validateConfig(JSON.parse(await readFile(cfgPath,'utf8')));
  const dir=path.resolve(process.env.TOM_AUTOMATION_DATA_DIR||path.join(here,'runtime'));
  await mkdir(dir,{recursive:true,mode:0o700});
  const queue=new Queue(path.join(dir,'jobs.sqlite'));
  if(process.argv.includes('--once')){
    // One-off dry-run/pilot: queue and execute configured read-only repo briefs, no bot or network.
    try {
      const ids=config.workspaces.map(w=>queue.enqueue({workspace:w.id,workflow:'repo-brief',actor:'cli'}).id);
      // Dedicated one-off runtime needs no daemon. Process currently queued work, all handlers are read-only.
      while(await processOne(queue,config)){}
      const jobs=ids.map(id=>queue.get(id));console.log(JSON.stringify(jobs,null,2));
      if(jobs.some(j=>j?.status!=='succeeded'))process.exitCode=1;
    } finally {queue.close();}
    return;
  }
  const port=Number(process.env.TOM_AUTOMATION_PORT||5181);
  if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid local port');
  const runtime=await createRuntime({config,queue,port,telegram:telegramConfigured()});
  console.log('Tom Automation: http://127.0.0.1:'+runtime.port);
  let ending=false;
  const stop=async()=>{if(ending)return;ending=true;await runtime.close();queue.close();};
  process.once('SIGINT',()=>void stop());process.once('SIGTERM',()=>void stop());
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) {
  main().catch(()=>{console.error('Cannot start. Check the local config, paths, port and Node version.');process.exitCode=1;});
}
