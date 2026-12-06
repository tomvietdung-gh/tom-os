import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  Timer,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useTomShell } from '@tom-os/app-kit';
import { useTomStore } from '@tom-os/db';
import { KpiStrip, PageHeader } from '@tom-os/ui';

interface SprintPreset {
  id: '90m' | '50m' | '25m';
  minutes: 90 | 50 | 25;
  label: string;
  subtitle: string;
  badge: string;
}

interface CompletedSprintEntry {
  id: string;
  completedAt: string;
  minutes: number;
  intention: string;
  presetLabel: string;
}

const SPRINT_PRESETS: SprintPreset[] = [
  {
    id: '90m',
    minutes: 90,
    label: '90 phút · Ultradian',
    subtitle: 'Chu kỳ sinh học đỉnh cao cho kiến trúc sản phẩm & giải bài toán khó',
    badge: 'Đòn bẩy cực đại',
  },
  {
    id: '50m',
    minutes: 50,
    label: '50 phút · Flow Sprint',
    subtitle: 'Thực thi sâu liền mạch cho lập trình, viết lách & phân tích chiến lược',
    badge: 'Nhịp chuẩn',
  },
  {
    id: '25m',
    minutes: 25,
    label: '25 phút · Pomodoro',
    subtitle: 'Phá vỡ sức ỳ tức thì, gom toàn bộ sự chú ý vào 1 đầu việc rõ ràng',
    badge: 'Khởi động nhanh',
  },
];

const RITUAL_ITEMS = [
  { id: 'dnd', label: 'Bật chế độ Không làm phiền (DND) & úp màn hình điện thoại' },
  { id: 'tabs', label: 'Đóng các tab mạng xã hội, tin nhắn vụn vặt ngoài mục tiêu' },
  { id: 'single', label: 'Khóa chặt đúng 1 đầu ra cụ thể trước khi bấm Bắt đầu' },
];

function playCompletionChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 warm triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.6);
    });
  } catch {
    // Ignore audio context restriction
  }
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Rendered ONLY when `isGuestMode === false` so shared guest links (`/s/deep-work-studio`)
 * never read Tom's personal LeverageTasks from `useTomStore()`.
 */
const OwnerLeverageTaskPicker: React.FC<{
  currentIntention: string;
  onPickTaskTitle: (title: string) => void;
}> = ({ currentIntention, onPickTaskTitle }) => {
  const { data } = useTomStore();
  const activeTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => t.status !== 'done')
        .sort((a, b) => Number(b.pinnedToday) - Number(a.pinnedToday))
        .slice(0, 4),
    [data.tasks]
  );

  if (activeTasks.length === 0) return null;

  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
        <Compass size={12} style={{ color: 'var(--primary)' }} />
        <span>Đồng bộ nhanh từ Việc Đòn Bẩy (Tom Compass):</span>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {activeTasks.map((task) => {
          const isSelected = currentIntention === task.title;
          return (
            <button
              key={task.id}
              type="button"
              className={`os-chip ${isSelected ? 'active' : ''}`}
              style={{ height: 28, fontSize: 12, maxWidth: '100%' }}
              onClick={() => onPickTaskTitle(task.title)}
              title={task.title}
            >
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: 260,
                }}
              >
                {task.title}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const DeepWorkStudioMiniApp: React.FC = () => {
  const { isGuestMode, openAiSpotlight } = useTomShell();

  const [selectedPresetId, setSelectedPresetId] = useState<SprintPreset['id']>('90m');
  const selectedPreset = useMemo(
    () => SPRINT_PRESETS.find((p) => p.id === selectedPresetId) ?? SPRINT_PRESETS[0],
    [selectedPresetId]
  );

  const [totalDurationSeconds, setTotalDurationSeconds] = useState<number>(90 * 60);
  const [secondsLeft, setSecondsLeft] = useState<number>(90 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [justCompletedBanner, setJustCompletedBanner] = useState<boolean>(false);

  const [focusIntention, setFocusIntention] = useState<string>(
    'Hoàn thiện trọn vẹn 1 đầu việc tạo đòn bẩy cao nhất hôm nay'
  );
  const [checkedRituals, setCheckedRituals] = useState<string[]>(['dnd', 'tabs']);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [copiedShareLink, setCopiedShareLink] = useState<boolean>(false);

  const [completedSessions, setCompletedSessions] = useState<number>(0);
  const [totalFocusedMinutes, setTotalFocusedMinutes] = useState<number>(0);
  const [sessionLog, setSessionLog] = useState<CompletedSprintEntry[]>([]);

  const recordCompletedSession = useCallback(
    (minutesEarned: number) => {
      const cleanIntention =
        focusIntention.trim() || 'Phiên tập trung sâu không xao nhãng';
      const nowStr = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      });

      setCompletedSessions((prev) => prev + 1);
      setTotalFocusedMinutes((prev) => prev + minutesEarned);
      setSessionLog((prev) => [
        {
          id: `dw-${Date.now()}`,
          completedAt: nowStr,
          minutes: minutesEarned,
          intention: cleanIntention,
          presetLabel: selectedPreset.label,
        },
        ...prev,
      ]);
      if (soundEnabled) {
        playCompletionChime();
      }
    },
    [focusIntention, selectedPreset.label, soundEnabled]
  );

  const endTimeRef = useRef<number | null>(null);
  const secondsLeftRef = useRef<number>(secondsLeft);
  secondsLeftRef.current = secondsLeft;
  const recordCompletedRef = useRef(recordCompletedSession);
  recordCompletedRef.current = recordCompletedSession;

  useEffect(() => {
    if (!isRunning) {
      endTimeRef.current = null;
      return;
    }

    endTimeRef.current = Date.now() + secondsLeftRef.current * 1000;

    const tick = () => {
      if (endTimeRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        endTimeRef.current = null;
        setIsRunning(false);
        setJustCompletedBanner(true);
        const earnedMins = Math.max(1, Math.round(totalDurationSeconds / 60));
        recordCompletedRef.current(earnedMins);
      }
    };

    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [isRunning, totalDurationSeconds]);

  const handleSelectPreset = (preset: SprintPreset) => {
    setIsRunning(false);
    setJustCompletedBanner(false);
    setSelectedPresetId(preset.id);
    const secs = preset.minutes * 60;
    setTotalDurationSeconds(secs);
    setSecondsLeft(secs);
  };

  const handleTogglePlayPause = () => {
    if (secondsLeft === 0) {
      const freshSecs = selectedPreset.minutes * 60;
      setTotalDurationSeconds(freshSecs);
      setSecondsLeft(freshSecs);
      setJustCompletedBanner(false);
      setIsRunning(true);
      return;
    }
    setJustCompletedBanner(false);
    setIsRunning((prev) => !prev);
  };

  const handleReset = () => {
    setIsRunning(false);
    setJustCompletedBanner(false);
    const secs = selectedPreset.minutes * 60;
    setTotalDurationSeconds(secs);
    setSecondsLeft(secs);
  };

  const handleCompleteEarly = () => {
    const elapsedSeconds = Math.max(60, totalDurationSeconds - secondsLeft);
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    setIsRunning(false);
    setJustCompletedBanner(true);
    recordCompletedSession(elapsedMinutes);
    const resetSecs = selectedPreset.minutes * 60;
    setTotalDurationSeconds(resetSecs);
    setSecondsLeft(resetSecs);
  };

  const toggleRitual = (id: string) => {
    setCheckedRituals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopySharedLink = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/s/deep-work-studio`
        : '/s/deep-work-studio';
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2200);
    } catch {
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2200);
    }
  };

  // SVG Ring Geometry
  const ringSize = 248;
  const strokeWidth = 10;
  const radius = (ringSize - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const progressFraction =
    totalDurationSeconds > 0
      ? Math.min(1, Math.max(0, (totalDurationSeconds - secondsLeft) / totalDurationSeconds))
      : 0;
  const strokeDashoffset = circumference * (1 - progressFraction);
  const progressPct = Math.round(progressFraction * 100);

  return (
    <div className="os-container">
      <PageHeader
        breadcrumbs={
          isGuestMode
            ? ['Tom’s OS · Shared Focus Studio', 'Deep Work Flow Timer']
            : ['Tom’s OS', 'App Studio', 'Deep Work Flow Timer']
        }
        title="Deep Work Flow Timer"
        subtitle="Đồng hồ tập trung sâu theo chu kỳ Ultradian (90p / 50p / 25p) giúp bảo vệ sự chú ý và hoàn thành trọn vẹn việc đòn bẩy cao."
        actions={
          <>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSoundEnabled((prev) => !prev)}
              title={soundEnabled ? 'Đang bật chuông báo hoàn thành' : 'Đang tắt âm thanh'}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>{soundEnabled ? 'Chuông êm: Bật' : 'Chuông: Tắt'}</span>
            </button>

            {isGuestMode ? (
              <span className="os-badge info" style={{ height: 32, padding: '0 12px' }}>
                <Timer size={13} /> Phiên Tập trung Độc lập · Không lưu dữ liệu bên ngoài
              </span>
            ) : (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleCopySharedLink()}
                >
                  {copiedShareLink ? <Check size={14} /> : <Share2 size={14} />}
                  <span>
                    {copiedShareLink ? 'Đã chép link /s/deep-work-studio' : 'Mời đồng đội cùng Focus'}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    openAiSpotlight(
                      `Tôi chuẩn bị bước vào phiên Deep Work ${selectedPreset.minutes} phút với mục tiêu: "${focusIntention}". Hãy giúp tôi chia nhỏ thành 3 bước thực thi sắc gọn nhất để hoàn thành xuất sắc ngay trong phiên này.`
                    )
                  }
                >
                  <Sparkles size={14} />
                  <span>Chia nhỏ mục tiêu cùng AI</span>
                </button>
              </>
            )}
          </>
        }
      />

      <KpiStrip
        items={[
          {
            label: 'Nhịp Sprint đang chọn',
            value: `${selectedPreset.minutes} phút`,
            sub: selectedPreset.badge,
            badge: (
              <span className={`os-badge ${isRunning ? 'ok' : 'brand'}`}>
                {isRunning ? 'Đang chạy' : 'Sẵn sàng'}
              </span>
            ),
          },
          {
            label: 'Số phiên đã hoàn thành',
            value: `${completedSessions} phiên`,
            sub: completedSessions > 0 ? 'Giữ vững đà tập trung cao độ' : 'Bắt đầu phiên đầu tiên ngay',
            badge: <Flame size={15} style={{ color: 'var(--primary)' }} />,
          },
          {
            label: 'Tổng phút Deep Work tích lũy',
            value: `${totalFocusedMinutes} phút`,
            sub: `${(totalFocusedMinutes / 60).toFixed(1)} giờ tạo giá trị thực chất`,
          },
          {
            label: 'Nghi thức chống xao nhãng',
            value: `${checkedRituals.length}/${RITUAL_ITEMS.length} sẵn sàng`,
            sub: checkedRituals.length === RITUAL_ITEMS.length ? 'Môi trường tối ưu 100%' : 'Kiểm tra trước khi bấm giờ',
          },
        ]}
      />

      {/* Sprint Mode Selector Cards */}
      <div className="os-grid-3">
        {SPRINT_PRESETS.map((preset) => {
          const active = preset.id === selectedPresetId;
          return (
            <div
              key={preset.id}
              className={`os-card interactive ${active ? 'spotlight' : ''}`}
              onClick={() => handleSelectPreset(preset)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectPreset(preset);
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text)' }}>
                  {preset.label}
                </span>
                <span className={`os-badge ${active ? 'brand' : ''}`}>{preset.badge}</span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.5 }}>
                {preset.subtitle}
              </p>
            </div>
          );
        })}
      </div>

      {/* Main Studio Grid: Left SVG Progress Ring Timer, Right Focus Intention & Session Counter Log */}
      <div className="os-asymmetric">
        {/* Left: SVG Ring & Controls */}
        <section
          className="os-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '28px 24px',
            gap: 20,
          }}
        >
          {justCompletedBanner && (
            <div
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--ok-bg)',
                color: 'var(--ok-fg)',
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <CheckCircle2 size={16} />
              <span>Tuyệt vời! Đã ghi nhận +1 phiên Deep Work hoàn thành xuất sắc.</span>
            </div>
          )}

          {/* SVG Progress Ring */}
          <div style={{ position: 'relative', width: ringSize, height: ringSize }}>
            <svg width={ringSize} height={ringSize} style={{ transform: 'rotate(-90deg)', display: 'block' }}>
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="var(--surface-2)"
                strokeWidth={strokeWidth}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="var(--primary)"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 0.35s ease' }}
              />
            </svg>

            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: 20,
              }}
            >
              <span
                className={`os-badge ${isRunning ? 'ok' : ''}`}
                style={{ marginBottom: 8, fontSize: 11 }}
              >
                {isRunning ? 'ĐANG TRONG TRẠNG THÁI FLOW' : `${selectedPreset.minutes} PHÚT SPRINT`}
              </span>
              <div
                className="tabular"
                style={{
                  fontSize: 46,
                  fontWeight: 700,
                  lineHeight: 1.05,
                  letterSpacing: '-0.03em',
                  color: 'var(--text)',
                }}
              >
                {formatClock(secondsLeft)}
              </div>
              <div className="tabular" style={{ marginTop: 6, fontSize: 12.5, color: 'var(--muted)' }}>
                Đã đi qua {progressPct}% chu kỳ
              </div>
            </div>
          </div>

          {/* Active Intention Preview Pill */}
          <div
            style={{
              maxWidth: 460,
              textAlign: 'center',
              fontSize: 13.5,
              color: 'var(--text-2)',
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface-2)',
            }}
          >
            <strong style={{ color: 'var(--primary-text)' }}>Mục tiêu khóa chặt:</strong>{' '}
            {focusIntention.trim() || 'Chưa nhập mục tiêu cụ thể'}
          </div>

          {/* Primary Timer Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ height: 42, padding: '0 24px', fontSize: 14 }}
              onClick={handleTogglePlayPause}
            >
              {isRunning ? <Pause size={16} /> : <Play size={16} />}
              <span>{isRunning ? 'Tạm dừng' : secondsLeft < totalDurationSeconds ? 'Tiếp tục Flow' : 'Bắt đầu Tập trung'}</span>
            </button>

            <button
              type="button"
              className="btn"
              style={{ height: 42 }}
              onClick={handleReset}
            >
              <RotateCcw size={15} />
              <span>Đặt lại</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              style={{ height: 42 }}
              onClick={() => {
                setTotalDurationSeconds((prev) => prev + 300);
                setSecondsLeft((prev) => prev + 300);
              }}
              title="Cộng thêm 5 phút khi đang vào đà sáng tạo"
            >
              +5 phút
            </button>

            {(isRunning || secondsLeft < totalDurationSeconds) && (
              <button
                type="button"
                className="btn btn-soft"
                style={{ height: 42 }}
                onClick={handleCompleteEarly}
              >
                <Check size={15} />
                <span>Hoàn thành phiên</span>
              </button>
            )}
          </div>
        </section>

        {/* Right: Current Focus Intention + Rituals + Completed Session Log */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Current Focus Intention Card */}
          <div className="os-card">
            <div className="os-card-head" style={{ marginBottom: 10 }}>
              <h2 className="os-card-title" style={{ fontSize: 15.5 }}>
                <Target size={16} style={{ color: 'var(--primary)' }} />
                <span>Chủ đích Tập trung Hiện tại (Focus Intention)</span>
              </h2>
            </div>

            <label className="os-field-label" htmlFor="dw-focus-intention">
              Kết quả duy nhất bạn cam kết hoàn thành xong trong phiên này:
            </label>
            <input
              id="dw-focus-intention"
              type="text"
              className="os-input"
              placeholder="VD: Thiết kế xong luồng Onboarding tạo Aha Moment..."
              value={focusIntention}
              onChange={(e) => setFocusIntention(e.target.value)}
            />

            {!isGuestMode && (
              <OwnerLeverageTaskPicker
                currentIntention={focusIntention}
                onPickTaskTitle={setFocusIntention}
              />
            )}

            {/* Pre-Flight Checklist */}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>
                Checklist bảo vệ sự tập trung tuyệt đối:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {RITUAL_ITEMS.map((item) => {
                  const checked = checkedRituals.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 13,
                        color: checked ? 'var(--text)' : 'var(--muted)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRitual(item.id)}
                        style={{ accentColor: 'var(--primary)', width: 15, height: 15 }}
                      />
                      <span>{item.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Completed Sessions Counter & Log */}
          <div className="os-card">
            <div className="os-card-head" style={{ marginBottom: 10 }}>
              <h3 className="os-card-title" style={{ fontSize: 15.5 }}>
                <Zap size={16} style={{ color: 'var(--primary)' }} />
                <span>Nhật ký Phiên đã hoàn thành ({completedSessions})</span>
              </h3>
              <span className="os-badge ok tabular">{totalFocusedMinutes} phút</span>
            </div>

            {sessionLog.length === 0 ? (
              <div
                style={{
                  padding: '16px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface-2)',
                  fontSize: 13,
                  color: 'var(--muted)',
                  textAlign: 'center',
                }}
              >
                Chưa có phiên nào được ghi nhận hôm nay. Bấm <strong>Bắt đầu Tập trung</strong> để mở khóa phiên đầu tiên!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sessionLog.map((entry, idx) => (
                  <div
                    key={entry.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      background: 'var(--page)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                        #{sessionLog.length - idx} · {entry.intention}
                      </div>
                      <div className="tabular" style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                        <Clock size={11} style={{ verticalAlign: '-1px' }} /> Hoàn tất lúc {entry.completedAt} · {entry.presetLabel}
                      </div>
                    </div>
                    <span className="os-badge ok tabular">+{entry.minutes}p</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
