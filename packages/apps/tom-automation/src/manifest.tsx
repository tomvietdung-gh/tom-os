import React from 'react';
import { ArrowUpRight, LayoutDashboard, Terminal } from 'lucide-react';
import { defineTomApp, useTomShell } from '@tom-os/app-kit';
import { PageHeader } from '@tom-os/ui';

const Console: React.FC = () => {
  const { isGuestMode } = useTomShell();
  if (isGuestMode) return <div className="os-container"><p>Không gian điều phối chỉ dành cho chủ sở hữu.</p></div>;
  return (
    <div className="os-container">
      <PageHeader title="Automation Center" breadcrumbs={["Tom's OS", 'Công việc & AI']}
        subtitle="Điều phối tác vụ, kiểm tra workspace và phê duyệt tài liệu."/>
      <section className="os-card" style={{display:'grid',gap:12}}>
        <h2 className="os-card-title">Runtime trên máy cá nhân</h2>
        <p style={{color:'var(--muted)',margin:0}}>Console chạy riêng trên máy có repository và công cụ sản xuất. Không đưa dữ liệu công việc vào bản web công khai.</p>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
          <a className="btn btn-primary" href="http://127.0.0.1:5181/" target="_blank" rel="noopener noreferrer">Mở console local <ArrowUpRight size={15}/></a>
          <span className="os-badge info">Chưa xác minh kết nối</span>
        </div>
      </section>
      <section className="os-card" style={{display:'grid',gap:12,marginTop:16}}>
        <h2 className="os-card-title"><Terminal size={17}/> Khởi động</h2>
        <p style={{margin:0,color:'var(--muted)'}}>Trên cùng máy, cấu hình workspace riêng trong <code>automation/config.local.json</code>, sau đó chạy từ thư mục repo:</p>
        <pre style={{margin:0,padding:12,overflowX:'auto',background:'var(--surface-2)',borderRadius:'var(--radius-sm)'}}>npm run automation:start</pre>
        <p style={{margin:0,color:'var(--muted)'}}>Có thể kết nối Telegram riêng sau khi cấu hình token và ID chủ sở hữu. Console không tự đăng video hoặc gửi thông tin ra ngoài.</p>
      </section>
    </div>
  );
};
export default defineTomApp({
  id:'app-tom-automation',slug:'tom-automation',name:'Automation Center',
  tagline:'Điều phối và kiểm chứng workflow',shortDesc:'Hàng đợi, nhật ký, lịch chạy và phê duyệt qua runtime local riêng tư.',
  category:'Công việc & AI',visibility:'private',presetIcon:'sparkles',presetColor:'teal',
  sidebar:()=>[{title:'Automation',items:[{to:'/apps/run/tom-automation',label:'Tổng quan',icon:LayoutDashboard,end:true}]}],
  quickCommands:[{id:'cmd-automation',label:'Automation Center',subtitle:'Mở console điều phối',route:'/apps/run/tom-automation',keywords:['automation','workflow','agent']}],
  RootComponent:Console
});
