// Optional outbound integration: only explicitly configured private owner chat may issue commands.
export function telegramConfigured(env=process.env) {
  const token=env.TOM_AUTOMATION_BOT_TOKEN, user=env.TOM_AUTOMATION_TELEGRAM_USER_ID;
  if (!token && !user) return null;
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token) || !/^\d+$/.test(user || ''))
    throw new Error('Set both bot token and numeric owner user ID');
  return {token,user};
}
const formatJob = j => j ? [
  j.id, j.workspace+' / '+j.workflow, 'Trạng thái: '+j.status,
  ...(j.result?.flags || []), ...(j.result?.files || []).map(f=>f.path+': '+f.state+(f.sourceUpdated?' ('+f.sourceUpdated+')':'')),
  j.result?.conclusion, j.error&&'Lỗi: '+j.error,
  j.status==='awaiting_approval' && '/approve '+j.id+' '+j.result_digest,
].filter(Boolean).join('\n').slice(0,3800) : 'Không tìm thấy job.';

export function botCommand({queue,config},message,owner) {
  if(!message || message.chat?.type!=='private' || String(message.from?.id)!==owner ||
     String(message.chat?.id)!==owner || typeof message.text!=='string') return null;
  const [command,...args]=message.text.trim().split(/\s+/);
  if(command==='/start'||command==='/help') return '/status — job mới nhất\n/run <workspace> — kiểm tra repo\n/review <workspace> — tạo bản kiểm tra tài liệu\n/job <id> — chi tiết\n/approve <id> <digest> — ghi nhận duyệt hash, không xuất bản\n/reject <id> <digest> — từ chối';
  if(command==='/status') {
    const {jobs,counts}=queue.snapshot(8);
    return ['Workspace: '+config.workspaces.map(w=>w.id).join(', '),
      'Đang chờ: '+(counts.queued||0)+' | Đang chạy: '+(counts.running||0)+' | Cần duyệt: '+(counts.awaiting_approval||0),
      ...jobs.map(j=>j.id+' '+j.workspace+' '+j.status)].join('\n').slice(0,3800);
  }
  if(command==='/job'&&args.length===1) return formatJob(queue.get(args[0]));
  if(['/run','/review'].includes(command)&&args.length===1) {
    if(!config.workspaces.some(w=>w.id===args[0])) return 'Workspace không hợp lệ.';
    const job=queue.enqueue({workspace:args[0],workflow:command==='/run'?'repo-brief':'review-bundle',
      key:'telegram-'+message.message_id,actor:'telegram-owner'});
    return 'Job: '+job.id+'\n/job '+job.id;
  }
  if(['/approve','/reject'].includes(command)&&args.length===2) {
    const j=queue.decide(args[0],args[1],command==='/approve'?'approved':'rejected','telegram-owner');
    return 'Đã ghi nhận '+j.status+'. Không có thao tác xuất bản.';
  }
  return 'Lệnh không hợp lệ. /help';
}

export async function runTelegram(context,credentials,signal) {
  const {queue}=context;
  const request=async(method,body,timeout=35000)=>{
    const res=await fetch('https://api.telegram.org/bot'+credentials.token+'/'+method,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
      signal:AbortSignal.any([signal,AbortSignal.timeout(timeout)])
    });
    if(!res.ok) throw new Error('Telegram API returned '+res.status);
    const result=await res.json();
    if(!result.ok) throw new Error('Telegram API failed');
    return result.result;
  };
  let offset=Number(queue.getMeta('telegram_offset') || 0);
  while(!signal.aborted) {
    try {
      const updates=await request('getUpdates',{offset,timeout:25,allowed_updates:['message']});
      for(const update of updates) {
        let reply;
        try { reply=botCommand(context,update.message,credentials.user); }
        catch { reply='Không thực hiện được. Kiểm tra workspace hoặc hash duyệt.'; }
        if(reply) await request('sendMessage',{chat_id:Number(credentials.user),text:reply},15000);
        offset=update.update_id+1;
        queue.setMeta('telegram_offset',offset);
      }
      queue.setMeta('telegram_last_ok',Date.now());
    } catch {
      if(!signal.aborted) {
        queue.setMeta('telegram_last_error',Date.now());
        await new Promise(resolve=>setTimeout(resolve,3500));
      }
    }
  }
}
