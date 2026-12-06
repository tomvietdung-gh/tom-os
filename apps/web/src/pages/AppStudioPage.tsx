import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Link2,
  Lock,
  Palette,
  Pencil,
  Pin,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  useTomStore,
  type AppCategory,
  type AppIntegrationLevel,
  type AppVisibility,
  type InstalledPlatformApp,
  type PresetColorKey,
  type PresetIconKey,
} from '@tom-os/db';
import {
  CustomAppTile,
  EmptyState,
  Modal,
  PageHeader,
  PRESET_COLOR_SWATCHES,
  PRESET_ICON_LIST,
  SuiteAppGlyph,
  useTomUI,
} from '@tom-os/ui';

const APP_CATEGORIES: AppCategory[] = [
  'Công việc & AI',
  'Tài chính & Đầu tư',
  'Đời sống & Sức khỏe',
  'Tiện ích mở rộng',
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const AppStudioPage: React.FC = () => {
  const {
    data,
    registerPlatformApp,
    updatePlatformApp,
    deletePlatformApp,
    toggleStarApp,
    toggleTopbarPinApp,
    recordAppLaunch,
  } = useTomStore();
  const { pushToast } = useTomUI();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [scopeTab, setScopeTab] = useState<'all' | 'native' | 'bridge' | 'shared'>('all');
  const [query, setQuery] = useState('');
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Publishing Studio State
  const [formLevel, setFormLevel] = useState<AppIntegrationLevel>('bridge');
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formUrl, setFormUrl] = useState('https://');
  const [formTagline, setFormTagline] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formImpact, setFormImpact] = useState('');
  const [formCategory, setFormCategory] = useState<AppCategory>('Công việc & AI');
  const [formVisibility, setFormVisibility] = useState<AppVisibility>('private');
  const [formSharedEmails, setFormSharedEmails] = useState('');
  const [formIconMode, setFormIconMode] = useState<'preset' | 'upload'>('preset');
  const [formIcon, setFormIcon] = useState<PresetIconKey>('sparkles');
  const [formColor, setFormColor] = useState<PresetColorKey>('amber');
  const [formUploadedUrl, setFormUploadedUrl] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);

  const openCreateStudio = (defaultLevel: AppIntegrationLevel = 'bridge') => {
    setEditingId(null);
    setFormLevel(defaultLevel);
    setFormName('');
    setFormSlug('');
    setFormUrl(defaultLevel === 'native' ? '/apps/run/' : 'https://');
    setFormTagline('');
    setFormDesc('');
    setFormImpact('');
    setFormCategory('Công việc & AI');
    setFormVisibility('private');
    setFormSharedEmails('');
    setFormIconMode('preset');
    setFormIcon('sparkles');
    setFormColor('amber');
    setFormUploadedUrl(undefined);
    setStudioOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      openCreateStudio('bridge');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openEditStudio = (app: InstalledPlatformApp) => {
    setEditingId(app.id);
    setFormLevel(app.integrationLevel);
    setFormName(app.name);
    setFormSlug(app.slug);
    setFormUrl(app.url);
    setFormTagline(app.tagline);
    setFormDesc(app.shortDesc);
    setFormImpact(app.impactTag ?? '');
    setFormCategory(app.category);
    setFormVisibility(app.visibility);
    setFormSharedEmails(app.sharedEmails.join(', '));
    setFormIconMode(app.iconMode);
    setFormIcon(app.presetIcon);
    setFormColor(app.presetColor);
    setFormUploadedUrl(app.uploadedIconDataUrl);
    setStudioOpen(true);
  };

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      pushToast({ title: 'Ảnh tối đa 1.5MB', description: 'Vui lòng chọn file nhỏ hơn.', tone: 'warn' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormUploadedUrl(reader.result);
        setFormIconMode('upload');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveApp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) return;
    const computedSlug = formSlug.trim() || slugify(cleanName) || `app-${Date.now()}`;
    const cleanUrl =
      formLevel === 'native'
        ? `/apps/run/${computedSlug}`
        : formUrl.trim() || 'https://ikame-wireframe-lab.vercel.app/';

    const payload = {
      slug: computedSlug,
      name: cleanName,
      tagline: formTagline.trim() || cleanName,
      shortDesc: formDesc.trim() || 'Ứng dụng tích hợp trên nền tảng Tom’s OS.',
      impactTag: formImpact.trim() || undefined,
      category: formCategory,
      integrationLevel: formLevel,
      url: cleanUrl,
      visibility: formVisibility,
      sharedEmails: formSharedEmails
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      pinnedTopbar: true,
      starred: true,
      iconMode: formIconMode,
      presetIcon: formIcon,
      presetColor: formColor,
      uploadedIconDataUrl: formUploadedUrl,
      builtWithAI: true,
    };

    if (editingId) {
      updatePlatformApp(editingId, payload);
      pushToast({ title: `Đã cập nhật "${cleanName}"` });
    } else {
      registerPlatformApp(payload);
      pushToast({
        title: `Đã đưa "${cleanName}" lên Tom’s OS!`,
        description: 'Ứng dụng đã được ghim lên thanh Topbar để mở nhanh 1 chạm.',
      });
    }
    setStudioOpen(false);
  };

  const filteredApps = useMemo(() => {
    return data.customApps.filter((app) => {
      if (scopeTab === 'native' && app.integrationLevel !== 'native') return false;
      if (scopeTab === 'bridge' && app.integrationLevel !== 'bridge') return false;
      if (scopeTab === 'shared' && app.visibility === 'private') return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          app.name.toLowerCase().includes(q) ||
          app.shortDesc.toLowerCase().includes(q) ||
          app.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.customApps, query, scopeTab]);

  const copyText = (txt: string, label: string) => {
    void navigator.clipboard.writeText(txt);
    pushToast({ title: `Đã sao chép ${label}`, description: txt });
  };

  return (
    <div className="os-container">
      <PageHeader
        breadcrumbs={['Tom’s OS', 'Personal App Platform']}
        title="Tom App Studio — Nền tảng Đẩy Ứng dụng Cá nhân"
        subtitle="Mọi sản phẩm, công cụ AI và dự án bạn xây dựng đều hội tụ về một khung trải nghiệm liền mạch — hỗ trợ cả Native Package, Embedded Bridge SDK và chia sẻ link độc lập cho khách mời."
        actions={
          <>
            <button type="button" className="btn" onClick={() => setKitModalOpen(true)}>
              <Code2 size={15} /> Chuẩn Native App Kit &amp; Bridge SDK
            </button>
            <button type="button" className="btn btn-primary" onClick={() => openCreateStudio('bridge')}>
              <Plus size={15} /> Đẩy ứng dụng lên Tom’s OS
            </button>
          </>
        }
        tabs={[
          { id: 'all', label: 'Tất cả ứng dụng', count: data.customApps.length },
          {
            id: 'native',
            label: 'Native In-App (Mức 3)',
            count: data.customApps.filter((a) => a.integrationLevel === 'native').length,
          },
          {
            id: 'bridge',
            label: 'Embedded Vercel Bridge (Mức 2)',
            count: data.customApps.filter((a) => a.integrationLevel === 'bridge').length,
          },
          {
            id: 'shared',
            label: 'Đang mở Guest Link (/s/:slug)',
            count: data.customApps.filter((a) => a.visibility !== 'private').length,
          },
        ]}
        activeTab={scopeTab}
        onTabChange={(id) => setScopeTab(id as typeof scopeTab)}
        keepTabsOnDesktopSidebar
      />

      {/* Core Built-in Flagship Suites Strip */}
      <section className="os-card spotlight">
        <div className="os-card-head">
          <h2 className="os-card-title">
            <Sparkles size={16} style={{ color: 'var(--primary)' }} /> 4 Phân hệ Đời sống Native Cốt lõi (Alt+2..5)
          </h2>
          <span className="os-badge brand">Đóng gói bằng @tom-os/app-kit</span>
        </div>
        <div className="os-grid-2" style={{ gap: 12 }}>
          {(
            [
              {
                id: 'compass',
                name: 'Tom Compass',
                desc: 'North Star, OKRs Quý, Việc Đòn Bẩy, Time-blocking & Nhật ký Quyết định.',
                to: '/compass',
              },
              {
                id: 'wealth',
                name: 'Tom Wealth & Ventures',
                desc: 'Net Worth, Cột mốc Tự do Tài chính, Đa nguồn thu, Đầu tư & ROI Dự án.',
                to: '/wealth',
              },
              {
                id: 'life',
                name: 'Tom Vitality & Circle',
                desc: 'Năng lượng, Ma trận Thói quen 7 ngày, Memory Lane, Bucket List & CRM.',
                to: '/life',
              },
              {
                id: 'brain',
                name: 'Tom Brain & Copilot',
                desc: '5 Không gian Tri thức chuẩn biên tập 74ch, Playbooks & Quân sư AI.',
                to: '/brain',
              },
            ] as const
          ).map((suite) => (
            <div
              key={suite.id}
              className="os-card interactive"
              style={{ padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
              onClick={() => navigate(suite.to)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <SuiteAppGlyph suite={suite.id} size={32} />
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 600 }}>{suite.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{suite.desc}</div>
                </div>
              </div>
              <ArrowRight size={15} style={{ color: 'var(--primary-text)', flexShrink: 0 }} />
            </div>
          ))}
        </div>
      </section>

      {/* Search Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: 320, maxWidth: '100%' }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }}
          />
          <input
            className="os-input"
            style={{ paddingLeft: 36, borderRadius: 'var(--radius-pill)' }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm công cụ, mini-app hoặc dự án của bạn..."
          />
        </div>

        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          Mẹo: Bấm biểu tượng <Pin size={12} style={{ verticalAlign: 'middle' }} /> để ghim ứng dụng lên thanh Topbar dùng mọi lúc.
        </div>
      </div>

      {/* Custom / Embedded / Shareable Apps Grid */}
      {filteredApps.length === 0 ? (
        <EmptyState
          icon={<Layers size={28} />}
          title="Chưa có ứng dụng nào trong bộ lọc này"
          description="Bạn có thể đẩy bất kỳ Web App trên Vercel nào vào chạy không viền hoặc khởi tạo Native App mới trong 5 giây."
          action={
            <button type="button" className="btn btn-primary" onClick={() => openCreateStudio('bridge')}>
              <Plus size={15} /> Đẩy ứng dụng đầu tiên
            </button>
          }
        />
      ) : (
        <div className="os-grid-3">
          {filteredApps.map((app) => {
            const sharePath = `${window.location.origin}/s/${app.slug}`;
            return (
              <article
                key={app.id}
                className="os-card interactive"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
                onClick={() => {
                  recordAppLaunch(app.id);
                  if (app.integrationLevel === 'quicklink' && app.url.startsWith('http')) {
                    window.open(app.url, '_blank', 'noopener,noreferrer');
                  } else {
                    navigate(`/apps/run/${app.slug}`);
                  }
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <CustomAppTile
                      name={app.name}
                      iconMode={app.iconMode}
                      presetIcon={app.presetIcon}
                      presetColor={app.presetColor}
                      uploadedIconDataUrl={app.uploadedIconDataUrl}
                      size={46}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        title="Chỉnh sửa"
                        onClick={() => openEditStudio(app)}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{
                          width: 28,
                          height: 28,
                          color: app.pinnedTopbar ? 'var(--primary-text)' : 'var(--muted)',
                          background: app.pinnedTopbar ? 'var(--primary-light)' : undefined,
                        }}
                        title={app.pinnedTopbar ? 'Gỡ khỏi Topbar' : 'Ghim lên Topbar'}
                        onClick={() => toggleTopbarPinApp(app.id)}
                      >
                        <Pin size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28, color: app.starred ? '#D97706' : 'var(--muted)' }}
                        title="Yêu thích"
                        onClick={() => toggleStarApp(app.id)}
                      >
                        <Star size={13.5} fill={app.starred ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28, color: 'var(--danger-fg)' }}
                        title="Xóa ứng dụng"
                        onClick={() => deletePlatformApp(app.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <h3 style={{ margin: '12px 0 4px', fontSize: 15.5, fontWeight: 600 }}>{app.name}</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                    <span className="os-badge brand">
                      {app.integrationLevel === 'native'
                        ? 'Mức 3 · Native'
                        : app.integrationLevel === 'bridge'
                          ? 'Mức 2 · Bridge In-Shell'
                          : 'Mức 1 · Quick Link'}
                    </span>
                    <span className="os-badge">
                      {app.visibility === 'private'
                        ? 'Riêng tư'
                        : app.visibility === 'shared'
                          ? 'Chia sẻ chọn lọc'
                          : 'Public Guest'}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{app.shortDesc}</p>
                </div>

                <div
                  style={{
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  {app.visibility !== 'private' ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        copyText(sharePath, 'Guest Link cô lập');
                      }}
                    >
                      <Share2 size={12.5} /> Copy link /s/{app.slug}
                    </button>
                  ) : (
                    <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      Chỉ mình Tom · {app.launchesCount} lượt mở
                    </span>
                  )}

                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: 'var(--primary-text)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    Mở ngay {app.integrationLevel === 'quicklink' ? <ExternalLink size={12} /> : <ArrowRight size={13} />}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 2-Column Publishing Studio Modal */}
      <Modal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        title={editingId ? 'Chỉnh sửa Ứng dụng trên Tom’s OS' : 'Đưa Ứng dụng của bạn lên Tom’s OS'}
        subtitle="Hỗ trợ cả nhúng không viền Web App từ Vercel (Bridge Mức 2), Quick Link (Mức 1) và chia sẻ Guest Mode cô lập"
        maxWidth={840}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setStudioOpen(false)}>
              Hủy
            </button>
            <button type="submit" form="app-publish-form" className="btn btn-primary" disabled={!formName.trim()}>
              {editingId ? 'Lưu thay đổi' : 'Xuất bản & Ghim lên Topbar'}
            </button>
          </>
        }
      >
        <form id="app-publish-form" onSubmit={handleSaveApp} className="os-asymmetric">
          {/* Left Form */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div>
              <label className="os-field-label">Mức độ tích hợp vào Tom’s OS</label>
              <div className="os-grid-3" style={{ gap: 8 }}>
                {(
                  [
                    { id: 'bridge', label: 'Mức 2 · Bridge', sub: 'Chạy mượt ngay trong khung chính' },
                    { id: 'quicklink', label: 'Mức 1 · Quick Link', sub: 'Mở nhanh tab ngoài' },
                    { id: 'native', label: 'Mức 3 · Native', sub: 'Package trong Monorepo' },
                  ] as const
                ).map((lv) => (
                  <button
                    key={lv.id}
                    type="button"
                    className={`os-card interactive ${formLevel === lv.id ? 'spotlight' : ''}`}
                    style={{ padding: '10px 12px', textAlign: 'left' }}
                    onClick={() => setFormLevel(lv.id)}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>{lv.label}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>{lv.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="os-grid-2" style={{ gap: 10 }}>
              <div>
                <label className="os-field-label">Tên ứng dụng *</label>
                <input
                  className="os-input"
                  required
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    if (!editingId) setFormSlug(slugify(e.target.value));
                  }}
                  placeholder="VD: Stock Radar AI, Prompt Studio..."
                />
              </div>
              <div>
                <label className="os-field-label">Định danh (Slug URL) *</label>
                <input
                  className="os-input"
                  required
                  value={formSlug}
                  onChange={(e) => setFormSlug(slugify(e.target.value))}
                  placeholder="stock-radar-ai"
                />
              </div>
            </div>

            {formLevel !== 'native' && (
              <div>
                <label className="os-field-label">Đường dẫn triển khai (Vercel / Cloud URL) *</label>
                <input
                  className="os-input"
                  required
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="https://my-new-tool.vercel.app"
                />
              </div>
            )}

            <div>
              <label className="os-field-label">Mô tả giá trị cốt lõi</label>
              <textarea
                className="os-textarea"
                rows={2}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Ứng dụng này giúp tự động hóa hoặc kiếm thêm tiền như thế nào?"
              />
            </div>

            <div className="os-grid-2" style={{ gap: 10 }}>
              <div>
                <label className="os-field-label">Danh mục</label>
                <select
                  className="os-select"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as AppCategory)}
                >
                  {APP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="os-field-label">Nhãn tác động (Tuỳ chọn)</label>
                <input
                  className="os-input"
                  value={formImpact}
                  onChange={(e) => setFormImpact(e.target.value)}
                  placeholder="VD: +15tr/tháng · Tiết kiệm 4h/tuần"
                />
              </div>
            </div>

            {/* Visibility & Guest Mode */}
            <div>
              <label className="os-field-label">Phạm vi Truy cập &amp; Chia sẻ Khách mời (/s/{formSlug || 'slug'})</label>
              <div className="os-grid-3" style={{ gap: 8 }}>
                {(
                  [
                    { id: 'private', label: 'Riêng tư', sub: 'Chỉ mình Tom', icon: <Lock size={13} /> },
                    { id: 'shared', label: 'Chia sẻ', sub: 'Theo email mời', icon: <Users size={13} /> },
                    { id: 'public', label: 'Public Guest', sub: 'Ai có link đều mở được', icon: <Globe size={13} /> },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`os-card interactive ${formVisibility === v.id ? 'spotlight' : ''}`}
                    style={{ padding: '9px 11px', textAlign: 'left' }}
                    onClick={() => setFormVisibility(v.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 700 }}>
                      {v.icon} {v.label}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>{v.sub}</div>
                  </button>
                ))}
              </div>
              {formVisibility === 'shared' && (
                <div style={{ marginTop: 8 }}>
                  <input
                    className="os-input"
                    value={formSharedEmails}
                    onChange={(e) => setFormSharedEmails(e.target.value)}
                    placeholder="Nhập các email được phép truy cập, cách nhau bởi dấu phẩy..."
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Live Preview & Icon Studio */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="os-card" style={{ background: 'var(--page)' }}>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 10 }}>
                XEM TRƯỚC THẺ ỨNG DỤNG
              </div>
              <div className="os-card" style={{ padding: 14 }}>
                <CustomAppTile
                  name={formName || 'App mới'}
                  iconMode={formIconMode}
                  presetIcon={formIcon}
                  presetColor={formColor}
                  uploadedIconDataUrl={formUploadedUrl}
                  size={46}
                />
                <div style={{ fontSize: 15, fontWeight: 600, marginTop: 10 }}>
                  {formName.trim() || 'Tên ứng dụng của bạn'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                  {formDesc.trim() || 'Mô tả ngắn gọn giá trị ứng dụng hiển thị tại đây.'}
                </div>
              </div>
            </div>

            <div className="os-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>Thiết kế Biểu tượng</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={12} /> Tải ảnh lên
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleUploadLogo}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                {(Object.keys(PRESET_COLOR_SWATCHES) as PresetColorKey[]).map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    title={PRESET_COLOR_SWATCHES[ck].label}
                    onClick={() => {
                      setFormColor(ck);
                      setFormIconMode('preset');
                    }}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      border: formColor === ck ? '2.5px solid var(--text)' : '1px solid var(--border)',
                      background: PRESET_COLOR_SWATCHES[ck].grad,
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
                {PRESET_ICON_LIST.map((ic) => (
                  <button
                    key={ic.key}
                    type="button"
                    title={ic.label}
                    onClick={() => {
                      setFormIcon(ic.key);
                      setFormIconMode('preset');
                    }}
                    style={{
                      padding: 6,
                      borderRadius: 8,
                      border: formIcon === ic.key ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                      background: formIcon === ic.key ? 'var(--primary-light)' : 'var(--surface)',
                      display: 'flex',
                      justifyContent: 'center',
                    }}
                  >
                    <CustomAppTile
                      name={ic.label}
                      iconMode="preset"
                      presetIcon={ic.key}
                      presetColor={formColor}
                      size={24}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Native App Kit & Bridge SDK Technical Guide Modal */}
      <Modal
        open={kitModalOpen}
        onClose={() => setKitModalOpen(false)}
        title="Bộ tiêu chuẩn @tom-os/app-kit & @tom-os/bridge"
        subtitle="Giải pháp kỹ thuật chuẩn giúp bạn vibe-code và đẩy mọi ứng dụng lên Tom’s OS nhanh gấp 5 lần"
        maxWidth={680}
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setKitModalOpen(false)}>
            Đã hiểu
          </button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="os-grid-2" style={{ gap: 10 }}>
            {[
              {
                icon: <Palette size={16} />,
                title: '1. @tom-os/ui Design System',
                desc: 'Tự động thừa hưởng 4 chủ đề cảm xúc (Light, Obsidian, Sunset, Forest), thang chữ 8 bậc và chế độ che số nhạy cảm Alt+P.',
              },
              {
                icon: <Terminal size={16} />,
                title: '2. Lệnh tạo App trong 5 giây',
                desc: 'Chạy npm run create-tom-app <ten-app> để tự sinh đầy đủ cấu trúc Native App gắn thẳng vào Sidebar & Cmd+K.',
              },
              {
                icon: <Link2 size={16} />,
                title: '3. @tom-os/bridge cho App Vercel rời',
                desc: 'Nhúng chỉ 3 dòng initTomBridgeClient() vào bất kỳ web app ngoài nào để đồng bộ giao diện Sáng/Tối thời gian thực.',
              },
              {
                icon: <ShieldCheck size={16} />,
                title: '4. AI Skill tom-os-app-builder',
                desc: 'Cài sẵn tại thư mục skills/tom-os-app-builder để Antigravity / Claude Code luôn sinh code chuẩn 100%.',
              },
            ].map((item) => (
              <div key={item.title} className="os-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5 }}>
                  <span style={{ color: 'var(--primary)' }}>{item.icon}</span> {item.title}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--muted)' }}>{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="os-card" style={{ background: 'var(--surface-2)', padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>Lệnh khởi tạo Native App mới tại d:\tom-os:</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => copyText('npm run create-tom-app my-new-tool', 'lệnh CLI')}
              >
                <Copy size={12} /> Sao chép
              </button>
            </div>
            <code style={{ fontFamily: 'var(--font-code)', fontSize: 13, color: 'var(--primary-text)' }}>
              npm run create-tom-app my-new-tool
            </code>
          </div>
        </div>
      </Modal>
    </div>
  );
};
