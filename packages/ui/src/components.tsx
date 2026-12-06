import React, { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Eye, X } from 'lucide-react';
import { formatVnd, type ThemeMode } from '@tom-os/db';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: 'info' | 'ok' | 'warn' | 'urgent';
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface TomUIContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode, originEvent?: { clientX: number; clientY: number }) => void;
  privacyMasked: boolean;
  togglePrivacyMask: () => void;
  setPrivacyMasked: (masked: boolean) => void;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  bloomCoords: { x: number; y: number; active: boolean };
  triggerBloom: (x?: number, y?: number) => void;
}

const THEME_STORAGE_KEY = 'tom-os-theme';
const PRIVACY_STORAGE_KEY = 'tom-os-privacy-mask';

export const THEME_OPTIONS: { id: ThemeMode; label: string; desc: string; swatch: string }[] = [
  { id: 'light', label: 'Light Crisp', desc: 'Sáng rõ điều hành ban ngày', swatch: '#F8F9FA' },
  { id: 'dark', label: 'Dark Obsidian', desc: 'Tập trung sâu & làm sản phẩm đêm', swatch: '#171A21' },
  { id: 'sunset', label: 'Warm Sunset', desc: 'Giấy ấm phản tư & đọc sách tối', swatch: '#FDE8D7' },
  { id: 'forest', label: 'Deep Forest', desc: 'Tĩnh tại hoạch định chiến lược', swatch: '#12211C' },
];

const TomUIContext = createContext<TomUIContextValue | null>(null);
const TomToastContext = createContext<{ toasts: ToastItem[]; dismissToast: (id: string) => void } | null>(null);
const STATIC_BLOOM_COORDS = { x: 0, y: 0, active: false };

export const TomUIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'sunset' || saved === 'forest') {
      return saved;
    }
    return 'light';
  });

  const [privacyMasked, setPrivacyMasked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(PRIVACY_STORAGE_KEY) === '1';
  });
  const privacyMaskedRef = useRef(privacyMasked);
  privacyMaskedRef.current = privacyMasked;

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const bloomTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, privacyMasked ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }, [privacyMasked]);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      if (bloomTimerRef.current !== null) {
        window.clearTimeout(bloomTimerRef.current);
      }
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  // Drive radial bloom via DOM attributes/CSS vars directly so dock clicks trigger zero React re-renders
  const triggerBloom = useCallback((x?: number, y?: number) => {
    if (typeof window === 'undefined') return;
    const bx = x ?? window.innerWidth / 2;
    const by = y ?? 32;
    const root = document.documentElement;
    root.style.setProperty('--os-bloom-x', `${bx}px`);
    root.style.setProperty('--os-bloom-y', `${by}px`);
    root.setAttribute('data-blooming', 'true');
    if (bloomTimerRef.current !== null) {
      window.clearTimeout(bloomTimerRef.current);
    }
    bloomTimerRef.current = window.setTimeout(() => {
      root.setAttribute('data-blooming', 'false');
      bloomTimerRef.current = null;
    }, 500);
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode, originEvent?: { clientX: number; clientY: number }) => {
      setThemeState(next);
      triggerBloom(originEvent?.clientX, originEvent?.clientY);
    },
    [triggerBloom]
  );

  const dismissToast = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const duration = toast.durationMs ?? (toast.onAction ? 5500 : 3800);
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    const timerId = window.setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
    toastTimersRef.current.set(id, timerId);
  }, []);

  const togglePrivacyMask = useCallback(() => {
    setPrivacyMasked((prev) => !prev);
  }, []);

  // Global Alt+P shortcut to toggle Privacy Mask instantly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        const next = !privacyMaskedRef.current;
        setPrivacyMasked(next);
        pushToast({
          title: next ? 'Đã bật Privacy Mask (Ẩn số liệu nhạy cảm)' : 'Đã tắt Privacy Mask',
          description: next
            ? 'An toàn khi ngồi ở văn phòng hoặc chia sẻ màn hình.'
            : 'Hiển thị đầy đủ số liệu tài sản.',
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pushToast]);

  const uiValue = useMemo<TomUIContextValue>(
    () => ({
      theme,
      setTheme,
      privacyMasked,
      togglePrivacyMask,
      setPrivacyMasked,
      toasts: [],
      pushToast,
      dismissToast,
      bloomCoords: STATIC_BLOOM_COORDS,
      triggerBloom,
    }),
    [theme, setTheme, privacyMasked, togglePrivacyMask, pushToast, dismissToast, triggerBloom]
  );

  const toastValue = useMemo(() => ({ toasts, dismissToast }), [toasts, dismissToast]);

  return (
    <TomUIContext.Provider value={uiValue}>
      <TomToastContext.Provider value={toastValue}>{children}</TomToastContext.Provider>
    </TomUIContext.Provider>
  );
};

export function useTomUI(): TomUIContextValue {
  const ctx = useContext(TomUIContext);
  if (!ctx) throw new Error('useTomUI must be used inside <TomUIProvider>');
  return ctx;
}

/**
 * Masks sensitive financial numbers when Privacy Mask (Alt+P) is enabled.
 * Click to peek temporarily for 3 seconds.
 */
export const PrivacyValue: React.FC<{
  amountVnd?: number;
  compact?: boolean;
  rawText?: string;
  className?: string;
}> = ({ amountVnd, compact = false, rawText, className }) => {
  const { privacyMasked } = useTomUI();
  const [peeking, setPeeking] = useState(false);
  const peekTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (peekTimerRef.current !== null) {
        window.clearTimeout(peekTimerRef.current);
      }
    };
  }, []);

  const formatted = rawText ?? formatVnd(amountVnd ?? 0, compact);
  if (!privacyMasked || peeking) {
    return <span className={`tabular ${className ?? ''}`}>{formatted}</span>;
  }

  return (
    <span
      className={`os-privacy-masked ${className ?? ''}`}
      title="Đang ẩn bảo mật (Bấm để xem nhanh 3 giây hoặc nhấn Alt+P)"
      onClick={(e) => {
        e.stopPropagation();
        setPeeking(true);
        if (peekTimerRef.current !== null) {
          window.clearTimeout(peekTimerRef.current);
        }
        peekTimerRef.current = window.setTimeout(() => {
          setPeeking(false);
          peekTimerRef.current = null;
        }, 3000);
      }}
    >
      •••••• ₫ <Eye size={11} style={{ verticalAlign: 'middle', opacity: 0.7 }} />
    </span>
  );
};

export interface TabDefinition {
  id: string;
  label: string;
  count?: number;
}

export const PageHeader: React.FC<{
  breadcrumbs?: string[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  tabs?: TabDefinition[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  /** Keep horizontal tabs visible on desktop even when the Sidebar is expanded (use for in-page filters not mirrored in Sidebar) */
  keepTabsOnDesktopSidebar?: boolean;
}> = ({
  breadcrumbs,
  title,
  subtitle,
  actions,
  tabs,
  activeTab,
  onTabChange,
  keepTabsOnDesktopSidebar = false,
}) => (
  <header className="os-page-header">
    <div className="os-page-header-row">
      <div style={{ minWidth: 0 }}>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="os-breadcrumb" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb}-${idx}`}>
                {idx > 0 && <ChevronRight size={12} />}
                <span>{crumb}</span>
              </React.Fragment>
            ))}
          </nav>
        )}
        <h1 className="os-page-title">{title}</h1>
        {subtitle && <p className="os-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>{actions}</div>}
    </div>

    {tabs && tabs.length > 0 && onTabChange && (
      <div
        className={`os-tabs ${keepTabsOnDesktopSidebar ? '' : 'os-tabs-sidebar-mirror'}`}
        role="tablist"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`os-tab ${isActive ? 'active' : ''}`}
              onClick={() => onTabChange(tab.id)}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="os-badge tabular" style={{ padding: '1px 6px', fontSize: 11 }}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    )}
  </header>
);

export interface KpiCellItem {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  badge?: React.ReactNode;
}

export const KpiStrip: React.FC<{ items: KpiCellItem[] }> = ({ items }) => (
  <section className="os-kpi-strip" aria-label="Chỉ số tổng quan">
    {items.map((item, idx) => (
      <div key={idx} className="os-kpi-cell">
        <div className="os-kpi-label">
          <span>{item.label}</span>
          {item.badge}
        </div>
        <div className="os-kpi-value">{item.value}</div>
        {item.sub && <div className="os-kpi-sub">{item.sub}</div>}
      </div>
    ))}
  </section>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: number;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 560, footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="os-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="os-modal" style={{ maxWidth }} onClick={(e) => e.stopPropagation()}>
        <div className="os-modal-head">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: 'var(--text)' }}>{title}</h2>
            {subtitle && (
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>{subtitle}</p>
            )}
          </div>
          <button type="button" className="btn-icon" aria-label="Đóng" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="os-modal-body">{children}</div>
        {footer && <div className="os-modal-foot">{footer}</div>}
      </div>
    </div>
  );
};

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="os-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{ justifyContent: 'flex-end', padding: 0 }}
      onClick={onClose}
    >
      <aside className="os-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="os-modal-head">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{title}</h2>
            {subtitle && <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--muted)' }}>{subtitle}</p>}
          </div>
          <button type="button" className="btn-icon" aria-label="Đóng" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 18 }}>{children}</div>
      </aside>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="os-empty-state">
    {icon && <div style={{ color: 'var(--muted)' }}>{icon}</div>}
    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{title}</div>
    <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', maxWidth: 420 }}>{description}</p>
    {action && <div style={{ marginTop: 6 }}>{action}</div>}
  </div>
);

export const AvatarTone: React.FC<{ initials: string; tone?: number; size?: number }> = ({
  initials,
  tone = 0,
  size = 36,
}) => {
  const idx = Math.abs(tone) % 8;
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: `var(--cat-${idx}-bg)`,
        color: `var(--cat-${idx}-fg)`,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        fontWeight: 700,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {initials.slice(0, 2).toUpperCase()}
    </span>
  );
};

function renderInlineFormatting(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          style={{
            fontFamily: 'var(--font-code)',
            fontSize: '0.9em',
            padding: '1px 5px',
            borderRadius: 5,
            background: 'var(--surface-2)',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export const RichMarkdown: React.FC<{ content: string; className?: string }> = memo(({
  content,
  className,
}) => {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inCode = false;
  let codeBuf: string[] = [];

  lines.forEach((rawLine, idx) => {
    if (rawLine.trim().startsWith('```')) {
      if (inCode) {
        elements.push(
          <pre key={`code-${idx}`}>
            <code>{codeBuf.join('\n')}</code>
          </pre>
        );
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      return;
    }
    if (inCode) {
      codeBuf.push(rawLine);
      return;
    }
    const line = rawLine.trim();
    if (!line) return;
    if (line.startsWith('## ')) {
      elements.push(<h2 key={idx}>{line.slice(3)}</h2>);
    } else if (line.startsWith('### ')) {
      elements.push(
        <h3 key={idx} style={{ fontSize: 16, margin: '16px 0 6px' }}>
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith('- ') || line.startsWith('• ')) {
      elements.push(
        <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <span style={{ color: 'var(--primary)', fontWeight: 700 }}>•</span>
          <span>{renderInlineFormatting(line.slice(2))}</span>
        </div>
      );
    } else if (/^\d+\.\s/.test(line)) {
      const dotIdx = line.indexOf('.');
      elements.push(
        <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <span className="tabular" style={{ color: 'var(--primary-text)', fontWeight: 600 }}>
            {line.slice(0, dotIdx + 1)}
          </span>
          <span>{renderInlineFormatting(line.slice(dotIdx + 1).trim())}</span>
        </div>
      );
    } else if (line.startsWith('> ')) {
      elements.push(
        <blockquote
          key={idx}
          style={{
            margin: '10px 0',
            padding: '8px 14px',
            borderLeft: '3px solid var(--primary)',
            background: 'var(--surface-2)',
            borderRadius: '0 8px 8px 0',
            color: 'var(--text-2)',
          }}
        >
          {renderInlineFormatting(line.slice(2))}
        </blockquote>
      );
    } else {
      elements.push(<p key={idx}>{renderInlineFormatting(line)}</p>);
    }
  });

  return <div className={`os-prose ${className ?? ''}`}>{elements}</div>;
});

export interface TrendPoint {
  label: string;
  value: number;
  formattedValue?: string;
}

export const TrendLineChart: React.FC<{
  points: TrendPoint[];
  height?: number;
  colorVar?: string;
  emptyText?: string;
  formatValue?: (v: number) => string;
}> = ({
  points,
  height = 148,
  colorVar = 'var(--primary)',
  emptyText = 'Cần ít nhất 2 mốc dữ liệu để vẽ biểu đồ xu hướng.',
  formatValue,
}) => {
  if (points.length < 2) {
    return (
      <div
        style={{
          padding: '18px 14px',
          borderRadius: 10,
          background: 'var(--surface-2)',
          color: 'var(--muted)',
          fontSize: 12.5,
          textAlign: 'center',
        }}
      >
        {emptyText}
      </div>
    );
  }

  const width = 520;
  const padX = 24;
  const padY = 18;
  const vals = points.map((p) => p.value);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const range = maxVal - minVal || 1;

  const coords = points.map((p, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (p.value - minVal) / range) * (height - padY * 2);
    return { ...p, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(height - padY).toFixed(1)} L${coords[0].x.toFixed(1)},${(height - padY).toFixed(1)} Z`;

  const first = coords[0];
  const last = coords[coords.length - 1];
  const fmt = (p: TrendPoint) => p.formattedValue ?? (formatValue ? formatValue(p.value) : String(p.value));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height, display: 'block', overflow: 'visible' }}
        role="img"
        aria-label="Biểu đồ xu hướng"
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="var(--border)"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="var(--border)"
          strokeDasharray="3 3"
        />
        <path d={areaPath} fill={colorVar} opacity={0.12} />
        <path
          d={linePath}
          fill="none"
          stroke={colorVar}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => (
          <circle
            key={`${c.label}-${idx}`}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4.5 : 3}
            fill={idx === coords.length - 1 ? colorVar : 'var(--surface)'}
            stroke={colorVar}
            strokeWidth={2}
          >
            <title>{`${c.label}: ${fmt(c)}`}</title>
          </circle>
        ))}
      </svg>
      <div
        className="tabular"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 11.5,
          color: 'var(--muted)',
        }}
      >
        <span>
          {first.label} · <strong>{fmt(first)}</strong>
        </span>
        <span>
          {last.label} · <strong style={{ color: 'var(--text)' }}>{fmt(last)}</strong>
        </span>
      </div>
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const toastCtx = useContext(TomToastContext);
  if (!toastCtx || toastCtx.toasts.length === 0) return null;
  const { toasts, dismissToast } = toastCtx;
  return (
    <div className="os-toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="os-toast">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{t.title}</div>
            {t.description && (
              <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>{t.description}</div>
            )}
          </div>
          {t.onAction && t.actionLabel && (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              style={{ flexShrink: 0 }}
              onClick={() => {
                t.onAction?.();
                dismissToast(t.id);
              }}
            >
              {t.actionLabel}
            </button>
          )}
          <button
            type="button"
            className="btn-icon"
            style={{ width: 24, height: 24, flexShrink: 0 }}
            onClick={() => dismissToast(t.id)}
            aria-label="Đóng thông báo"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};
