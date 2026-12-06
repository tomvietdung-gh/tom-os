import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Heart,
  Home,
  Layers,
  Palette,
  Search,
  Sparkles,
  Target,
  Timer,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { formatVnd, todayIso, useTomStore } from '@tom-os/db';
import { useTomShell } from '@tom-os/app-kit';
import { THEME_OPTIONS, useTomUI } from '@tom-os/ui';
import { ALL_NATIVE_MANIFESTS } from '../registry/appRegistry';

interface CommandAction {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  keywords?: string[];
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
  const { data, addTask, addTransaction, addNote, addCalendarBlock } = useTomStore();
  const { startFocusSession } = useTomShell();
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
      ...ALL_NATIVE_MANIFESTS.flatMap((manifest) =>
        (manifest.quickCommands ?? []).map((cmd) => ({
          id: `manifest-${manifest.id}-${cmd.id}`,
          group: manifest.name,
          title: cmd.label,
          subtitle: cmd.subtitle,
          keywords: cmd.keywords,
          icon: <Sparkles size={16} />,
          run: () => {
            if (cmd.route) {
              navigate(cmd.route);
            }
          },
        }))
      ),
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

    if (trimmed.startsWith('/note ') && trimmed.length > 6) {
      const noteBody = trimmed.slice(6).trim();
      dynamic.push({
        id: 'dyn-note',
        group: 'Thực thi Tức thì',
        title: `Lưu ghi chú nhanh vào Tom Brain: "${noteBody}"`,
        subtitle: 'Tự tạo bài ghi chú mới trong Product & AI',
        icon: <BookOpen size={16} />,
        run: () => {
          addNote({
            title: noteBody.length > 60 ? `${noteBody.slice(0, 60)}…` : noteBody,
            space: 'product-ai',
            summary: 'Ghi nhanh từ Hộp lệnh Cmd+K',
            content: `## Ghi chú nhanh\n${noteBody}`,
            tags: ['Quick Capture'],
            pinned: false,
            readMinutes: 2,
          });
          pushToast({ title: 'Đã lưu vào Tom Brain', description: noteBody });
        },
      });
    }

    const slashCal = trimmed.match(/^\/cal\s+(\d{1,2})[:h](\d{2})?\s+(.+)/i);
    if (slashCal) {
      const sh = String(Math.min(23, Number(slashCal[1]))).padStart(2, '0');
      const sm = slashCal[2] ?? '00';
      const eh = String(Math.min(23, Number(slashCal[1]) + 1)).padStart(2, '0');
      const title = slashCal[3].trim();
      dynamic.push({
        id: 'dyn-cal',
        group: 'Thực thi Tức thì',
        title: `Xếp lịch hôm nay ${sh}:${sm}–${eh}:${sm}: "${title}"`,
        subtitle: 'Thêm trực tiếp vào Lịch Time-blocking',
        icon: <Calendar size={16} />,
        run: () => {
          addCalendarBlock({
            title,
            date: todayIso(0),
            startTime: `${sh}:${sm}`,
            endTime: `${eh}:${sm}`,
            category: 'deep_work',
          });
          pushToast({ title: `Đã xếp lịch ${sh}:${sm}–${eh}:${sm}`, description: title });
        },
      });
    }

    if (trimmed.startsWith('/focus ') && trimmed.length > 7) {
      const focusTitle = trimmed.slice(7).trim();
      dynamic.push({
        id: 'dyn-focus',
        group: 'Thực thi Tức thì',
        title: `Bắt đầu phiên Deep Work 50 phút: "${focusTitle}"`,
        subtitle: 'Mở đồng hồ tập trung nổi ngay trên màn hình',
        icon: <Timer size={16} />,
        run: () => {
          startFocusSession({ title: focusTitle, minutes: 50 });
        },
      });
    }

    const pokerDayMatch = trimmed.match(/^(?:ngày|day|poker)\s*(\d{1,2})$/i);
    if (pokerDayMatch) {
      const dayNum = Number(pokerDayMatch[1]);
      if (dayNum >= 1 && dayNum <= 27) {
        dynamic.push({
          id: `dyn-poker-day-${dayNum}`,
          group: 'MTT Poker Academy',
          title: `Mở bài học MTT Poker · Ngày ${String(dayNum).padStart(2, '0')}`,
          subtitle: 'Nhảy thẳng tới bài giảng & checklist thực chiến',
          icon: <Sparkles size={16} />,
          run: () => navigate(`/apps/run/mtt-poker-academy/learn/day-${dayNum}`),
        });
      }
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

    // Universal Data Search across Tom's real personal vault
    const dataMatches: CommandAction[] = [];

    for (const note of data.notes) {
      if (
        note.title.toLowerCase().includes(q) ||
        note.summary.toLowerCase().includes(q) ||
        note.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        dataMatches.push({
          id: `data-note-${note.id}`,
          group: 'Dữ liệu của bạn · Tom Brain',
          title: note.title,
          subtitle: note.summary || `Không gian ${note.space}`,
          icon: <BookOpen size={16} />,
          run: () => navigate(`/brain?note=${encodeURIComponent(note.id)}`),
        });
      }
    }

    for (const task of data.tasks) {
      if (task.title.toLowerCase().includes(q)) {
        dataMatches.push({
          id: `data-task-${task.id}`,
          group: 'Dữ liệu của bạn · Việc Đòn Bẩy',
          title: task.title,
          subtitle: `${task.status === 'done' ? 'Đã xong' : `Hạn ${task.dueDate}`} · ${task.estimatedMinutes} phút`,
          icon: <CheckCircle2 size={16} />,
          run: () => navigate('/compass/tasks'),
        });
      }
    }

    for (const goal of data.goals) {
      if (goal.title.toLowerCase().includes(q) || goal.whyItMatters.toLowerCase().includes(q)) {
        dataMatches.push({
          id: `data-goal-${goal.id}`,
          group: 'Dữ liệu của bạn · Mục tiêu OKR',
          title: `[${goal.period}] ${goal.title}`,
          subtitle: goal.whyItMatters || `${goal.keyResults.length} Key Results`,
          icon: <Target size={16} />,
          run: () => navigate('/compass'),
        });
      }
    }

    for (const contact of data.contacts) {
      if (
        contact.name.toLowerCase().includes(q) ||
        contact.roleTitle.toLowerCase().includes(q)
      ) {
        dataMatches.push({
          id: `data-contact-${contact.id}`,
          group: 'Dữ liệu của bạn · Tom Circle',
          title: contact.name,
          subtitle: `${contact.roleTitle} · Gần nhất ${contact.lastConnectedDate}`,
          icon: <Users size={16} />,
          run: () => navigate('/life/circle'),
        });
      }
    }

    for (const acc of data.accounts) {
      if (acc.name.toLowerCase().includes(q) || acc.institution.toLowerCase().includes(q)) {
        dataMatches.push({
          id: `data-acc-${acc.id}`,
          group: 'Dữ liệu của bạn · Tom Wealth',
          title: acc.name,
          subtitle: `${acc.institution} · ${privacyMasked ? '•••••• ₫' : formatVnd(acc.balanceVnd, true)}`,
          icon: <Wallet size={16} />,
          run: () => navigate('/wealth'),
        });
      }
    }

    for (const ven of data.ventures) {
      if (ven.name.toLowerCase().includes(q)) {
        dataMatches.push({
          id: `data-ven-${ven.id}`,
          group: 'Dữ liệu của bạn · Tom Ventures',
          title: ven.name,
          subtitle: `Giai đoạn ${ven.stage} · ${ven.nextMilestone}`,
          icon: <Wallet size={16} />,
          run: () => navigate('/wealth/ventures'),
        });
      }
    }

    return [
      ...dynamic,
      ...dataMatches.slice(0, 12),
      ...baseActions.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          Boolean(item.keywords?.some((kw) => kw.toLowerCase().includes(q)))
      ),
    ];
  }, [
    addCalendarBlock,
    addNote,
    addTask,
    addTransaction,
    baseActions,
    data.accounts,
    data.contacts,
    data.goals,
    data.notes,
    data.tasks,
    data.ventures,
    navigate,
    onOpenAiSpotlight,
    privacyMasked,
    pushToast,
    query,
    startFocusSession,
  ]);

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
            placeholder="Tìm ghi chú, công việc, liên hệ, bài Poker, hoặc gõ /task, /chi, /note, /cal, /focus..."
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
              const showGroupHeader = idx === 0 || filtered[idx - 1].group !== item.group;
              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <div
                      style={{
                        padding: idx === 0 ? '4px 12px 4px' : '10px 12px 4px',
                        fontSize: 10.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: 'var(--muted)',
                      }}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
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
                </React.Fragment>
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
          <span>Mẹo nhanh: <code>/task</code> · <code>/chi 85k ...</code> · <code>/note</code> · <code>/cal 14:00 ...</code> · <code>/focus ...</code></span>
          <span>↑↓ Di chuyển · Enter Thực thi</span>
        </div>
      </div>
    </div>
  );
};
