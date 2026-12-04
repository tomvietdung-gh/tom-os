import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  Heart,
  Home,
  Layers,
  Palette,
  Search,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { formatVnd, todayIso, useTomStore } from '@tom-os/db';
import { THEME_OPTIONS, useTomUI } from '@tom-os/ui';

interface CommandAction {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPaletteModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onOpenAiSpotlight: (prompt?: string) => void;
}> = ({ open, onClose, onOpenAiSpotlight }) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { data, addTask, addTransaction } = useTomStore();
  const { privacyMasked, togglePrivacyMask, setTheme, pushToast } = useTomUI();

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  const baseActions = useMemo<CommandAction[]>(() => {
    const navItems: CommandAction[] = [
      {
        id: 'nav-hub',
        group: 'Điều hướng Không gian Lõi',
        title: 'Tom Hub · Trạm điều hành Hôm nay',
        subtitle: 'Alt+1 · Ưu tiên trong ngày, Năng lượng & Lịch',
        icon: <Home size={16} />,
        run: () => navigate('/home'),
      },
      {
        id: 'nav-compass',
        group: 'Điều hướng Không gian Lõi',
        title: 'Tom Compass · Mục tiêu OKR, Việc Đòn Bẩy & Lịch',
        subtitle: 'Alt+2 · Tầm nhìn, Thực thi & Nhật ký Quyết định',
        icon: <Compass size={16} />,
        run: () => navigate('/compass'),
      },
      {
        id: 'nav-wealth',
        group: 'Điều hướng Không gian Lõi',
        title: 'Tom Wealth & Ventures · Tài sản, Dòng tiền & Dự án',
        subtitle: 'Alt+3 · Net Worth, Đầu tư & ROI Kiếm tiền',
        icon: <Wallet size={16} />,
        run: () => navigate('/wealth'),
      },
      {
        id: 'nav-life',
        group: 'Điều hướng Không gian Lõi',
        title: 'Tom Vitality & Circle · Hạnh phúc, Thói quen & CRM',
        subtitle: 'Alt+4 · Năng lượng, Kỷ niệm & Mạng lưới quan hệ',
        icon: <Heart size={16} />,
        run: () => navigate('/life'),
      },
      {
        id: 'nav-brain',
        group: 'Điều hướng Không gian Lõi',
        title: 'Tom Brain · Kho tri thức cá nhân & Playbooks',
        subtitle: 'Alt+5 · Đúc kết sách, Quy trình & Kho Prompt',
        icon: <BookOpen size={16} />,
        run: () => navigate('/brain'),
      },
      {
        id: 'nav-apps',
        group: 'Nền tảng Mở rộng',
        title: 'Tom App Studio · Quản lý & Đẩy Ứng dụng Cá nhân',
        subtitle: 'Native App Kit, Embedded Bridge Apps & Chia sẻ Guest Link',
        icon: <Layers size={16} />,
        run: () => navigate('/apps'),
      },
      {
        id: 'act-ai',
        group: 'Lệnh Hệ điều hành',
        title: 'Mở Quân sư AI (Tom Copilot)',
        subtitle: 'Cmd+J · Nhập liệu tự nhiên hoặc hỏi chiến lược',
        icon: <Sparkles size={16} />,
        run: () => onOpenAiSpotlight(),
      },
      {
        id: 'act-privacy',
        group: 'Lệnh Hệ điều hành',
        title: privacyMasked ? 'Tắt chế độ Privacy Mask (Hiện số tiền)' : 'Bật chế độ Privacy Mask (Ẩn số tiền nhạy cảm)',
        subtitle: 'Alt+P · Bảo vệ thông tin tài sản khi ngồi văn phòng',
        icon: privacyMasked ? <Eye size={16} /> : <EyeOff size={16} />,
        run: () => togglePrivacyMask(),
      },
      ...THEME_OPTIONS.map((th) => ({
        id: `theme-${th.id}`,
        group: 'Chủ đề Giao diện',
        title: `Đổi giao diện sang ${th.label}`,
        subtitle: th.desc,
        icon: <Palette size={16} />,
        run: () => setTheme(th.id),
      })),
      ...data.customApps.map((app) => ({
        id: `capp-${app.id}`,
        group: 'Ứng dụng của Tom',
        title: `Mở ứng dụng: ${app.name}`,
        subtitle: `${app.integrationLevel.toUpperCase()} · ${app.shortDesc}`,
        icon: <Layers size={16} />,
        run: () => {
          if (app.integrationLevel === 'quicklink' && app.url.startsWith('http')) {
            window.open(app.url, '_blank', 'noopener,noreferrer');
          } else {
            navigate(`/apps/run/${app.slug}`);
          }
        },
      })),
    ];
    return navItems;
  }, [data.customApps, navigate, onOpenAiSpotlight, privacyMasked, setTheme, togglePrivacyMask]);

  const filtered = useMemo<CommandAction[]>(() => {
    const trimmed = query.trim();
    const dynamic: CommandAction[] = [];

    if (trimmed.startsWith('/task ') && trimmed.length > 6) {
      const taskTitle = trimmed.slice(6).trim();
      dynamic.push({
        id: 'dyn-task',
        group: 'Thực thi Tức thì',
        title: `Tạo Việc Đòn Bẩy hôm nay: "${taskTitle}"`,
        subtitle: 'Lưu thẳng vào Tom Compass & ghim lên Trang chủ',
        icon: <Compass size={16} />,
        run: () => {
          addTask({
            title: taskTitle,
            leverageTier: 'high_leverage',
            domain: 'compass',
            status: 'todo',
            dueDate: todayIso(0),
            estimatedMinutes: 45,
            pinnedToday: true,
          });
          pushToast({ title: 'Đã tạo Việc Đòn Bẩy mới', description: taskTitle });
        },
      });
    }

    const slashExpense = trimmed.match(/^\/chi\s+(\d+)\s*k?\s+(.+)/i);
    if (slashExpense) {
      const raw = Number(slashExpense[1]);
      const vnd = raw < 100_000 ? raw * 1000 : raw;
      const note = slashExpense[2].trim();
      dynamic.push({
        id: 'dyn-expense',
        group: 'Thực thi Tức thì',
        title: `Ghi khoản chi ${formatVnd(vnd)}: "${note}"`,
        subtitle: 'Lưu thẳng vào sổ dòng tiền Tom Wealth',
        icon: <Wallet size={16} />,
        run: () => {
          addTransaction({
            date: todayIso(0),
            type: 'expense',
            amountVnd: vnd,
            category: 'Thiết yếu & Gia đình',
            title: note,
          });
          pushToast({ title: `Đã ghi chi ${formatVnd(vnd)}`, description: note });
        },
      });
    }

    if (trimmed.length > 2) {
      dynamic.push({
        id: 'dyn-ask-ai',
        group: 'Quân sư AI',
        title: `Giao cho Quân sư AI xử lý: "${trimmed}"`,
        subtitle: 'Tự bóc tách chi tiêu, lịch trình, đầu việc hoặc tư vấn chiến lược',
        icon: <Sparkles size={16} />,
        run: () => onOpenAiSpotlight(trimmed),
      });
    }

    if (!trimmed) return baseActions;
    const q = trimmed.toLowerCase();
    return [
      ...dynamic,
      ...baseActions.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      ),
    ];
  }, [addTask, addTransaction, baseActions, onOpenAiSpotlight, pushToast, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const executeItem = (item?: CommandAction) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div
      className="os-backdrop"
      style={{ alignItems: 'flex-start', paddingTop: '11vh' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Hộp lệnh nhanh Tom's OS"
    >
      <div
        className="os-modal"
        style={{ maxWidth: 640 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIdx((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            executeItem(filtered[activeIdx]);
          }
        }}
      >
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Search size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm ứng dụng, chuyển trang, hoặc gõ /task ..., /chi 120k ăn trưa..."
            style={{
              flex: 1,
              border: 0,
              outline: 'none',
              background: 'transparent',
              fontSize: 15,
              color: 'var(--text)',
            }}
          />
          {query && (
            <button type="button" className="btn-icon" style={{ width: 26, height: 26 }} onClick={() => setQuery('')}>
              <X size={14} />
            </button>
          )}
          <span className="os-kbd">ESC</span>
        </div>

        <div style={{ maxHeight: 390, overflowY: 'auto', padding: 8 }}>
          {filtered.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 13.5 }}>
              Không tìm thấy lệnh phù hợp. Nhấn Enter để hỏi Quân sư AI.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => executeItem(item)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 9,
                    border: 0,
                    background: isSelected ? 'var(--primary-light)' : 'transparent',
                    color: isSelected ? 'var(--primary-text)' : 'var(--text)',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        background: isSelected ? 'var(--surface)' : 'var(--surface-2)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {item.icon}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{item.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{item.subtitle}</div>
                    </div>
                  </div>
                  <ArrowRight size={14} style={{ opacity: isSelected ? 1 : 0.35, flexShrink: 0 }} />
                </button>
              );
            })
          )}
        </div>

        <div
          style={{
            padding: '8px 16px',
            borderTop: '1px solid var(--border)',
            background: 'var(--page)',
            fontSize: 11.5,
            color: 'var(--muted)',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span>Mẹo nhanh: Gõ <code>/task Tên việc</code> hoặc <code>/chi 85k cà phê</code> để lưu trong 1 giây</span>
          <span>↑↓ Di chuyển · Enter Thực thi</span>
        </div>
      </div>
    </div>
  );
};
