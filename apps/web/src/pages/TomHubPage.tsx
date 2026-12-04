import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  Layers,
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
  SuiteAppGlyph,
  useTomUI,
} from '@tom-os/ui';

function greetingByHour(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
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
    recordAppLaunch,
  } = useTomStore();
  const { openAiSpotlight, openCommandPalette } = useTomShell();
  const { pushToast } = useTomUI();
  const navigate = useNavigate();

  const today = todayIso(0);
  const todayCheckin = data.checkins.find((c) => c.date === today);
  const [ritualOpen, setRitualOpen] = useState(false);
  const [energyInput, setEnergyInput] = useState<1 | 2 | 3 | 4 | 5>(todayCheckin?.energyLevel ?? 5);
  const [intentionInput, setIntentionInput] = useState(todayCheckin?.morningIntention ?? '');
  const [gratitudeInput, setGratitudeInput] = useState(todayCheckin?.gratitudeNote ?? '');
  const [winInput, setWinInput] = useState((todayCheckin?.eveningWins ?? []).join('\n'));
  const [quickTaskTitle, setQuickTaskTitle] = useState('');

  // Average OKR completion across active quarterly goals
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
    .slice(0, 4);

  const handleSignalAction = (sig: TodaySignalItem) => {
    if (!sig.quickAction) {
      navigate(sig.sourceRoute);
      return;
    }
    switch (sig.quickAction.kind) {
      case 'morning_checkin':
        setRitualOpen(true);
        return;
      case 'complete_task':
        toggleTaskDone(sig.quickAction.taskId);
        pushToast({ title: 'Tuyệt vời! Đã hoàn thành đầu việc đòn bẩy', description: sig.title });
        return;
      case 'toggle_habit_today':
        toggleHabitDate(sig.quickAction.habitId, today);
        pushToast({ title: 'Đã ghi nhận thói quen hôm nay', description: sig.title });
        return;
      case 'touch_contact_today':
        touchContactToday(sig.quickAction.contactId);
        pushToast({ title: 'Đã cập nhật nhịp kết nối trong Tom Circle', description: sig.title });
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
      morningIntention: intentionInput.trim() || 'Tập trung hoàn thành việc đòn bẩy số 1',
      gratitudeNote: gratitudeInput.trim(),
      eveningWins: wins,
      completedMorning: true,
      completedEvening: wins.length > 0 || Boolean(gratitudeInput.trim()),
    });
    setRitualOpen(false);
    pushToast({
      title: 'Đã lưu Nghi thức Ngày mới & Phản tư',
      description: `Mức năng lượng ${energyInput}/5⚡ · Sẵn sàng bứt phá!`,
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
    pushToast({ title: 'Đã ghim vào Việc Đòn Bẩy hôm nay', description: clean });
  };

  return (
    <div className="os-container">
      {/* 1. Quiet Hub Unframed Greeting + Central Command Bar */}
      <section
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          paddingTop: 4,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--primary-text)', marginBottom: 4 }}>
              {new Date().toLocaleDateString('vi-VN', {
                weekday: 'long',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })}{' '}
              · Năng lượng {todayCheckin?.energyLevel ?? 5}/5 ⚡
            </div>
            <h1
              style={{
                margin: 0,
                fontSize: 28,
                lineHeight: 1.25,
                fontWeight: 600,
                letterSpacing: '-0.022em',
              }}
            >
              {greetingByHour()} {data.profile.displayName}, có{' '}
              <span className="tabular" style={{ color: 'var(--primary-text)' }}>
                {signals.length}
              </span>{' '}
              tín hiệu ưu tiên hôm nay.
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--muted)', maxWidth: '72ch' }}>
              {todayCheckin?.morningIntention
                ? `Kim chỉ nam hôm nay: "${todayCheckin.morningIntention}"`
                : data.profile.northStar}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-soft" onClick={() => setRitualOpen(true)}>
              <Sun size={15} />{' '}
              {todayCheckin?.completedMorning ? 'Cập nhật Check-in Ngày' : 'Khởi động Ngày mới (30s)'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openAiSpotlight('Hôm nay tôi nên ưu tiên 3 việc gì nhất?')}
            >
              <Sparkles size={15} /> Hỏi Quân sư AI
            </button>
          </div>
        </div>

        {/* Central Quick Search & Natural Language Bar */}
        <div
          className="os-card"
          style={{
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            cursor: 'pointer',
          }}
          onClick={() => openCommandPalette()}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--muted)', fontSize: 13.5 }}>
            <Sparkles size={16} style={{ color: 'var(--primary)' }} />
            <span>
              Gõ nhanh lệnh tắt, mở ứng dụng, hoặc nhắn Quân sư AI ghi chi tiêu &amp; lịch trình...
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span className="os-kbd">⌘K</span>
            <span className="os-kbd">⌘J</span>
          </div>
        </div>
      </section>

      {/* 2. 4-Cell Life Pulse Hairline KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Tiến độ OKR Quý hiện tại',
            value: `${avgGoalPct}%`,
            badge: <span className="os-badge ok">Đúng hướng</span>,
            sub: `${activeGoals.length} mục tiêu chiến lược đang chạy`,
          },
          {
            label: 'Tài sản ròng · Tự do Tài chính',
            value: <PrivacyValue amountVnd={wealthMetrics.netWorthVnd} compact />,
            badge: <span className="os-badge brand">{wealthMetrics.freedomProgressPct}% mốc</span>,
            sub: `Tỷ lệ tích sản: ${wealthMetrics.savingsRatePct}% · An tâm ${wealthMetrics.runwayMonths} tháng`,
          },
          {
            label: 'Dòng tiền ròng từ Ventures',
            value: <PrivacyValue amountVnd={wealthMetrics.venturesMonthlyNetVnd} compact />,
            badge: <span className="os-badge info">{data.ventures.length} dự án</span>,
            sub: 'Thu nhập định kỳ từ sản phẩm số & AI',
          },
          {
            label: 'Năng lượng & Nhịp Bền bỉ',
            value: `${todayCheckin?.energyLevel ?? 5}.0 / 5 ⚡`,
            badge: <span className="os-badge ok">Sẵn sàng</span>,
            sub: `${todayBlocks.length} khung lịch hôm nay · Ngủ ${todayCheckin?.sleepHours ?? 7.5}h`,
          },
        ]}
      />

      {/* 3. Asymmetric 2-Column Command Feed */}
      <div className="os-asymmetric">
        {/* LEFT COLUMN: Deterministic Priority Queue + High-Leverage Execution */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="os-card spotlight">
            <div className="os-card-head">
              <h2 className="os-card-title">
                <Zap size={17} style={{ color: 'var(--primary)' }} /> Hàng đợi Tín hiệu Ưu tiên (1 Nguồn duy nhất)
              </h2>
              <span className="os-badge brand tabular">{signals.length} tín hiệu</span>
            </div>

            {signals.length === 0 ? (
              <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>
                Tuyệt vời! Bạn đã xử lý trọn vẹn mọi tín hiệu ưu tiên trong ngày hôm nay.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {signals.slice(0, 6).map((sig) => (
                  <div
                    key={sig.id}
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderLeft:
                        sig.priorityGroup === 1 ? '3px solid var(--primary)' : '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '12px 14px',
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 3 }}>
                        <span className="os-badge">{sig.sourceApp}</span>
                        <span className={`os-badge ${sig.urgencyTone}`}>{sig.urgencyLabel}</span>
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{sig.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                        {sig.subtitle}
                      </div>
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
            )}
          </section>

          {/* High-Leverage Focus Tasks */}
          <section className="os-card">
            <div className="os-card-head">
              <h2 className="os-card-title">
                <Compass size={17} style={{ color: 'var(--primary)' }} /> Top Việc Đòn Bẩy Cao Hôm Nay
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate('/compass/tasks')}
              >
                Mở bảng thực thi <ArrowRight size={13} />
              </button>
            </div>

            <form
              onSubmit={handleQuickAddTask}
              style={{ display: 'flex', gap: 8, marginBottom: 12 }}
            >
              <input
                className="os-input"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="+ Ghim thêm 1 việc tạo đòn bẩy cao trong hôm nay..."
              />
              <button type="submit" className="btn btn-primary" disabled={!quickTaskTitle.trim()}>
                <Plus size={15} /> Thêm
              </button>
            </form>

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
                        pushToast({ title: 'Đã hoàn thành!', description: task.title });
                      }}
                    >
                      <CheckCircle2 size={18} />
                    </button>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{task.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        Ước tính {task.estimatedMinutes} phút · Hạn {task.dueDate}
                      </div>
                    </div>
                  </div>
                  <span className="os-badge brand">High-Leverage</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Today Schedule + App Platform Quick Dock */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="os-card">
            <div className="os-card-head">
              <h2 className="os-card-title">
                <Calendar size={17} style={{ color: 'var(--primary)' }} /> Nhịp Time-blocking Hôm Nay
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate('/compass/calendar')}
              >
                Xem lịch <ArrowRight size={13} />
              </button>
            </div>

            {todayBlocks.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                Hôm nay lịch trống hoàn toàn — cơ hội tuyệt vời cho Deep Work!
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

          {/* Personal App Platform Quick Launcher */}
          <section className="os-card">
            <div className="os-card-head">
              <h2 className="os-card-title">
                <Layers size={17} style={{ color: 'var(--primary)' }} /> Kệ Phóng Nhanh Ứng Dụng Của Tom
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate('/apps')}
              >
                App Studio <ArrowRight size={13} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.customApps.slice(0, 4).map((app) => (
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
                          ? 'Native trên Tom’s OS'
                          : app.integrationLevel === 'bridge'
                            ? 'Embedded Bridge SDK'
                            : 'Quick Link'}
                        {app.visibility !== 'private' ? ` · Chia sẻ (${app.visibility})` : ''}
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

              <button
                type="button"
                className="btn btn-soft"
                style={{ width: '100%', marginTop: 4 }}
                onClick={() => navigate('/apps?create=1')}
              >
                <Plus size={15} /> Đẩy ứng dụng mới của bạn lên Tom’s OS
              </button>
            </div>
          </section>

          {/* Core Spaces Overview */}
          <section className="os-card">
            <div className="os-card-head" style={{ marginBottom: 10 }}>
              <h2 className="os-card-title" style={{ fontSize: 14.5 }}>
                4 Trụ cột Đời sống Toàn diện
              </h2>
            </div>
            <div className="os-grid-2" style={{ gap: 8 }}>
              {(
                [
                  { id: 'compass', label: 'Tom Compass', sub: 'OKRs & Lịch', to: '/compass' },
                  { id: 'wealth', label: 'Tom Wealth', sub: 'Tài sản & ROI', to: '/wealth' },
                  { id: 'life', label: 'Tom Vitality', sub: 'Năng lượng & CRM', to: '/life' },
                  { id: 'brain', label: 'Tom Brain', sub: 'Tri thức & AI', to: '/brain' },
                ] as const
              ).map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  className="os-card interactive"
                  style={{
                    padding: '10px 12px',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                  }}
                  onClick={() => navigate(sp.to)}
                >
                  <SuiteAppGlyph suite={sp.id} size={22} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{sp.label}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>{sp.sub}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Daily Ignition & Evening Reflection Modal */}
      <Modal
        open={ritualOpen}
        onClose={() => setRitualOpen(false)}
        title="Nghi thức Khởi động Sáng & Phản tư Cuối ngày"
        subtitle="Giữ sự minh mẫn buổi sáng và ghi nhận thành quả, lòng biết ơn mỗi tối"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRitualOpen(false)}>
              Đóng
            </button>
            <button type="submit" form="hub-ritual-form" className="btn btn-primary">
              Lưu Check-in Hôm nay
            </button>
          </>
        }
      >
        <form
          id="hub-ritual-form"
          onSubmit={handleSaveRitual}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label className="os-field-label">Mức năng lượng thể chất &amp; tinh thần hôm nay (1–5 ⚡)</label>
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
            <label className="os-field-label">Trọng tâm / Ý định số 1 của ngày hôm nay</label>
            <input
              className="os-input"
              value={intentionInput}
              onChange={(e) => setIntentionInput(e.target.value)}
              placeholder="Nếu hôm nay chỉ hoàn thành xuất sắc 1 việc, đó sẽ là gì?"
            />
          </div>

          <div>
            <label className="os-field-label">Chiến thắng nhỏ cuối ngày (Mỗi dòng 1 điều)</label>
            <textarea
              className="os-textarea"
              rows={3}
              value={winInput}
              onChange={(e) => setWinInput(e.target.value)}
              placeholder="Ghi lại 1–3 điều bạn đã làm tốt hôm nay..."
            />
          </div>

          <div>
            <label className="os-field-label">Điều khiến bạn thấy biết ơn &amp; hạnh phúc</label>
            <input
              className="os-input"
              value={gratitudeInput}
              onChange={(e) => setGratitudeInput(e.target.value)}
              placeholder="Một khoảnh khắc đẹp, một người đồng hành..."
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
