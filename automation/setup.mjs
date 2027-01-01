import { access,writeFile,realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateConfig } from './workflows.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
async function main(){
  const [repoPath,channel,...flags]=process.argv.slice(2);
  if(!repoPath||!channel||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(channel)||flags.some(f=>f!=='--schedule'))
    throw new Error('Usage: npm run automation:setup -- "<repo path>" <channel-slug> [--schedule]');
  const root=await realpath(path.resolve(repoPath));
  const statusFiles=['STATUS.md','channels/'+channel+'/STATUS.md'];
  const reviewFiles=['channels/'+channel+'/STATUS.md','channels/'+channel+'/DECISIONS.md'];
  for(const file of [...new Set([...statusFiles,...reviewFiles])])await access(path.join(root,file));
  const config=validateConfig({workspaces:[{id:channel,label:channel,root,statusFiles,reviewFiles,staleAfterDays:7}],
    schedules:[{workspace:channel,workflow:'repo-brief',everyMinutes:1440,enabled:flags.includes('--schedule')}]});
  await writeFile(path.join(here,'config.local.json'),JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log('Đã tạo automation/config.local.json. Không ghi đè config cũ. Chạy npm run automation:check để kiểm tra.');
}
main().catch(e=>{console.error(e.code==='EEXIST'?'Config local đã tồn tại. Sửa file hiện tại thay vì ghi đè.':e.message);process.exitCode=1;});
