import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CloudUpload,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  downloadVaultBackup,
  useTomStore,
  type TomOSDataSnapshot,
} from '@tom-os/db';
import { PageHeader, THEME_OPTIONS, useTomUI } from '@tom-os/ui';
import { AiConversationFeed } from '../shell/AiSpotlightModal';

export const AssistantPage: React.FC = () => {
  const { data, signals } = useTomStore();

  return (
    <div className="os-container wide">
      <PageHeader
        breadcrumbs={['Tom’s OS', 'Intelligence']}
        title="Quân sư AI Toàn năng (Tom Chief of Staff)"
        subtitle="Đọc xuyên suốt Mục tiêu Quý, Tài sản ròng, Dự án kiếm tiền, Thói quen và Mạng lưới quan hệ của bạn để tham mưu chiến lược và thực thi đa tác vụ."
      />

      <div className="os-asymmetric">
        <div
          className="os-card"
          style={{
            padding: 0,
            height: 'calc(100vh - 220px)',
            minHeight: 520,
            overflow: 'hidden',
          }}
        >
          <AiConversationFeed />
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="os-card spotlight">
            <h3 className="os-card-title" style={{ marginBottom: 10 }}>
              <Sparkles size={16} style={{ color: 'var(--primary)' }} /> Kết nối MCP Nội bộ (Live)
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { name: 'Tom Compass', desc: `${data.goals.length} OKRs · ${data.tasks.length} Đầu việc` },
                { name: 'Tom Wealth & Ventures', desc: `${data.accounts.length} Tài khoản · ${data.ventures.length} Dự án` },
                { name: 'Tom Vitality & Circle', desc: `${data.habits.length} Thói quen · ${data.contacts.length} Liên hệ` },
                { name: 'Tom Brain Wiki', desc: `${data.notes.length} Tài liệu & Playbooks` },
                { name: 'Signal Engine', desc: `${signals.length} Tín hiệu ưu tiên đang hoạt động` },
              ].map((srv) => (
                <div
                  key={srv.name}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 8,
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{srv.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{srv.desc}</div>
                  </div>
                  <span className="os-badge ok">Connected</span>
                </div>
              ))}
            </div>
          </div>

          <div className="os-card">
            <h3 className="os-card-title" style={{ marginBottom: 8 }}>
              Ví dụ Câu lệnh Đa Tác Vụ
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--muted)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>"Chi 180k ăn trưa cùng đối tác và nhắc ngày mai gửi bản đề xuất"</li>
              <li>"Nhận 15 triệu dự án AI SaaS và đầu tư 10 triệu mua ETF"</li>
              <li>"Xếp lịch 09:00-11:00 hoàn thiện kiến trúc sản phẩm mới"</li>
              <li>"Ghi chú ý tưởng: Xây công cụ tự động phân tích báo cáo tài chính"</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};

export const VaultSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    data,
    syncStatus,
    lastSyncedAt,
    triggerCloudSync,
    importVaultSnapshot,
    recordBackupTimestamp,
    resetToCleanVault,
  } = useTomStore();
  const { theme, setTheme, privacyMasked, togglePrivacyMask, pushToast } = useTomUI();
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as TomOSDataSnapshot;
        if (!parsed || !Array.isArray(parsed.goals)) {
          throw new Error('Invalid snapshot');
        }
        importVaultSnapshot(parsed);
        pushToast({
          title: 'Khôi phục Life Vault thành công!',
          description: parsed.appStorage
            ? 'Đã nạp lại toàn bộ dữ liệu OS + tiến độ MTT Poker Academy.'
            : 'Toàn bộ dữ liệu cuộc sống của bạn đã được nạp lại.',
        });
      } catch {
        pushToast({
          title: 'File sao lưu không hợp lệ',
          description: 'Vui lòng chọn đúng file JSON xuất từ Tom’s OS.',
          tone: 'urgent',
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="os-container">
      <PageHeader
        breadcrumbs={['Tom’s OS', 'System & Data Sovereignty']}
        title="Cài đặt Hệ điều hành & Kho Lưu Trữ Bất Tử (Life Vault)"
        subtitle="Bạn nắm toàn quyền sở hữu 100% dữ liệu cuộc đời mình — hoạt động tốc độ 0ms trên thiết bị, đồng bộ PostgreSQL Cloud và xuất bản sao lưu bất kỳ lúc nào."
      />

      <div className="os-grid-2">
        {/* Theme Studio */}
        <section className="os-card">
          <div className="os-card-head">
            <h2 className="os-card-title">
              <Palette size={17} style={{ color: 'var(--primary)' }} /> 4 Chủ đề Cảm xúc (Multi-Theme Engine)
            </h2>
          </div>
          <div className="os-grid-2" style={{ gap: 10 }}>
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`os-card interactive ${theme === opt.id ? 'spotlight' : ''}`}
                style={{ padding: 12, textAlign: 'left' }}
                onClick={(e) => setTheme(opt.id, { clientX: e.clientX, clientY: e.clientY })}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      background: opt.swatch,
                      border: '1px solid var(--border-strong)',
                    }}
                  />
                  <span style={{ fontWeight: 700, fontSize: 13.5 }}>{opt.label}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{opt.desc}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Privacy & Cloud Sync */}
        <section className="os-card">
          <div className="os-card-head">
            <h2 className="os-card-title">
              <ShieldCheck size={17} style={{ color: 'var(--primary)' }} /> Bảo mật Văn phòng &amp; Đồng bộ Đám mây
            </h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--surface-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Chế độ Privacy Mask (Phím tắt Alt + P)</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Tự động làm mờ toàn bộ số dư tài sản &amp; thu nhập khi mở máy nơi đông người.
                </div>
              </div>
              <button type="button" className="btn btn-soft" onClick={togglePrivacyMask}>
                {privacyMasked ? <Eye size={14} /> : <EyeOff size={14} />}
                {privacyMasked ? 'Đang ẩn số' : 'Đang hiện số'}
              </button>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--surface-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Đồng bộ PostgreSQL Cloud (/api/sync)</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Trạng thái: <strong>{syncStatus === 'cloud_synced' ? `Đã đồng bộ lúc ${lastSyncedAt}` : 'Local-First 0ms (Sẵn sàng)'}</strong>
                </div>
              </div>
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  const ok = await triggerCloudSync();
                  pushToast({
                    title: ok ? 'Đã đồng bộ lên PostgreSQL Cloud!' : 'Đã lưu an toàn trên Local IndexedDB',
                    description: ok
                      ? 'Bản ghi mới nhất đã được đẩy lên máy chủ.'
                      : 'Khi cấu hình DATABASE_URL trên Vercel, dữ liệu sẽ tự động đồng bộ đa thiết bị.',
                  });
                }}
              >
                <CloudUpload size={14} /> Đồng bộ ngay
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Data Sovereignty Export / Import */}
      <section className="os-card">
        <div className="os-card-head">
          <h2 className="os-card-title">
            <Download size={17} style={{ color: 'var(--primary)' }} /> Sao lưu &amp; Khôi phục Dữ liệu Vĩnh viễn (10+ Năm)
          </h2>
          <span className="os-badge ok">
            {data.lastBackupAt
              ? `Sao lưu gần nhất: ${new Date(data.lastBackupAt).toLocaleDateString('vi-VN')}`
              : 'Zero Vendor Lock-in'}
          </span>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--muted)' }}>
          Xuất toàn bộ Mục tiêu, Tài sản, Giao dịch, Kỷ niệm, CRM, Kho tri thức và cả tiến độ học <strong>MTT Poker Academy</strong> ra tệp chuẩn để cất giữ riêng trên máy hoặc Google Drive cá nhân.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              downloadVaultBackup(data, 'json');
              recordBackupTimestamp();
              pushToast({
                title: 'Đã tải xuống gói JSON Life Vault đầy đủ',
                description: 'Bao gồm toàn bộ dữ liệu OS và tiến độ MTT Poker Academy.',
              });
            }}
          >
            <FileJson size={15} /> Xuất Full Backup (.json)
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => {
              downloadVaultBackup(data, 'markdown');
              recordBackupTimestamp();
              pushToast({ title: 'Đã tải xuống Báo cáo Cuộc đời (.md)' });
            }}
          >
            <FileText size={15} /> Xuất Sổ tay Markdown (.md)
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => importInputRef.current?.click()}
          >
            <Upload size={15} /> Khôi phục từ file Backup (.json)
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportJson}
          />

          <button
            type="button"
            className="btn btn-soft"
            onClick={() => navigate('/onboarding')}
          >
            <Sparkles size={14} /> Chạy lại Thiết lập nhanh (Onboarding)
          </button>

          <button
            type="button"
            className="btn btn-ghost"
            style={{ marginLeft: 'auto', color: 'var(--danger-fg)' }}
            onClick={() => {
              if (!window.confirm('Xóa trắng toàn bộ dữ liệu hiện tại để thiết lập lại từ đầu?')) return;
              resetToCleanVault();
              pushToast({ title: 'Đã dọn sạch toàn bộ dữ liệu!' });
              navigate('/onboarding');
            }}
          >
            <RotateCcw size={14} /> Xóa trắng &amp; thiết lập lại từ đầu
          </button>
        </div>
      </section>
    </div>
  );
};
