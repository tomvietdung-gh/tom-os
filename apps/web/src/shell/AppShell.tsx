import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Calendar,
  Eye,
  EyeOff,
  Home,
  Layers,
  Menu,
  Palette,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { todayIso, useTomStore } from '@tom-os/db';
import { TomShellContext, type AppNavSection } from '@tom-os/app-kit';
import {
  CustomAppTile,
  SuiteAppGlyph,
  THEME_OPTIONS,
  ToastStack,
  TomBrandMark,
  useTomUI,
  type CoreSuiteId,
} from '@tom-os/ui';
import { findNativeManifestByPath } from '../registry/appRegistry';
import { CommandPaletteModal } from './CommandPaletteModal';
import { AiSpotlightModal } from './AiSpotlightModal';

const FIXED_CORE_DOCK: { id: CoreSuiteId; label: string; to: string }[] = [
  { id: 'hub', label: 'Tom Hub', to: '/home' },
  { id: 'compass', label: 'Compass', to: '/compass' },
  { id: 'wealth', label: 'Wealth', to: '/wealth' },
  { id: 'life', label: 'Vitality', to: '/life' },
  { id: 'brain', label: 'Brain', to: '/brain' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data, signals, recordAppLaunch } = useTomStore();
  const {
    theme,
    setTheme,
    privacyMasked,
    togglePrivacyMask,
    bloomCoords,
    triggerBloom,
  } = useTomUI();

  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themePopoverOpen, setThemePopoverOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | undefined>(undefined);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const activeManifest = findNativeManifestByPath(location.pathname);
  const isHomeArea =
    location.pathname === '/home' ||
    location.pathname === '/' ||
    location.pathname.startsWith('/apps') ||
    location.pathname.startsWith('/assistant') ||
    location.pathname.startsWith('/settings');

  // Close transient menus on route change
  useEffect(() => {
    setMobileOpen(false);
    setThemePopoverOpen(false);
  }, [location.pathname]);

  // Outside click for theme menu
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Global Keyboard Shortcuts: Cmd+K (Command), Cmd+J (AI Copilot), Alt+1..5 (Core Spaces)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setAiOpen(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAiOpen((v) => !v);
        setCmdOpen(false);
        return;
      }
      if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < FIXED_CORE_DOCK.length) {
          e.preventDefault();
          triggerBloom();
          navigate(FIXED_CORE_DOCK[idx].to);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, triggerBloom]);

  const pinnedApps = data.customApps.filter((a) => a.pinnedTopbar);
  const today = todayIso(0);
  const todayBlocks = data.calendarBlocks.filter((b) => b.date === today);
  const todayCheckin = data.checkins.find((c) => c.date === today);

  // Dynamic Context-Aware Sidebar Sections
  const sidebarSections: AppNavSection[] = activeManifest
    ? activeManifest.sidebar(data)
    : [
        {
          title: 'Điều hành Cá nhân',
          items: [
            {
              to: '/home',
              label: 'Trạm Hôm Nay (Hub)',
              icon: Home,
              badge: signals.length > 0 ? signals.length : undefined,
              badgeTone: 'urgent',
            },
            {
              to: '/apps',
              label: 'Tom App Studio',
              icon: Layers,
              badge: data.customApps.length,
            },
            {
              to: '/assistant',
              label: 'Quân sư AI Toàn màn hình',
              icon: Bot,
            },
            {
              to: '/settings',
              label: 'Cài đặt & Life Vault',
              icon: Settings,
            },
          ],
        },
      ];

  const openAiSpotlight = (prefillPrompt?: string) => {
    if (prefillPrompt) setAiInitialPrompt(prefillPrompt);
    setAiOpen(true);
  };

  return (
    <TomShellContext.Provider
      value={{
        isGuestMode: false,
        openCommandPalette: () => setCmdOpen(true),
        openAiSpotlight,
      }}
    >
      <div
        className="os-shell"
        data-blooming={bloomCoords.active ? 'true' : 'false'}
        style={
          {
            '--os-bloom-x': `${bloomCoords.x}px`,
            '--os-bloom-y': `${bloomCoords.y}px`,
          } as React.CSSProperties
        }
      >
        {/* Persistent Topbar */}
        <header className="os-topbar">
          <div className="os-topbar-left">
            <button
              type="button"
              className="btn-icon hide-mobile"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label="Đóng mở thanh bên"
              title="Thu gọn / Mở rộng Sidebar"
            >
              <Menu size={19} />
            </button>
            <button
              type="button"
              className="btn-icon"
              style={{ display: 'none' }}
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menu di động"
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>

            <Link
              to="/home"
              className="os-brand"
              onClick={(e) => triggerBloom(e.clientX, e.clientY)}
            >
              {activeManifest?.coreSuiteId ? (
                <SuiteAppGlyph suite={activeManifest.coreSuiteId} size={26} />
              ) : (
                <TomBrandMark size={28} />
              )}
              <span className="os-brand-title">
                {activeManifest ? activeManifest.name : 'Tom’s OS'}
              </span>
              <span className="os-brand-badge hide-mobile">v1.0</span>
            </Link>
          </div>

          {/* Center Smart Adaptive Topbar Dock (Zone A Core + Zone B Pinned Custom Apps) */}
          <nav className="os-dock-nav" aria-label="Chuyển nhanh ứng dụng trên Tom's OS">
            {FIXED_CORE_DOCK.map((item, idx) => {
              const isActive =
                item.id === 'hub'
                  ? location.pathname === '/home' || location.pathname === '/'
                  : location.pathname.startsWith(item.to);
              const isReturnHub = item.id === 'hub' && !isHomeArea;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={`${item.label} (Alt+${idx + 1})`}
                  className={`os-dock-pill ${isActive ? 'active' : ''} ${isReturnHub ? 'return-pill' : ''}`}
                  onClick={(e) => {
                    triggerBloom(e.clientX, e.clientY);
                    navigate(item.to);
                  }}
                >
                  {isReturnHub ? (
                    <ArrowLeft size={14} />
                  ) : (
                    <SuiteAppGlyph suite={item.id} size={16} />
                  )}
                  <span>{isReturnHub ? 'Tom Hub' : item.label}</span>
                </button>
              );
            })}

            {pinnedApps.length > 0 && <span className="os-dock-divider" aria-hidden="true" />}

            {pinnedApps.slice(0, 4).map((app) => {
              const appPath = `/apps/run/${app.slug}`;
              const isActive = location.pathname === appPath;
              return (
                <button
                  key={app.id}
                  type="button"
                  title={`${app.name} (${app.integrationLevel})`}
                  className={`os-dock-pill ${isActive ? 'active' : ''}`}
                  onClick={(e) => {
                    recordAppLaunch(app.id);
                    if (app.integrationLevel === 'quicklink' && app.url.startsWith('http')) {
                      window.open(app.url, '_blank', 'noopener,noreferrer');
                    } else {
                      triggerBloom(e.clientX, e.clientY);
                      navigate(appPath);
                    }
                  }}
                >
                  <CustomAppTile
                    name={app.name}
                    iconMode={app.iconMode}
                    presetIcon={app.presetIcon}
                    presetColor={app.presetColor}
                    uploadedIconDataUrl={app.uploadedIconDataUrl}
                    size={18}
                  />
                  <span className="hide-mobile">{app.name}</span>
                </button>
              );
            })}

            <button
              type="button"
              className={`os-dock-pill ${location.pathname.startsWith('/apps') && !location.pathname.startsWith('/apps/run') ? 'active' : ''}`}
              title="Mở Tom App Studio — Quản lý & Đẩy ứng dụng mới"
              onClick={(e) => {
                triggerBloom(e.clientX, e.clientY);
                navigate('/apps');
              }}
            >
              <Plus size={14} />
              <span className="hide-mobile">Apps</span>
            </button>
          </nav>

          {/* Right Global Controls */}
          <div className="os-topbar-right">
            <button
              type="button"
              className="os-search-trigger"
              onClick={() => setCmdOpen(true)}
              title="Tìm kiếm & Lệnh nhanh (Cmd+K)"
            >
              <Search size={14} />
              <span className="hide-mobile">Lệnh nhanh</span>
              <span className="os-kbd hide-mobile">⌘K</span>
            </button>

            <button
              type="button"
              className="os-ai-trigger"
              onClick={() => openAiSpotlight()}
              title="Mở Quân sư AI (Cmd+J)"
            >
              <Sparkles size={14} />
              <span className="hide-mobile">AI</span>
              <span className="os-kbd hide-mobile" style={{ background: 'transparent' }}>
                ⌘J
              </span>
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={togglePrivacyMask}
              title={
                privacyMasked
                  ? 'Đang bật Privacy Mask (Alt+P để hiện số)'
                  : 'Bật Privacy Mask ẩn số tiền nhạy cảm (Alt+P)'
              }
              style={{
                background: privacyMasked ? 'var(--primary-light)' : undefined,
                color: privacyMasked ? 'var(--primary-text)' : undefined,
              }}
            >
              {privacyMasked ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>

            {/* 4-Theme Emotional Selector */}
            <div ref={themeMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setThemePopoverOpen((v) => !v)}
                title="Đổi chủ đề giao diện (4 chế độ cảm xúc)"
              >
                <Palette size={17} />
              </button>

              {themePopoverOpen && (
                <div className="os-popover" style={{ width: 248 }}>
                  <div
                    style={{
                      padding: '4px 8px 6px',
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--muted)',
                      textTransform: 'uppercase',
                    }}
                  >
                    Chủ đề Cảm xúc Tom’s OS
                  </div>
                  {THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={(e) => {
                        setTheme(opt.id, { clientX: e.clientX, clientY: e.clientY });
                        setThemePopoverOpen(false);
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: 0,
                        background: theme === opt.id ? 'var(--primary-light)' : 'transparent',
                        color: theme === opt.id ? 'var(--primary-text)' : 'var(--text)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        textAlign: 'left',
                      }}
                    >
                      <span
                        style={{
                          width: 16,
                          height: 16,
                          borderRadius: '50%',
                          background: opt.swatch,
                          border: '1px solid var(--border-strong)',
                          flexShrink: 0,
                        }}
                      />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{opt.label}</div>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{opt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/settings"
              className="btn-icon hide-mobile"
              title="Cài đặt & Sao lưu Life Vault"
            >
              <Settings size={17} />
            </Link>
          </div>
        </header>

        {/* Main Workspace Body */}
        <div className="os-body">
          <aside
            className={`os-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
          >
            <div>
              {sidebarSections.map((sec, sIdx) => (
                <div key={sIdx}>
                  {sec.title && <div className="os-nav-section-title">{sec.title}</div>}
                  <ul className="os-nav-list">
                    {sec.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) => `os-nav-item ${isActive ? 'active' : ''}`}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                              <Icon size={16} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.label}
                              </span>
                            </span>
                            {item.badge !== undefined && (
                              <span
                                className={`os-badge tabular ${item.badgeTone === 'urgent' ? 'brand' : ''}`}
                                style={{ padding: '1px 6px', fontSize: 11 }}
                              >
                                {item.badge}
                              </span>
                            )}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              {/* Contextual Side Panel Dock on Home Area (inspired by ikame-wireframe-lab WorkSidePanel) */}
              {isHomeArea && (
                <div
                  style={{
                    margin: '12px 0 0 14px',
                    padding: '12px',
                    borderRadius: 10,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, color: 'var(--muted)' }}>
                    <span>NHỊP HÔM NAY</span>
                    <span className="tabular" style={{ color: 'var(--primary-text)' }}>
                      <Zap size={11} style={{ verticalAlign: 'middle' }} /> {todayCheckin?.energyLevel ?? 5}/5
                    </span>
                  </div>
                  {todayBlocks.slice(0, 3).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => navigate('/compass/calendar')}
                      style={{
                        border: 0,
                        background: 'transparent',
                        padding: '4px 0',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1,
                      }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}>
                        {b.title}
                      </span>
                      <span className="tabular" style={{ fontSize: 11, color: 'var(--muted)' }}>
                        <Calendar size={10} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        {b.startTime} – {b.endTime}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Owner Footer Card */}
            <div
              style={{
                marginLeft: 14,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{data.profile.displayName} · Owner</div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {data.profile.fullName}
                </div>
              </div>
              <span className="os-badge ok" style={{ fontSize: 10.5 }}>
                0ms Local
              </span>
            </div>
          </aside>

          <main id="main-content" className="os-main">
            {children}
          </main>
        </div>

        <CommandPaletteModal
          open={cmdOpen}
          onClose={() => setCmdOpen(false)}
          onOpenAiSpotlight={(p) => openAiSpotlight(p)}
        />

        <AiSpotlightModal
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          initialPrompt={aiInitialPrompt}
          onConsumeInitialPrompt={() => setAiInitialPrompt(undefined)}
        />

        <ToastStack />
      </div>
    </TomShellContext.Provider>
  );
};
