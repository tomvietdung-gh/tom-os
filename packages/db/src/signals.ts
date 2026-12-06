import { todayIso } from './seed';
import type { TodaySignalItem, TomOSDataSnapshot } from './types';

function daysBetween(isoA: string, isoB: string): number {
  const a = Date.parse(isoA);
  const b = Date.parse(isoB);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Universal Deterministic Life Signal Ranking Engine.
 * Shared 1:1 across Tom Hub (/home), Tom AI Copilot (Cmd+J), and Morning Briefing.
 */
export function evaluateTodaySignals(data: TomOSDataSnapshot): TodaySignalItem[] {
  const today = todayIso(0);
  const signals: TodaySignalItem[] = [];

  // 1. Morning Ignition Check-in Signal (only after onboarding is completed)
  const todayCheckin = data.checkins.find((c) => c.date === today);
  if (data.profile.onboardingCompleted && (!todayCheckin || !todayCheckin.completedMorning)) {
    signals.push({
      id: 'sig-morning-checkin',
      priorityGroup: 1,
      severity: 92,
      deadlineSort: 1,
      sourceApp: 'Tom Hub',
      sourceRoute: '/home',
      title: 'Khởi động ngày mới: Chốt mức năng lượng & ý định chiến lược',
      subtitle: 'Chỉ mất 30 giây để định tâm trước khi bước vào 90 phút Deep Work.',
      urgencyLabel: 'Sáng nay',
      urgencyTone: 'warn',
      ctaLabel: 'Check-in ngay',
      quickAction: { kind: 'morning_checkin' },
    });
  }

  // 2. High-Leverage & Pinned Today Tasks (Tom Compass)
  for (const task of data.tasks) {
    if (task.status === 'done') continue;
    const diff = daysBetween(today, task.dueDate);
    if (task.pinnedToday || task.leverageTier === 'high_leverage' || diff <= 1) {
      const isOverdue = diff < 0;
      signals.push({
        id: `sig-task-${task.id}`,
        priorityGroup: isOverdue || task.leverageTier === 'high_leverage' ? 1 : 2,
        severity: isOverdue ? 95 : task.leverageTier === 'high_leverage' ? 88 : 70,
        deadlineSort: Math.max(0, diff + 2),
        sourceApp: 'Tom Compass',
        sourceRoute: '/compass/tasks',
        title: task.title,
        subtitle: `${task.leverageTier === 'high_leverage' ? 'Việc Đòn Bẩy Cao' : 'Đầu việc'} · Ước tính ${task.estimatedMinutes} phút`,
        urgencyLabel: isOverdue ? `Trễ ${Math.abs(diff)} ngày` : diff === 0 ? 'Hôm nay' : 'Sắp tới',
        urgencyTone: isOverdue ? 'urgent' : task.leverageTier === 'high_leverage' ? 'info' : 'warn',
        ctaLabel: 'Hoàn thành',
        quickAction: { kind: 'complete_task', taskId: task.id },
      });
    }
  }

  // 3. Goals needing attention (watch / at_risk)
  for (const goal of data.goals) {
    if (goal.status === 'at_risk' || goal.status === 'watch') {
      signals.push({
        id: `sig-goal-${goal.id}`,
        priorityGroup: goal.status === 'at_risk' ? 1 : 2,
        severity: goal.status === 'at_risk' ? 85 : 66,
        deadlineSort: 5,
        sourceApp: 'Tom Compass',
        sourceRoute: '/compass',
        title: `Mục tiêu cần giữ nhịp: ${goal.title}`,
        subtitle: `${goal.period} · Rà soát lại Key Results để không lệch quỹ đạo`,
        urgencyLabel: goal.status === 'at_risk' ? 'Cần gỡ vướng' : 'Cần theo dõi',
        urgencyTone: goal.status === 'at_risk' ? 'urgent' : 'warn',
        ctaLabel: 'Mở La bàn',
      });
    }
  }

  // 4. Inner Circle & Mentor Relationship Cadence (Tom Circle)
  for (const c of data.contacts) {
    const gap = daysBetween(c.lastConnectedDate, today);
    if (gap >= c.cadenceDays) {
      signals.push({
        id: `sig-contact-${c.id}`,
        priorityGroup: c.ring === 'inner_family' ? 1 : 2,
        severity: c.ring === 'inner_family' ? 84 : 64,
        deadlineSort: 6,
        sourceApp: 'Tom Circle',
        sourceRoute: '/life/circle',
        title: `Kết nối lại với ${c.name}`,
        subtitle: c.openPromise
          ? `Lời hứa đang mở: "${c.openPromise}" · Đã ${gap} ngày chưa hỏi thăm`
          : `${c.roleTitle} · Đã ${gap} ngày kể từ lần trò chuyện gần nhất`,
        urgencyLabel: `${gap} ngày`,
        urgencyTone: c.ring === 'inner_family' ? 'warn' : 'info',
        ctaLabel: 'Đã hỏi thăm',
        quickAction: { kind: 'touch_contact_today', contactId: c.id },
      });
    }
  }

  // 5. Core Daily Habit Ritual not yet checked today
  const uncompletedCoreHabit = data.habits.find((h) => !h.completedDates.includes(today));
  if (uncompletedCoreHabit) {
    signals.push({
      id: `sig-habit-${uncompletedCoreHabit.id}`,
      priorityGroup: 3,
      severity: 55,
      deadlineSort: 10,
      sourceApp: 'Tom Vitality',
      sourceRoute: '/life',
      title: `Nhịp thói quen hôm nay: ${uncompletedCoreHabit.title}`,
      subtitle: `Mục tiêu duy trì ${uncompletedCoreHabit.targetPerWeek} ${uncompletedCoreHabit.unitLabel}`,
      urgencyLabel: 'Nhịp sinh học',
      urgencyTone: 'ok',
      ctaLabel: 'Đánh dấu xong',
      quickAction: { kind: 'toggle_habit_today', habitId: uncompletedCoreHabit.id },
    });
  }

  // 6. Cross-App Signal: MTT Poker Academy Spaced Repetition Due Reviews
  if (typeof window !== 'undefined') {
    try {
      const rawPoker = window.localStorage.getItem('mtt-poker-academy-v1');
      if (rawPoker) {
        const parsed = JSON.parse(rawPoker) as {
          lessons?: Record<string, { done?: boolean; due?: number }>;
        };
        const now = Date.now();
        let duePokerCount = 0;
        for (const p of Object.values(parsed.lessons ?? {})) {
          if (p?.done && typeof p.due === 'number' && p.due <= now) {
            duePokerCount += 1;
          }
        }
        if (duePokerCount > 0) {
          signals.push({
            id: 'sig-poker-due-review',
            priorityGroup: 2,
            severity: 68,
            deadlineSort: 7,
            sourceApp: 'MTT Poker',
            sourceRoute: '/apps/run/mtt-poker-academy/review',
            title: `Ôn tập cách quãng: ${duePokerCount} bài MTT Poker đến hạn`,
            subtitle: 'Ôn nhanh 5 phút để giữ vững tư duy preflop, ICM & postflop.',
            urgencyLabel: `${duePokerCount} bài`,
            urgencyTone: 'info',
            ctaLabel: 'Ôn ngay',
          });
        }
      }
    } catch {
      // Ignore storage read issues
    }
  }

  // 7. Weekly Review Signal (Sundays or >7 days since last review when user has real data)
  const coreItemCount =
    data.goals.length + data.tasks.length + data.accounts.length + data.habits.length + data.notes.length;
  if (data.profile.onboardingCompleted && coreItemCount >= 2) {
    const latestReview = data.weeklyReviews?.[0];
    const daysSinceReview = latestReview ? daysBetween(latestReview.createdAt, today) : 99;
    const isSunday = new Date().getDay() === 0;
    if ((isSunday && daysSinceReview >= 1) || daysSinceReview >= 7) {
      signals.push({
        id: 'sig-weekly-review',
        priorityGroup: 2,
        severity: isSunday ? 76 : 60,
        deadlineSort: 8,
        sourceApp: 'Tom Hub',
        sourceRoute: '/home',
        title: 'Tổng kết Tuần (Weekly Review · 5 phút)',
        subtitle: latestReview
          ? `Lần gần nhất: ${latestReview.createdAt}. Nhìn lại thắng lợi, điểm nghẽn và chốt trọng tâm tuần mới.`
          : 'Tự tổng hợp tiến độ OKR, Việc Đòn Bẩy & Thói quen 7 ngày qua để giữ đà tăng trưởng.',
        urgencyLabel: isSunday ? 'Chủ nhật' : 'Định kỳ tuần',
        urgencyTone: 'warn',
        ctaLabel: 'Mở Weekly Review',
        quickAction: { kind: 'weekly_review' },
      });
    }
  }

  // 8. Smart Backup Reminder (if user has meaningful data and hasn't backed up in >7 days)
  if (coreItemCount >= 5) {
    const daysSinceBackup = data.lastBackupAt ? daysBetween(data.lastBackupAt.slice(0, 10), today) : 99;
    if (daysSinceBackup >= 7) {
      signals.push({
        id: 'sig-vault-backup',
        priorityGroup: 3,
        severity: 45,
        deadlineSort: 14,
        sourceApp: 'Life Vault',
        sourceRoute: '/settings',
        title: data.lastBackupAt
          ? `Đã ${daysSinceBackup} ngày chưa xuất bản sao lưu Life Vault`
          : 'Khuyến nghị xuất 1 bản sao lưu JSON Life Vault đầu tiên',
        subtitle: 'Tải file .json (bao gồm cả tiến độ MTT Poker) cất vào máy hoặc Google Drive trong 1 giây.',
        urgencyLabel: 'An toàn dữ liệu',
        urgencyTone: 'info',
        ctaLabel: 'Sao lưu ngay',
      });
    }
  }

  return signals.sort((a, b) => {
    if (a.priorityGroup !== b.priorityGroup) return a.priorityGroup - b.priorityGroup;
    if (a.severity !== b.severity) return b.severity - a.severity;
    if (a.deadlineSort !== b.deadlineSort) return a.deadlineSort - b.deadlineSort;
    return a.id.localeCompare(b.id);
  });
}
