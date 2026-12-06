import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Flame,
  LayoutGrid,
  Link2,
  List,
  Pin,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  todayIso,
  useTomStore,
  type LeverageTask,
  type LeverageTier,
  type TaskStatus,
} from '@tom-os/db';
import { useTomShell } from '@tom-os/app-kit';
import { EmptyState, KpiStrip, Modal, useTomUI } from '@tom-os/ui';
import {
  catPillStyle,
  formatDateVi,
  formatMinutesVi,
  LEVERAGE_TIER_META,
  TASK_DOMAIN_META,
  TASK_STATUS_META,
} from './helpers';

export interface TasksViewProps {
  openNewTaskModal: boolean;
  onOpenNewTaskModal: () => void;
  onCloseNewTaskModal: () => void;
}

type TaskFilterKey = 'all' | 'high_leverage' | 'pinned_today' | 'completed';

export const TasksView: React.FC<TasksViewProps> = ({
  openNewTaskModal,
  onOpenNewTaskModal,
  onCloseNewTaskModal,
}) => {
  const {
    data,
    addTask,
    updateTask,
    toggleTaskDone,
    toggleTaskPinToday,
    deleteTask,
    restoreTask,
  } = useTomStore();
  const { startFocusSession } = useTomShell();
  const { pushToast } = useTomUI();
  const navigate = useNavigate();

  const today = todayIso(0);

  // Filter & display mode
  const [filter, setFilter] = useState<TaskFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // 3-second Quick Capture Bar State
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTier, setQuickTier] = useState<LeverageTier>('high_leverage');
  const [quickMinutes, setQuickMinutes] = useState<number>(45);
  const [quickPinned, setQuickPinned] = useState<boolean>(true);
  const [quickGoalId, setQuickGoalId] = useState<string>('');

  // Full Task Modal State
  const [modalTitle, setModalTitle] = useState('');
  const [modalNotes, setModalNotes] = useState('');
  const [modalTier, setModalTier] = useState<LeverageTier>('high_leverage');
  const [modalDomain, setModalDomain] = useState<LeverageTask['domain']>('compass');
  const [modalDueDate, setModalDueDate] = useState(today);
  const [modalMinutes, setModalMinutes] = useState('60');
  const [modalPinned, setModalPinned] = useState(true);
  const [modalGoalId, setModalGoalId] = useState('');

  const handleQuickCapture = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) {
      pushToast({
        title: 'Nhập tên đầu việc cần thực thi',
        tone: 'warn',
      });
      return;
    }

    addTask({
      title: trimmed,
      leverageTier: quickTier,
      domain: 'compass',
      status: 'todo',
      dueDate: today,
      estimatedMinutes: quickMinutes,
      pinnedToday: quickPinned,
      linkedGoalId: quickGoalId || undefined,
    });

    setQuickTitle('');
    pushToast({
      title: 'Đã thêm việc mới vào bảng thực thi',
      description: `${trimmed} (${LEVERAGE_TIER_META[quickTier].label})`,
      tone: 'ok',
    });
  };

  const handleCreateDetailedTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = modalTitle.trim();
    if (!trimmed) {
      pushToast({ title: 'Vui lòng nhập tiêu đề công việc', tone: 'warn' });
      return;
    }

    addTask({
      title: trimmed,
      notes: modalNotes.trim() || undefined,
      leverageTier: modalTier,
      domain: modalDomain,
      status: 'todo',
      dueDate: modalDueDate || today,
      estimatedMinutes: Math.max(5, Number(modalMinutes) || 45),
      pinnedToday: modalPinned,
      linkedGoalId: modalGoalId || undefined,
    });

    setModalTitle('');
    setModalNotes('');
    setModalTier('high_leverage');
    setModalDomain('compass');
    setModalDueDate(today);
    setModalMinutes('60');
    setModalPinned(true);
    setModalGoalId('');
    onCloseNewTaskModal();

    pushToast({
      title: 'Đã tạo đầu việc chiến lược',
      description: trimmed,
      tone: 'ok',
    });
  };

  // KPI computations
  const kpiStats = useMemo(() => {
    const highLeverageOpen = data.tasks.filter(
      (t) => t.leverageTier === 'high_leverage' && t.status !== 'done'
    ).length;
    const pinnedOpen = data.tasks.filter(
      (t) => t.pinnedToday && t.status !== 'done'
    ).length;
    const totalPinned = data.tasks.filter((t) => t.pinnedToday).length;
    const completedCount = data.tasks.filter((t) => t.status === 'done').length;
    const focusMinutesToday = data.tasks
      .filter(
        (t) =>
          t.status !== 'done' && (t.pinnedToday || t.dueDate === today)
      )
      .reduce((sum, t) => sum + t.estimatedMinutes, 0);
    const focusHoursText = (focusMinutesToday / 60)
      .toFixed(1)
      .replace(/\.0$/, '');

    return {
      highLeverageOpen,
      pinnedOpen,
      totalPinned,
      completedCount,
      focusMinutesToday,
      focusHoursText,
    };
  }, [data.tasks, today]);

  const goalLookup = useMemo(() => {
    const map = new Map<string, string>();
    data.goals.forEach((g) => map.set(g.id, g.title));
    return map;
  }, [data.goals]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.tasks
      .filter((t) => {
        if (filter === 'high_leverage' && t.leverageTier !== 'high_leverage') {
          return false;
        }
        if (filter === 'pinned_today' && !t.pinnedToday) {
          return false;
        }
        if (filter === 'completed' && t.status !== 'done') {
          return false;
        }
        if (q) {
          const hay = `${t.title} ${t.notes ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Open tasks before done tasks (unless viewing completed tab)
        const aDone = a.status === 'done' ? 1 : 0;
        const bDone = b.status === 'done' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;

        // Pinned today first
        const aPin = a.pinnedToday ? 0 : 1;
        const bPin = b.pinnedToday ? 0 : 1;
        if (aPin !== bPin) return aPin - bPin;

        // Leverage tier rank
        const rankDiff =
          LEVERAGE_TIER_META[a.leverageTier].rank -
          LEVERAGE_TIER_META[b.leverageTier].rank;
        if (rankDiff !== 0) return rankDiff;

        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [data.tasks, filter, searchQuery]);

  const filterChips: { id: TaskFilterKey; label: string; count: number }[] = [
    { id: 'all', label: 'Tất cả', count: data.tasks.length },
    {
      id: 'high_leverage',
      label: 'Việc Đòn Bẩy Cao',
      count: data.tasks.filter((t) => t.leverageTier === 'high_leverage').length,
    },
    {
      id: 'pinned_today',
      label: 'Ghim hôm nay',
      count: data.tasks.filter((t) => t.pinnedToday).length,
    },
    {
      id: 'completed',
      label: 'Đã hoàn thành',
      count: data.tasks.filter((t) => t.status === 'done').length,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Việc Đòn Bẩy Cao đang mở',
            value: <span className="tabular">{kpiStats.highLeverageOpen}</span>,
            sub: 'Ưu tiên số 1 tạo kết quả đột phá',
            badge: <Flame size={14} style={{ color: 'var(--primary)' }} />,
          },
          {
            label: 'Ghim hôm nay',
            value: <span className="tabular">{kpiStats.pinnedOpen}</span>,
            sub: `Đang mở trên tổng ${kpiStats.totalPinned} việc đã ghim`,
            badge: <Pin size={14} style={{ color: 'var(--info-fg)' }} />,
          },
          {
            label: 'Đã hoàn thành',
            value: <span className="tabular">{kpiStats.completedCount}</span>,
            sub: `Trên tổng số ${data.tasks.length} đầu việc`,
            badge: <CheckCircle2 size={14} style={{ color: 'var(--ok-fg)' }} />,
          },
          {
            label: 'Tổng giờ tập trung hôm nay',
            value: (
              <span className="tabular">{kpiStats.focusHoursText} giờ</span>
            ),
            sub: `${kpiStats.focusMinutesToday} phút thực thi dự kiến`,
            badge: <Clock size={14} style={{ color: 'var(--muted)' }} />,
          },
        ]}
      />

      {/* 3-Second Quick-Capture Inline Bar */}
      <form
        onSubmit={handleQuickCapture}
        className="os-card"
        style={{ padding: '14px 16px' }}
        aria-label="Ghi nhanh đầu việc trong 3 giây"
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 10,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--primary-text)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Sparkles size={13} />
            Quick Capture 3 giây · Ghi nhanh việc đòn bẩy không đứt mạch tập trung
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onOpenNewTaskModal}
          >
            + Mở biểu mẫu đầy đủ
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <input
            type="text"
            className="os-input"
            style={{ flex: '1 1 280px' }}
            placeholder="Nhập đầu việc quan trọng rồi nhấn Enter (VD: Chốt kiến trúc thanh toán AI SaaS)..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
          />

          <select
            aria-label="Mức độ đòn bẩy"
            className="os-select"
            style={{ width: 'auto', minWidth: 142 }}
            value={quickTier}
            onChange={(e) => setQuickTier(e.target.value as LeverageTier)}
          >
            <option value="high_leverage">⚡ Đòn bẩy cao</option>
            <option value="momentum">🚀 Giữ đà tiến</option>
            <option value="maintenance">🔧 Vận hành nền</option>
          </select>

          <select
            aria-label="Thời lượng ước tính"
            className="os-select tabular"
            style={{ width: 'auto', minWidth: 96 }}
            value={quickMinutes}
            onChange={(e) => setQuickMinutes(Number(e.target.value))}
          >
            <option value={15}>15 phút</option>
            <option value={30}>30 phút</option>
            <option value={45}>45 phút</option>
            <option value={60}>60 phút</option>
            <option value={90}>90 phút</option>
            <option value={120}>120 phút</option>
          </select>

          <select
            aria-label="Gắn mục tiêu OKR"
            className="os-select"
            style={{ width: 'auto', maxWidth: 210 }}
            value={quickGoalId}
            onChange={(e) => setQuickGoalId(e.target.value)}
          >
            <option value="">Không gắn OKR</option>
            {data.goals.map((g) => (
              <option key={g.id} value={g.id}>
                🎯 {g.period}: {g.title.slice(0, 34)}
                {g.title.length > 34 ? '…' : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`os-chip ${quickPinned ? 'active' : ''}`}
            style={{ height: 38 }}
            aria-pressed={quickPinned}
            onClick={() => setQuickPinned((prev) => !prev)}
            title="Ghim vào danh sách ưu tiên hôm nay"
          >
            <Pin size={13} />
            Ghim hôm nay
          </button>

          <button type="submit" className="btn btn-primary" style={{ height: 38 }}>
            <Plus size={15} />
            Thêm nhanh
          </button>
        </div>
      </form>

      {/* Filter Chips + Search + Layout Switcher */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div className="os-chip-row" role="group" aria-label="Bộ lọc công việc">
          {filterChips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                className={`os-chip ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => setFilter(chip.id)}
              >
                <span>{chip.label}</span>
                <span className="tabular" style={{ opacity: 0.75 }}>
                  ({chip.count})
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 210 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              className="os-input"
              style={{ height: 32, paddingLeft: 30, fontSize: 12.5 }}
              placeholder="Tìm nhanh đầu việc..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'inline-flex',
              padding: 2,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
            }}
          >
            <button
              type="button"
              className="btn btn-sm"
              style={{
                height: 26,
                border: 0,
                background: viewMode === 'cards' ? 'var(--surface)' : 'transparent',
                color: viewMode === 'cards' ? 'var(--text)' : 'var(--muted)',
              }}
              onClick={() => setViewMode('cards')}
              title="Chế độ Thẻ chi tiết"
            >
              <LayoutGrid size={13} />
              Thẻ
            </button>
            <button
              type="button"
              className="btn btn-sm"
              style={{
                height: 26,
                border: 0,
                background: viewMode === 'table' ? 'var(--surface)' : 'transparent',
                color: viewMode === 'table' ? 'var(--text)' : 'var(--muted)',
              }}
              onClick={() => setViewMode('table')}
              title="Chế độ Bảng điều hành"
            >
              <List size={13} />
              Bảng
            </button>
          </div>
        </div>
      </div>

      {/* Task List Content */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 size={28} />}
          title="Không có đầu việc nào khớp bộ lọc hiện tại"
          description="Hãy nhập nhanh việc đòn bẩy mới ở thanh Quick Capture phía trên hoặc chuyển sang bộ lọc Tất cả."
          action={
            filter !== 'all' || searchQuery ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
              >
                Xem toàn bộ đầu việc
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'cards' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredTasks.map((task) => {
            const isDone = task.status === 'done';
            const tierMeta = LEVERAGE_TIER_META[task.leverageTier];
            const domainMeta = TASK_DOMAIN_META[task.domain];
            const statusMeta = TASK_STATUS_META[task.status];
            const isOverdue = !isDone && task.dueDate < today;
            const isDueToday = task.dueDate === today;
            const linkedGoalTitle = task.linkedGoalId
              ? goalLookup.get(task.linkedGoalId)
              : undefined;

            return (
              <article
                key={task.id}
                className="os-card"
                style={{
                  padding: '14px 16px',
                  opacity: isDone ? 0.78 : 1,
                  borderLeft:
                    task.leverageTier === 'high_leverage' && !isDone
                      ? '3.5px solid var(--primary)'
                      : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  {/* Tactile Completion Toggle */}
                  <button
                    type="button"
                    aria-label={
                      isDone
                        ? `Đánh dấu chưa xong: ${task.title}`
                        : `Hoàn thành: ${task.title}`
                    }
                    onClick={() => {
                      toggleTaskDone(task.id);
                      pushToast({
                        title: isDone
                          ? 'Đã mở lại đầu việc'
                          : 'Hoàn thành xuất sắc!',
                        description: task.title,
                        tone: isDone ? 'info' : 'ok',
                        actionLabel: !isDone && task.linkedGoalId ? 'Cập nhật OKR' : undefined,
                        onAction:
                          !isDone && task.linkedGoalId ? () => navigate('/compass') : undefined,
                      });
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      marginTop: 2,
                      borderRadius: '50%',
                      border: isDone
                        ? '2px solid var(--ok-fg)'
                        : '2px solid var(--border-strong)',
                      background: isDone ? 'var(--ok-bg)' : 'var(--surface)',
                      color: 'var(--ok-fg)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {isDone && <Check size={13} strokeWidth={3} />}
                  </button>

                  {/* Main Task Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 600,
                            color: isDone ? 'var(--muted)' : 'var(--text)',
                            textDecoration: isDone ? 'line-through' : 'none',
                            lineHeight: 1.4,
                          }}
                        >
                          {task.title}
                        </div>
                        {task.notes && (
                          <p
                            style={{
                              margin: '4px 0 0',
                              fontSize: 13,
                              color: 'var(--muted)',
                              lineHeight: 1.5,
                            }}
                          >
                            {task.notes}
                          </p>
                        )}
                      </div>

                      {/* Right Quick Actions */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          flexShrink: 0,
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          type="button"
                          className={`os-chip ${task.pinnedToday ? 'active' : ''}`}
                          style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                          aria-pressed={task.pinnedToday}
                          onClick={() => {
                            toggleTaskPinToday(task.id);
                            pushToast({
                              title: task.pinnedToday
                                ? 'Đã bỏ ghim hôm nay'
                                : 'Đã ghim vào ưu tiên hôm nay',
                              description: task.title,
                            });
                          }}
                        >
                          <Pin size={12} />
                          {task.pinnedToday ? 'Đã ghim' : 'Ghim'}
                        </button>

                        <select
                          aria-label={`Trạng thái: ${task.title}`}
                          className="os-select"
                          style={{
                            width: 'auto',
                            height: 28,
                            padding: '0 8px',
                            fontSize: 11.5,
                          }}
                          value={task.status}
                          onChange={(e) =>
                            updateTask(task.id, {
                              status: e.target.value as TaskStatus,
                            })
                          }
                        >
                          <option value="todo">Chờ làm</option>
                          <option value="in_progress">Đang làm</option>
                          <option value="done">Hoàn thành</option>
                        </select>

                        {!isDone && (
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            style={{ height: 28, padding: '0 8px', fontSize: 11.5 }}
                            title="Bắt đầu đồng hồ tập trung sâu cho việc này"
                            onClick={() =>
                              startFocusSession({
                                title: task.title,
                                minutes: task.estimatedMinutes || 50,
                                taskId: task.id,
                              })
                            }
                          >
                            <Play size={11.5} /> Focus
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 28, height: 28 }}
                          aria-label={`Xóa việc ${task.title}`}
                          title="Xóa đầu việc"
                          onClick={() => {
                            deleteTask(task.id);
                            pushToast({
                              title: 'Đã xóa đầu việc',
                              description: task.title,
                              actionLabel: 'Hoàn tác',
                              onAction: () => restoreTask(task),
                            });
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Metadata Badges & Goal Linker Row */}
                    <div
                      style={{
                        marginTop: 10,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span className={`os-badge ${tierMeta.badgeClass}`}>
                          {tierMeta.label}
                        </span>
                        <span
                          className="os-badge"
                          style={catPillStyle(domainMeta.catIndex)}
                        >
                          {domainMeta.label}
                        </span>
                        <span className={`os-badge ${statusMeta.badgeClass}`}>
                          {statusMeta.label}
                        </span>
                        <span className="os-badge tabular">
                          <Clock size={11} />
                          {formatMinutesVi(task.estimatedMinutes)}
                        </span>
                        <span
                          className={`os-badge tabular ${
                            isOverdue ? 'urgent' : isDueToday ? 'warn' : ''
                          }`}
                        >
                          {isOverdue
                            ? `Quá hạn · ${formatDateVi(task.dueDate)}`
                            : isDueToday
                            ? 'Hạn hôm nay'
                            : `Hạn ${formatDateVi(task.dueDate)}`}
                        </span>
                      </div>

                      {/* Goal Link Selector */}
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          maxWidth: '100%',
                        }}
                      >
                        <Link2
                          size={13}
                          style={{
                            color: linkedGoalTitle
                              ? 'var(--primary)'
                              : 'var(--muted)',
                            flexShrink: 0,
                          }}
                        />
                        <select
                          aria-label={`Liên kết OKR cho ${task.title}`}
                          className="os-select"
                          style={{
                            width: 'auto',
                            maxWidth: 260,
                            height: 27,
                            padding: '0 8px',
                            fontSize: 11.5,
                            background: linkedGoalTitle
                              ? 'var(--primary-light)'
                              : 'var(--surface-2)',
                            color: linkedGoalTitle
                              ? 'var(--primary-text)'
                              : 'var(--muted)',
                            borderColor: linkedGoalTitle
                              ? 'var(--primary-border)'
                              : 'var(--border)',
                          }}
                          value={task.linkedGoalId ?? ''}
                          onChange={(e) => {
                            const nextGoalId = e.target.value || undefined;
                            updateTask(task.id, { linkedGoalId: nextGoalId });
                            pushToast({
                              title: nextGoalId
                                ? 'Đã liên kết với Mục tiêu OKR'
                                : 'Đã gỡ liên kết OKR',
                              description: nextGoalId
                                ? goalLookup.get(nextGoalId)
                                : task.title,
                            });
                          }}
                        >
                          <option value="">+ Gắn vào Mục tiêu OKR...</option>
                          {data.goals.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.period} · {g.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Executive Table View (.os-table-wrap) */
        <div className="os-table-wrap">
          <table className="os-table">
            <thead>
              <tr>
                <th style={{ width: 42 }}>Xong</th>
                <th>Đầu việc thực thi</th>
                <th>Đòn bẩy</th>
                <th>Gắn kết OKR</th>
                <th>Thời lượng</th>
                <th>Hạn chót</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map((task) => {
                const isDone = task.status === 'done';
                const tierMeta = LEVERAGE_TIER_META[task.leverageTier];
                return (
                  <tr key={task.id} style={{ opacity: isDone ? 0.72 : 1 }}>
                    <td>
                      <button
                        type="button"
                        aria-label={`Hoàn thành ${task.title}`}
                        onClick={() => toggleTaskDone(task.id)}
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          border: isDone
                            ? '2px solid var(--ok-fg)'
                            : '2px solid var(--border-strong)',
                          background: isDone ? 'var(--ok-bg)' : 'var(--surface)',
                          color: 'var(--ok-fg)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isDone && <Check size={12} strokeWidth={3} />}
                      </button>
                    </td>
                    <td>
                      <div
                        style={{
                          fontWeight: 600,
                          textDecoration: isDone ? 'line-through' : 'none',
                        }}
                      >
                        {task.title}
                      </div>
                      {task.notes && (
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {task.notes}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`os-badge ${tierMeta.badgeClass}`}>
                        {tierMeta.label}
                      </span>
                    </td>
                    <td>
                      <select
                        aria-label="Liên kết mục tiêu"
                        className="os-select"
                        style={{ height: 28, fontSize: 12, padding: '0 8px', maxWidth: 200 }}
                        value={task.linkedGoalId ?? ''}
                        onChange={(e) =>
                          updateTask(task.id, {
                            linkedGoalId: e.target.value || undefined,
                          })
                        }
                      >
                        <option value="">— Chưa gắn —</option>
                        {data.goals.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.period}: {g.title}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="tabular">
                      {formatMinutesVi(task.estimatedMinutes)}
                    </td>
                    <td className="tabular">{formatDateVi(task.dueDate)}</td>
                    <td>
                      <select
                        aria-label="Đổi trạng thái"
                        className="os-select"
                        style={{ height: 28, fontSize: 12, padding: '0 8px', width: 'auto' }}
                        value={task.status}
                        onChange={(e) =>
                          updateTask(task.id, {
                            status: e.target.value as TaskStatus,
                          })
                        }
                      >
                        <option value="todo">Chờ làm</option>
                        <option value="in_progress">Đang làm</option>
                        <option value="done">Hoàn thành</option>
                      </select>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <button
                          type="button"
                          className={`btn btn-sm ${task.pinnedToday ? 'btn-soft' : 'btn-ghost'}`}
                          onClick={() => toggleTaskPinToday(task.id)}
                          title="Ghim hôm nay"
                        >
                          <Pin size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 28, height: 28 }}
                          onClick={() => {
                            deleteTask(task.id);
                            pushToast({
                              title: 'Đã xóa đầu việc',
                              description: task.title,
                              actionLabel: 'Hoàn tác',
                              onAction: () => restoreTask(task),
                            });
                          }}
                          aria-label={`Xóa ${task.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Detailed Add Task Modal */}
      <Modal
        open={openNewTaskModal}
        onClose={onCloseNewTaskModal}
        title="Thêm Việc Đòn Bẩy Chi Tiết"
        subtitle="Phân loại rõ tầng đòn bẩy, thời lượng tập trung và gắn trực tiếp vào Mục tiêu OKR."
        maxWidth={580}
        footer={
          <>
            <button type="button" className="btn" onClick={onCloseNewTaskModal}>
              Hủy
            </button>
            <button
              type="submit"
              form="detailed-task-form"
              className="btn btn-primary"
            >
              Lưu đầu việc
            </button>
          </>
        }
      >
        <form
          id="detailed-task-form"
          onSubmit={handleCreateDetailedTask}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label className="os-field-label" htmlFor="dt-title">
              Tên đầu việc cần thực thi
            </label>
            <input
              id="dt-title"
              type="text"
              className="os-input"
              value={modalTitle}
              onChange={(e) => setModalTitle(e.target.value)}
              placeholder="Ví dụ: Thiết kế hệ thống tự động hóa báo cáo dòng tiền..."
              required
            />
          </div>

          <div className="os-grid-2" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="dt-tier">
                Tầng đòn bẩy
              </label>
              <select
                id="dt-tier"
                className="os-select"
                value={modalTier}
                onChange={(e) => setModalTier(e.target.value as LeverageTier)}
              >
                <option value="high_leverage">
                  Đòn bẩy cao (Tích lũy dài hạn)
                </option>
                <option value="momentum">Giữ đà tiến (Momentum)</option>
                <option value="maintenance">Vận hành nền (Maintenance)</option>
              </select>
            </div>

            <div>
              <label className="os-field-label" htmlFor="dt-domain">
                Không gian liên quan
              </label>
              <select
                id="dt-domain"
                className="os-select"
                value={modalDomain}
                onChange={(e) =>
                  setModalDomain(e.target.value as LeverageTask['domain'])
                }
              >
                <option value="compass">Tom Compass · Chiến lược</option>
                <option value="ventures">Dự án & Sản phẩm AI</option>
                <option value="wealth">Tom Wealth · Tài sản</option>
                <option value="life">Tom Life · Gia đình & Sức khỏe</option>
                <option value="brain">Tom Brain · Tri thức</option>
              </select>
            </div>
          </div>

          <div className="os-grid-2" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="dt-due">
                Ngày hoàn thành mục tiêu
              </label>
              <input
                id="dt-due"
                type="date"
                className="os-input tabular"
                value={modalDueDate}
                onChange={(e) => setModalDueDate(e.target.value)}
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="dt-mins">
                Thời lượng tập trung dự kiến (phút)
              </label>
              <input
                id="dt-mins"
                type="number"
                min="5"
                step="5"
                className="os-input tabular"
                value={modalMinutes}
                onChange={(e) => setModalMinutes(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="os-field-label" htmlFor="dt-goal">
              Đóng góp cho Mục tiêu OKR nào?
            </label>
            <select
              id="dt-goal"
              className="os-select"
              value={modalGoalId}
              onChange={(e) => setModalGoalId(e.target.value)}
            >
              <option value="">— Không gắn cố định —</option>
              {data.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.period}] {g.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="os-field-label" htmlFor="dt-notes">
              Ghi chú định hướng / Tiêu chí hoàn thành (Definition of Done)
            </label>
            <textarea
              id="dt-notes"
              className="os-textarea"
              rows={3}
              value={modalNotes}
              onChange={(e) => setModalNotes(e.target.value)}
              placeholder="Ghi rõ kết quả đầu ra cụ thể..."
            />
          </div>

          <div>
            <button
              type="button"
              className={`os-chip ${modalPinned ? 'active' : ''}`}
              aria-pressed={modalPinned}
              onClick={() => setModalPinned((prev) => !prev)}
            >
              <Pin size={13} />
              Ghim vào danh sách thực thi ngay hôm nay
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
