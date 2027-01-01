import { realpath, stat, open } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { WORKFLOWS } from './queue.mjs';
const exec = promisify(execFile);
const MAX_BYTES = 512_000;
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const safeRel = (v) => typeof v === 'string' && v.length > 0 && v.length < 240 &&
  !path.isAbsolute(v) && !v.includes('\\') && !v.includes(':') &&
  v.split('/').every(p => p && p !== '.' && p !== '..');

export function validateConfig(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.workspaces) || !raw.workspaces.length)
    throw new Error('Configure at least one workspace');
  const seen = new Set();
  const workspaces = raw.workspaces.map(w => {
    if (!w || !SLUG.test(w.id) || seen.has(w.id) || typeof w.root !== 'string' ||
        !path.isAbsolute(w.root) || typeof w.label !== 'string' || !w.label.trim() || w.label.length > 80)
      throw new Error('Invalid or duplicate workspace');
    seen.add(w.id);
    const files = w.statusFiles || [];
    const review = w.reviewFiles || [];
    for (const list of [files,review]) if (!Array.isArray(list) || list.length > 20 || !list.every(safeRel))
      throw new Error('Use up to 20 safe, relative file paths per list');
    if (!files.length) throw new Error('At least one status file required');
    const staleAfterDays = w.staleAfterDays ?? 7;
    if (!Number.isInteger(staleAfterDays) || staleAfterDays < 1 || staleAfterDays > 90) throw new Error('Invalid staleAfterDays');
    return {id:w.id,label:w.label,root:w.root,statusFiles:files,reviewFiles:review,staleAfterDays};
  });
  const schedules = (raw.schedules || []).map(s => {
    if (!seen.has(s.workspace) || !Object.hasOwn(WORKFLOWS,s.workflow) ||
      !WORKFLOWS[s.workflow].scheduled || !Number.isInteger(s.everyMinutes) ||
      s.everyMinutes < 15 || s.everyMinutes > 10080) throw new Error('Invalid read-only schedule');
    return {workspace:s.workspace,workflow:s.workflow,everyMinutes:s.everyMinutes,enabled:s.enabled === true};
  });
  const scheduleKeys = schedules.map(s=>s.workspace+':'+s.workflow);
  if (new Set(scheduleKeys).size !== scheduleKeys.length) throw new Error('Duplicate schedule');
  return {workspaces,schedules};
}

// Only configured relative files may be opened; realpath rejects symlinks escaping a workspace.
export async function inspectFile(root, relative, now, staleAfterDays) {
  if (!safeRel(relative)) throw new Error('Unsafe relative path');
  let actual;
  try { actual = await realpath(path.join(root,relative)); }
  catch(e) { if(e.code==='ENOENT') return {path:relative,state:'missing'}; throw e; }
  const rel = path.relative(root,actual);
  if (!rel || rel.startsWith('..'+path.sep) || rel === '..' || path.isAbsolute(rel))
    throw new Error('Configured file leaves workspace');
  const info = await stat(actual);
  if (!info.isFile() || info.size > MAX_BYTES) return {path:relative,state:'unsupported'};
  const file = await open(actual,'r');
  let bytes;
  try {
    const buffer=Buffer.alloc(MAX_BYTES+1);
    const {bytesRead}=await file.read(buffer,0,buffer.length,0);
    if (bytesRead>MAX_BYTES) return {path:relative,state:'unsupported'};
    bytes=buffer.subarray(0,bytesRead);
  } finally {await file.close();}
  const content=bytes.toString('utf8');
  const heading=content.split(/\r?\n/).find(line=>/^#\s/.test(line))?.replace(/^#\s+/,'').slice(0,150) || '';
  // Do not infer publishing status. Date must be explicitly tagged as the last update.
  const date=content.match(/(?:cập nhật(?: lần cuối)?|last updated|updated)\s*[:*\s–-]*?(\d{4}-\d{2}-\d{2})/i)?.[1] || null;
  const timestamp = date ? Date.parse(date+'T00:00:00Z') : NaN;
  const validDate = Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0,10) === date && timestamp<=now;
  const ageDays=validDate?Math.floor((now-timestamp)/86400000):null;
  return {path:relative,state:'read',heading,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),
    sourceUpdated:validDate?date:null,ageDays,stale:ageDays===null?null:ageDays>staleAfterDays};
}
async function git(root,args) {
  const result = await exec('git',['--no-optional-locks','-C',root,...args],{timeout:10_000,maxBuffer:64_000,windowsHide:true});
  return result.stdout.trim();
}
export async function runWorkflow(config, job, now=Date.now()) {
  const workspace=config.workspaces.find(w=>w.id===job.workspace);
  if (!workspace || !Object.hasOwn(WORKFLOWS,job.workflow)) throw new Error('Unknown workspace or workflow');
  const root=await realpath(workspace.root);
  let revision=null,dirty=null,commitDate=null;
  try {
    const gitRoot=await realpath(await git(root,['rev-parse','--show-toplevel']));
    if(gitRoot!==root) throw new Error('Workspace must be repo root');
    revision=await git(root,['rev-parse','HEAD']);
    commitDate=await git(root,['show','-s','--format=%cI','HEAD']);
    dirty=Boolean(await git(root,['status','--porcelain','--untracked-files=normal']));
  } catch { /* A folder is allowed, but never claim it is a verified Git checkout. */ }
  const paths=job.workflow==='review-bundle'?workspace.reviewFiles:workspace.statusFiles;
  if (!paths.length) throw new Error('No review files configured');
  const files=await Promise.all(paths.map(p=>inspectFile(root,p,now,workspace.staleAfterDays)));
  const flags=[];
  if(!revision) flags.push('Không xác minh được commit Git local.');
  if(dirty) flags.push('Repo có thay đổi local; không tự pull hoặc ghi đè.');
  if(files.some(f=>f.state!=='read')) flags.push('Thiếu hoặc không đọc được tài liệu đã cấu hình.');
  if(job.workflow==='repo-brief') {
    if(files.some(f=>f.stale===true)) flags.push('Có STATUS quá cũ; cần đối chiếu lại tiến độ thực tế.');
    if(files.some(f=>f.state==='read' && f.ageDays===null)) flags.push('Có STATUS không xác định rõ ngày cập nhật.');
  }
  if(job.workflow==='review-bundle' && files.some(f=>f.state!=='read')) throw new Error('Review blocked: incomplete artifact set');
  return {
    workspace:workspace.id,workflow:job.workflow,checkedAt:new Date(now).toISOString(),
    revision,commitDate,dirty,remoteVerified:false,files,flags,
    conclusion:job.workflow==='review-bundle'
      ? 'Chỉ kiểm tra sự tồn tại và hash của tài liệu. Không phải xác nhận chất lượng nội dung hay quyền xuất bản.'
      : 'Ảnh chụp trạng thái local. Không xác nhận trạng thái đăng, render hay remote.',
  };
}

export function enqueueSchedules(queue,config,now=Date.now()) {
  const out=[];
  for (const s of config.schedules) if(s.enabled) {
    const bucket=Math.floor(now/(s.everyMinutes*60_000));
    out.push(queue.enqueue({workspace:s.workspace,workflow:s.workflow,key:'schedule-'+s.everyMinutes+'-'+bucket,actor:'scheduler'}));
  }
  return out;
}
