import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  Flame,
  Layers,
  Moon,
  Play,
  Plus,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { todayIso, useTomStore, type TodaySignalItem } from '@tom-os/db';
import { useTomShell } from '@tom-os/app-kit';
import {
  CustomAppTile,
  KpiStrip,
  Modal,
  PrivacyValue,
  useTomUI,
} from '@tom-os/ui';

function greetingByHour(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function getIsoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const TomHubPage: React.FC = () => {
  const {
    data,
    signals,
    wealthMetrics,
    upsertTodayCheckin,
    toggleTaskDone,
    toggleHabitDate,
    touchContactToday,
    addTask,
    rescheduleTodayTasksToTomorrow,
    addWeeklyReview,
    recordAppLaunch,
  } = useTomStore();
  const { openAiSpotlight, startFocusSession } = useTomShell();
  const { pushToast } = useTomUI();
  const navigate = useNavigate();

  const today = todayIso(0);
  const isEveningNow = new Date().getHours() >= 16;
  const todayCheckin = data.checkins.find((c) => c.date === today);
  const [ritualOpen, setRitualOpen] = useState(false);
  const [ritualMode, setRitualMode] = useState<'morning' | 'evening'>(
    isEveningNow ? 'evening' : 'morning'
  );
  const [energyInput, setEnergyInput] = useState<1 | 2 | 3 | 4 | 5>(todayCheckin?.energyLevel ?? 4);
  const [intentionInput, setIntentionInput] = useState(todayCheckin?.morningIntention ?? '');
  const [gratitudeInput, setGratitudeInput] = useState(todayCheckin?.gratitudeNote ?? '');
  const [winInput, setWinInput] = useState((todayCheckin?.eveningWins ?? []).join('\n'));
  const [quickTaskTitle, setQuickTaskTitle] = useState('');

  // Weekly Review Modal state
  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [weeklyWins, setWeeklyWins] = useState('');
  const [weeklyBottleneck, setWeeklyBottleneck] = useState('');
  const [weeklyNextFocus, setWeeklyNextFocus] = useState('');

  const activeGoals = data.goals.filter((g) => g.period !== 'Tầm nhìn 3 năm');
  const avgGoalPct =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((sum, g) => {
            const gAvg =
              g.keyResults.length > 0
                ? g.keyResults.reduce(
                    (ks, kr) => ks + Math.min(100, (kr.current / Math.max(1, kr.target)) * 100),
                    0
                  ) / g.keyResults.length
                : 0;
            return sum + gAvg;
          }, 0) / activeGoals.length
        )
      : 0;

  const todayBlocks = data.calendarBlocks.filter((b) => b.date === today);
  const topLeverageTasks = data.tasks
    .filter((t) => t.status !== 'done' && (t.pinnedToday || t.leverageTier === 'high_leverage'))
    .slice(0, 5);
  const completedTasksCount = data.tasks.filter((t) => t.status === 'done').length;
  const unfinishedTodayCount = data.tasks.filter(
    (t) => t.status !== 'done' && (t.dueDate <= today || t.pinnedToday)
  ).length;

  const last7HabitPct = useMemo(() => {
    if (data.habits.length === 0) return 0;
    const days = new Set(Array.from({ length: 7 }, (_, i) => todayIso(-i)));
    const totalTarget = data.habits.reduce((s, h) => s + Math.max(1, h.targetPerWeek), 0);
    const totalDone = data.habits.reduce(
      (s, h) => s + h.completedDates.filter((d) => days.has(d)).length,
      0
    );
    return Math.min(100, Math.round((totalDone / Math.max(1, totalTarget)) * 100));
  }, [data.habits]);

  const hasAnyCoreData =
    data.goals.length > 0 ||
    data.accounts.length > 0 ||
    data.tasks.length > 0 ||
    data.habits.length > 0 ||
    data.checkins.length > 0;

  const needsOnboarding = !data.profile.onboardingCompleted;

  const openRitualModal = (mode?: 'morning' | 'evening') => {
    setRitualMode(mode ?? (new Date().getHours() >= 16 ? 'evening' : 'morning'));
    setEnergyInput(todayCheckin?.energyLevel ?? 4);
    setIntentionInput(todayCheckin?.morningIntention ?? '');
    setGratitudeInput(todayCheckin?.gratitudeNote ?? '');
    setWinInput((todayCheckin?.eveningWins ?? []).join('\n'));
    setRitualOpen(true);
  };

  const handleSaveWeeklyReview = (e: React.FormEvent) => {
    e.preventDefault();
    addWeeklyReview({
      weekKey: getIsoWeekKey(),
      tasksDoneCount: completedTasksCount,
      habitAvgPct: last7HabitPct,
      avgGoalPct,
      topWins: weeklyWins.trim() || 'Duy trì đều nhịp mục tiêu trong tuần.',
      bottleneck: weeklyBottleneck.trim(),
      nextWeekFocus: weeklyNextFocus.trim() || 'Tập trung dứt điểm việc đòn bẩy cao nhất.',
    });
    setWeeklyWins('');
    setWeeklyBottleneck('');
    setWeeklyNextFocus('');
    setWeeklyOpen(false);
    pushToast({
      title: `Đã lưu Tổng kết Tuần ${getIsoWeekKey()}!`,
      description: 'Giữ nhịp phản tư cuối tuần giúp bạn tăng trưởng đều qua từng quý.',
    });
  };

  const handleSignalAction = (sig: TodaySignalItem) => {
    const action = sig.quickAction;
    if (!action) {
      navigate(sig.sourceRoute);
      return;
    }
    switch (action.kind) {
      case 'morning_checkin':
        openRitualModal('morning');
        return;
      case 'weekly_review':
        setWeeklyOpen(true);
        return;
      case 'complete_task': {
        const taskObj = data.tasks.find((t) => t.id === action.taskId);
        toggleTaskDone(action.taskId);
        pushToast({
          title: 'Đã hoàn thành đầu việc',
          description: sig.title,
          actionLabel: taskObj?.linkedGoalId ? 'Cập nhật OKR' : undefined,
          onAction: taskObj?.linkedGoalId ? () => navigate('/compass') : undefined,
        });
        return;
      }
      case 'toggle_habit_today':
        toggleHabitDate(action.habitId, today);
        pushToast({ title: 'Đã ghi nhận thói quen hôm nay', description: sig.title });
        return;
      case 'touch_contact_today':
        touchContactToday(action.contactId);
        pushToast({ title: 'Đã cập nhật kết nối', description: sig.title });
        return;
    }
  };

  const handleSaveRitual = (e: React.FormEvent) => {
    e.preventDefault();
    const wins = winInput
      .split('\n')
      .map((w) => w.trim())
      .filter(Boolean);
    upsertTodayCheckin({
      energyLevel: energyInput,
      morningIntention: intentionInput.trim() || 'Tập trung hoàn thành việc quan trọng nhất hôm nay',
      gratitudeNote: gratitudeInput.trim(),
      eveningWins: wins,
      completedMorning: true,
      completedEvening: wins.length > 0 || Boolean(gratitudeInput.trim()),
    });
    setRitualOpen(false);
    pushToast({
      title: 'Đã lưu Check-in hôm nay',
      description: `Năng lượng ${energyInput}/5⚡`,
    });
  };

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTaskTitle.trim();
    if (!clean) return;
    addTask({
      title: clean,
      leverageTier: 'high_leverage',
      domain: 'compass',
      status: 'todo',
      dueDate: today,
      estimatedMinutes: 60,
      pinnedToday: true,
    });
    setQuickTaskTitle('');
    pushToast({ title: 'Đã thêm vào Việc ưu tiên hôm nay', description: clean });
  };

  return (
    <div className="os-container">
      {/* 1. Clean Greeting Header */}
      <section
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
          paddingTop: 4,
        }}
      >
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--primary-text)', marginBottom: 4 }}>
            {new Date().toLocaleDateString('vi-VN', {
              weekday: 'long',
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}
            {todayCheckin ? ` · Năng lượng ${todayCheckin.energyLevel}/5 ⚡` : ''}
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 27,
              lineHeight: 1.25,
              fontWeight: 600,
              letterSpacing: '-0.022em',
            }}
          >
            {greetingByHour()}, {data.profile.displayName}
          </h1>
          {(todayCheckin?.morningIntention || data.profile.northStar) && (
            <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--muted)', maxWidth: '68ch' }}>
              {todayCheckin?.morningIntention || data.profile.northStar}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-soft" onClick={() => openRitualModal()}>
            {isEveningNow ? <Moon size={15} /> : <Sun size={15} />}
            {isEveningNow
              ? 'Chốt ngày & Phản tư'
              : todayCheckin?.completedMorning
                ? 'Cập nhật Check-in'
                : 'Khởi động sáng'}
          </button>
          <button type="button" className="btn" onClick={() => setWeeklyOpen(true)}>
            <CalendarCheck2 size={15} /> Weekly Review
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openAiSpotlight()}
          >
            <Sparkles size={15} /> Quân sư AI
          </button>
        </div>
      </section>

      {/* 2. Fast Onboarding Banner (shown until user completes or skips onboarding) */}
      {needsOnboarding && (
        <section
          className="os-card spotlight"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            padding: '18px 20px',
          }}
        >
          <div style={{ maxWidth: 560 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--primary-text)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Không gian sạch · Sẵn sàng thiết lập
            </div>
            <h2 style={{ margin: '4px 0 6px', fontSize: 18, fontWeight: 700 }}>
              Thiết lập Tom’s OS với dữ liệu thật của bạn trong 60 giây
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
              Toàn bộ dữ liệu mẫu đã được dọn sạch. Chọn giao diện, nhập nhanh mục tiêu, việc hôm nay, mốc tài chính và thói quen theo ý bạn.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/onboarding')}
          >
            <Sparkles size={15} /> Bắt đầu thiết lập nhanh <ArrowRight size={14} />
          </button>
        </section>
      )}

      {/* 3. Compact KPI Strip (only shown once user has populated real data) */}
      {hasAnyCoreData && (
        <KpiStrip
          items={[
            {
              label: 'Mục tiêu Quý',
              value: activeGoals.length > 0 ? `${avgGoalPct}%` : '—',
              sub: activeGoals.length > 0 ? `${activeGoals.length} mục tiêu đang chạy` : 'Chưa thêm mục tiêu',
            },
            {
              label: 'Tài sản ròng (Tom Wealth)',
              value:
                data.accounts.length > 0 ? (
                  <PrivacyValue amountVnd={wealthMetrics.netWorthVnd} compact />
                ) : (
                  '—'
                ),
              badge:
                data.profile.freedomTargetVnd > 0 ? (
                  <span className="os-badge brand">{wealthMetrics.freedomProgressPct}% mốc</span>
                ) : undefined,
              sub:
                data.profile.monthlySafeBurnVnd > 0 && data.accounts.length > 0
                  ? `Quỹ an toàn ${wealthMetrics.runwayMonths} tháng`
                  : 'Quản lý chi tiêu gia đình ở FamAgent',
            },
            {
              label: 'Việc ưu tiên hôm nay',
              value: topLeverageTasks.length,
              sub: `${data.tasks.filter((t) => t.status === 'done').length} việc đã hoàn thành`,
            },
            {
              label: 'Nhịp sinh học & Thói quen',
              value: todayCheckin ? `${todayCheckin.energyLevel}/5 ⚡` : '—',
              sub:
                data.habits.length > 0
                  ? `${data.habits.filter((h) => h.completedDates.includes(today)).length}/${data.habits.length} thói quen hôm nay`
                  : `${todayBlocks.length} khung lịch hôm nay`,
            },
          ]}
        />
      )}

      {/* 3.5. 1-Tap Daily Habit Check-off Strip */}
      {data.habits.length > 0 && (
        <section
          className="os-card"
          style={{
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={15} style={{ color: 'var(--primary)' }} />
            <span style={{ fontSize: 13, fontWeight: 700 }}>Thói quen hôm nay</span>
            <span className="os-badge ok tabular">
              {data.habits.filter((h) => h.completedDates.includes(today)).length}/{data.habits.length}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flex: 1 }}>
            {data.habits.map((h) => {
              const done = h.completedDates.includes(today);
              return (
                <button
                  key={h.id}
                  type="button"
                  className={`os-chip ${done ? 'active' : ''}`}
                  style={{ height: 30, fontSize: 12.5 }}
                  onClick={() => {
                    toggleHabitDate(h.id, today);
                    pushToast({
                      title: done ? 'Đã bỏ dấu thói quen' : 'Đã hoàn thành thói quen hôm nay!',
                      description: h.title,
                    });
                  }}
                >
                  {done && <Check size={12.5} />}
                  {h.title}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Clean 2-Column Workspace */}
      <div className="os-asymmetric">
        {/* LEFT: Today's Tasks + Priority Signals (only if any) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="os-card">
            <div className="os-card-head">
              <h2 className="os-card-title">
                <Compass size={17} style={{ color: 'var(--primary)' }} /> Việc ưu tiên hôm nay
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate('/compass/tasks')}
              >
                Tất cả <ArrowRight size={13} />
              </button>
            </div>

            <form
              onSubmit={handleQuickAddTask}
              style={{ display: 'flex', gap: 8, marginBottom: topLeverageTasks.length > 0 ? 12 : 0 }}
            >
              <input
                className="os-input"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="+ Thêm nhanh 1 việc quan trọng cho hôm nay..."
              />
              <button type="submit" className="btn btn-primary" disabled={!quickTaskTitle.trim()}>
                <Plus size={15} /> Thêm
              </button>
            </form>

            {topLeverageTasks.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {topLeverageTasks.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 9,
                      border: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 26, height: 26, color: 'var(--primary)' }}
                        title="Đánh dấu hoàn thành"
                        onClick={() => {
                          toggleTaskDone(task.id);
                          pushToast({
                            title: 'Đã hoàn thành!',
                            description: task.title,
                            actionLabel: task.linkedGoalId ? 'Cập nhật OKR' : undefined,
                            onAction: task.linkedGoalId ? () => navigate('/compass') : undefined,
                          });
                        }}
                      >
                        <CheckCircle2 size={18} />
                      </button>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{task.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {task.estimatedMinutes} phút · Hạn {task.dueDate}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      style={{ flexShrink: 0 }}
                      title="Bắt đầu đồng hồ tập trung sâu cho việc này"
                      onClick={() =>
                        startFocusSession({
                          title: task.title,
                          minutes: task.estimatedMinutes || 50,
                          taskId: task.id,
                        })
                      }
                    >
                      <Play size={12} /> Focus
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {signals.length > 0 && (
            <section className="os-card spotlight">
              <div className="os-card-head">
                <h2 className="os-card-title">
                  <Zap size={17} style={{ color: 'var(--primary)' }} /> Tín hiệu cần xử lý
                </h2>
                <span className="os-badge brand tabular">{signals.length}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {signals.slice(0, 5).map((sig) => (
                  <div
                    key={sig.id}
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderLeft:
                        sig.priorityGroup === 1 ? '3px solid var(--primary)' : '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '11px 13px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{ minWidth: 0, flex: 1, cursor: 'pointer' }}
                      onClick={() => navigate(sig.sourceRoute)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 2 }}>
                        <span className="os-badge">{sig.sourceApp}</span>
                        <span className={`os-badge ${sig.urgencyTone}`}>{sig.urgencyLabel}</span>
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{sig.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{sig.subtitle}</div>
                    </div>

                    <button
                      type="button"
                      className={sig.quickAction ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                      onClick={() => handleSignalAction(sig)}
                    >
                      {sig.quickAction && <Check size={13} />} {sig.ctaLabel}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT: Personal Apps Launcher + Today Schedule */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="os-card">
            <div className="os-card-head">
              <h2 className="os-card-title">
                <Layers size={17} style={{ color: 'var(--primary)' }} /> Ứng dụng của bạn
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate('/apps')}
              >
                Quản lý <ArrowRight size={13} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.customApps.map((app) => (
                <div
                  key={app.id}
                  className="os-card interactive"
                  style={{
                    padding: '11px 13px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                  onClick={() => {
                    recordAppLaunch(app.id);
                    if (app.integrationLevel === 'quicklink' && app.url.startsWith('http')) {
                      window.open(app.url, '_blank', 'noopener,noreferrer');
                    } else {
                      navigate(`/apps/run/${app.slug}`);
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                    <CustomAppTile
                      name={app.name}
                      iconMode={app.iconMode}
                      presetIcon={app.presetIcon}
                      presetColor={app.presetColor}
                      uploadedIconDataUrl={app.uploadedIconDataUrl}
                      size={38}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{app.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {app.integrationLevel === 'native'
                          ? 'Native 0ms'
                          : app.integrationLevel === 'bridge'
                            ? 'Bridge đồng bộ 4 theme'
                            : 'Quick Link'}
                      </div>
                    </div>
                  </div>
                  {app.integrationLevel === 'quicklink' ? (
                    <ExternalLink size={14} style={{ color: 'var(--muted)', flexShrink: 0 }} />
                  ) : (
                    <ArrowRight size={14} style={{ color: 'var(--primary-text)', flexShrink: 0 }} />
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="os-card">
            <div className="os-card-head">
              <h2 className="os-card-title">
                <Calendar size={17} style={{ color: 'var(--primary)' }} /> Lịch hôm nay
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate('/compass/calendar')}
              >
                Mở lịch <ArrowRight size={13} />
              </button>
            </div>

            {todayBlocks.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                Chưa có khung giờ nào cho hôm nay.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {todayBlocks.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 9,
                      background: 'var(--surface-2)',
                      display: 'flex',
                      gap: 12,
                      alignItems: 'flex-start',
                    }}
                  >
                    <div
                      className="tabular"
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--primary-text)',
                        minWidth: 84,
                        paddingTop: 1,
                      }}
                    >
                      {b.startTime} – {b.endTime}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{b.title}</div>
                      {b.location && (
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                          {b.location}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Smart Time-Aware Morning / Evening Check-in Modal */}
      <Modal
        open={ritualOpen}
        onClose={() => setRitualOpen(false)}
        title={ritualMode === 'morning' ? 'Khởi động Ngày mới (30 giây)' : 'Chốt ngày & Phản tư tối'}
        subtitle={
          ritualMode === 'morning'
            ? 'Định mức năng lượng và chọn 1 trọng tâm đòn bẩy cao nhất sáng nay'
            : `Hôm nay bạn đã hoàn thành ${completedTasksCount} việc · Nhìn lại điều làm tốt và dọn gọn danh sách`
        }
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRitualOpen(false)}>
              Đóng
            </button>
            <button type="submit" form="hub-ritual-form" className="btn btn-primary">
              Lưu Check-in
            </button>
          </>
        }
      >
        <form
          id="hub-ritual-form"
          onSubmit={handleSaveRitual}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`os-chip ${ritualMode === 'morning' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setRitualMode('morning')}
            >
              <Sun size={13} /> Khởi động sáng
            </button>
            <button
              type="button"
              className={`os-chip ${ritualMode === 'evening' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setRitualMode('evening')}
            >
              <Moon size={13} /> Chốt ngày tối
            </button>
          </div>

          {ritualMode === 'morning' ? (
            <>
              <div>
                <label className="os-field-label">Mức năng lượng hôm nay (1–5 ⚡)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {([1, 2, 3, 4, 5] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`os-chip ${energyInput === lvl ? 'active' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => setEnergyInput(lvl)}
                    >
                      {lvl} ⚡
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="os-field-label">Trọng tâm số 1 hôm nay</label>
                <input
                  className="os-input"
                  value={intentionInput}
                  onChange={(e) => setIntentionInput(e.target.value)}
                  placeholder="Nếu hôm nay chỉ hoàn thành xuất sắc 1 việc, đó là gì?"
                />
              </div>
            </>
          ) : (
            <>
              {unfinishedTodayCount > 0 && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: 12.5, color: 'var(--text-2)' }}>
                    Còn <strong>{unfinishedTodayCount}</strong> việc hôm nay chưa xong.
                  </span>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => {
                      const moved = rescheduleTodayTasksToTomorrow();
                      pushToast({
                        title: `Đã chuyển ${moved} việc sang ngày mai`,
                        description: 'Tâm trí gọn gàng để nghỉ ngơi tối nay.',
                      });
                    }}
                  >
                    Dời sang ngày mai →
                  </button>
                </div>
              )}

              <div>
                <label className="os-field-label">Điều làm tốt hôm nay (mỗi dòng 1 ý)</label>
                <textarea
                  className="os-textarea"
                  rows={3}
                  value={winInput}
                  onChange={(e) => setWinInput(e.target.value)}
                  placeholder="1–3 điều bạn tự hào hoặc làm tốt hôm nay..."
                />
              </div>

              <div>
                <label className="os-field-label">Ghi chú biết ơn (tùy chọn)</label>
                <input
                  className="os-input"
                  value={gratitudeInput}
                  onChange={(e) => setGratitudeInput(e.target.value)}
                  placeholder="Một khoảnh khắc đáng nhớ hôm nay..."
                />
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Weekly Review Wizard Modal */}
      <Modal
        open={weeklyOpen}
        onClose={() => setWeeklyOpen(false)}
        title={`Tổng kết Tuần · ${getIsoWeekKey()}`}
        subtitle="5 phút cuối tuần nhìn lại dữ liệu thực tế & khóa 1 trọng tâm cho tuần mới"
        maxWidth={620}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setWeeklyOpen(false)}>
              Đóng
            </button>
            <button type="submit" form="weekly-review-form" className="btn btn-primary">
              Lưu Weekly Review
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="os-grid-3" style={{ gap: 10 }}>
            <div className="os-card" style={{ padding: 12 }}>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Việc đã xong</div>
              <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
                {completedTasksCount}
              </div>
            </div>
            <div className="os-card" style={{ padding: 12 }}>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Thói quen 7 ngày</div>
              <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
                {last7HabitPct}%
              </div>
            </div>
            <div className="os-card" style={{ padding: 12 }}>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Tiến độ OKR Quý</div>
              <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
                {avgGoalPct}%
              </div>
            </div>
          </div>

          <form
            id="weekly-review-form"
            onSubmit={handleSaveWeeklyReview}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div>
              <label className="os-field-label">1. Thắng lợi đáng tự hào nhất tuần qua</label>
              <textarea
                className="os-textarea"
                rows={2}
                value={weeklyWins}
                onChange={(e) => setWeeklyWins(e.target.value)}
                placeholder="Điều gì đã tạo ra tiến triển rõ rệt nhất?"
              />
            </div>
            <div>
              <label className="os-field-label">2. Điểm nghẽn hoặc thói quen cần điều chỉnh</label>
              <input
                className="os-input"
                value={weeklyBottleneck}
                onChange={(e) => setWeeklyBottleneck(e.target.value)}
                placeholder="Điều gì làm bạn mất năng lượng hoặc chậm tiến độ?"
              />
            </div>
            <div>
              <label className="os-field-label">3. Trọng tâm đòn bẩy số 1 tuần tới</label>
              <input
                className="os-input"
                value={weeklyNextFocus}
                onChange={(e) => setWeeklyNextFocus(e.target.value)}
                placeholder="Nếu tuần tới chỉ dứt điểm xuất sắc 1 mục tiêu, đó là gì?"
              />
            </div>
          </form>

          {(data.weeklyReviews?.length ?? 0) > 0 && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
                CÁC TUẦN ĐÃ TỔNG KẾT ({data.weeklyReviews?.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 160, overflowY: 'auto' }}>
                {data.weeklyReviews?.slice(0, 4).map((rev) => (
                  <div
                    key={rev.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--surface-2)',
                      fontSize: 12.5,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                      <span>{rev.weekKey}</span>
                      <span className="tabular" style={{ color: 'var(--muted)' }}>
                        OKR {rev.avgGoalPct}% · Habit {rev.habitAvgPct}%
                      </span>
                    </div>
                    <div style={{ color: 'var(--text-2)', marginTop: 3 }}>
                      Trọng tâm: {rev.nextWeekFocus}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
