import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Maximize2, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { useTomStore } from '@tom-os/db';
import type { FocusSessionRequest } from '@tom-os/app-kit';
import { useTomUI } from '@tom-os/ui';

function playSoftBell() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Ignore autoplay blocks
  }
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FloatingFocusTimer: React.FC<{
  session: FocusSessionRequest | null;
  onClose: () => void;
}> = ({ session, onClose }) => {
  const navigate = useNavigate();
  const { toggleTaskDone } = useTomStore();
  const { pushToast } = useTomUI();

  const [durationMins, setDurationMins] = useState<number>(session?.minutes ?? 50);
  const [secondsLeft, setSecondsLeft] = useState<number>((session?.minutes ?? 50) * 60);
  const [running, setRunning] = useState<boolean>(true);
  const [finished, setFinished] = useState<boolean>(false);

  const endTimeRef = useRef<number | null>(null);
  const secondsRef = useRef<number>(secondsLeft);
  secondsRef.current = secondsLeft;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  // Reset whenever a new session is launched
  useEffect(() => {
    if (!session) return;
    const mins = Math.max(5, Math.min(120, session.minutes ?? 50));
    setDurationMins(mins);
    setSecondsLeft(mins * 60);
    setFinished(false);
    setRunning(true);
  }, [session]);

  useEffect(() => {
    if (!session || !running) {
      endTimeRef.current = null;
      return;
    }
    endTimeRef.current = Date.now() + secondsRef.current * 1000;
    const id = window.setInterval(() => {
      if (endTimeRef.current === null) return;
      const rem = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0) {
        endTimeRef.current = null;
        setRunning(false);
        setFinished(true);
        playSoftBell();
        const cur = sessionRef.current;
        if (cur) {
          pushToast({
            title: 'Hoàn tất phiên tập trung sâu!',
            description: cur.title,
            actionLabel: cur.taskId ? 'Đánh dấu xong' : undefined,
            onAction: cur.taskId ? () => toggleTaskDone(cur.taskId!) : undefined,
          });
        }
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [session, running, pushToast, toggleTaskDone]);

  if (!session) return null;

  const totalSecs = Math.max(1, durationMins * 60);
  const progressPct = Math.min(100, Math.round(((totalSecs - secondsLeft) / totalSecs) * 100));

  const switchPreset = (mins: number) => {
    setDurationMins(mins);
    setSecondsLeft(mins * 60);
    setFinished(false);
    setRunning(true);
  };

  return (
    <aside className="os-mini-timer" aria-label="Đồng hồ tập trung nhanh">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <Timer size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={session.title}
          >
            {session.title}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 24, height: 24 }}
            title="Mở Deep Work Studio toàn màn hình"
            onClick={() => navigate('/apps/run/deep-work-studio')}
          >
            <Maximize2 size={12.5} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 24, height: 24 }}
            title="Đóng đồng hồ"
            onClick={onClose}
          >
            <X size={13.5} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div
          className="tabular"
          style={{
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            color: finished ? 'var(--ok-fg)' : 'var(--text)',
          }}
        >
          {formatClock(secondsLeft)}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {[25, 50, 90].map((m) => (
            <button
              key={m}
              type="button"
              className={`os-chip ${durationMins === m ? 'active' : ''}`}
              style={{ height: 24, padding: '0 7px', fontSize: 11 }}
              onClick={() => switchPreset(m)}
            >
              {m}p
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          height: 5,
          borderRadius: 99,
          background: 'var(--surface-2)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: finished ? 'var(--ok-fg)' : 'var(--primary)',
            transition: 'width 0.35s ease',
          }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              if (secondsLeft === 0) {
                setSecondsLeft(durationMins * 60);
                setFinished(false);
                setRunning(true);
              } else {
                setRunning((v) => !v);
              }
            }}
          >
            {running ? <Pause size={12.5} /> : <Play size={12.5} />}
            {running ? 'Tạm dừng' : finished ? 'Chạy lại' : 'Tiếp tục'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            title="Đặt lại đồng hồ"
            onClick={() => {
              setRunning(false);
              setFinished(false);
              setSecondsLeft(durationMins * 60);
            }}
          >
            <RotateCcw size={12.5} />
          </button>
        </div>

        {session.taskId && (
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => {
              toggleTaskDone(session.taskId!);
              pushToast({ title: 'Đã hoàn thành đầu việc!', description: session.title });
              onClose();
            }}
          >
            <Check size={12.5} /> Xong việc
          </button>
        )}
      </div>
    </aside>
  );
};
