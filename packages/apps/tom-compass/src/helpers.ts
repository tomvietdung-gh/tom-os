import type {
  CalendarBlock,
  DecisionRecord,
  GoalObjective,
  LeverageTask,
  LeverageTier,
  LifePillar,
  TaskStatus,
} from '@tom-os/db';

export type CompassTabId = 'goals' | 'tasks' | 'calendar' | 'decisions';

export const GOAL_PERIODS: GoalObjective['period'][] = [
  'Q4/2026',
  'Q1/2027',
  'Tầm nhìn 3 năm',
];

export const PILLAR_META: Record<
  LifePillar,
  { label: string; catIndex: number; shortLabel: string }
> = {
  platform: {
    label: 'Nền tảng & Hệ thống',
    shortLabel: 'Platform',
    catIndex: 0,
  },
  career: {
    label: 'Sự nghiệp & Sản phẩm',
    shortLabel: 'Sự nghiệp',
    catIndex: 1,
  },
  wealth: {
    label: 'Tài sản & Tự do tài chính',
    shortLabel: 'Tài sản',
    catIndex: 2,
  },
  vitality: {
    label: 'Sinh lực & Gia đình',
    shortLabel: 'Sinh lực',
    catIndex: 6,
  },
};

export const GOAL_STATUS_META: Record<
  GoalObjective['status'],
  { label: string; badgeClass: string }
> = {
  on_track: { label: 'Đúng tiến độ', badgeClass: 'ok' },
  watch: { label: 'Cần chú ý', badgeClass: 'warn' },
  at_risk: { label: 'Rủi ro trễ', badgeClass: 'urgent' },
  achieved: { label: 'Đã đạt đích', badgeClass: 'brand' },
};

export const LEVERAGE_TIER_META: Record<
  LeverageTier,
  { label: string; desc: string; badgeClass: string; rank: number }
> = {
  high_leverage: {
    label: 'Đòn bẩy cao',
    desc: 'Tạo giá trị tích lũy 10x dài hạn',
    badgeClass: 'brand',
    rank: 0,
  },
  momentum: {
    label: 'Giữ đà tiến',
    desc: 'Thúc đẩy tiến độ dự án & cuộc sống',
    badgeClass: 'info',
    rank: 1,
  },
  maintenance: {
    label: 'Vận hành nền',
    desc: 'Việc duy trì cần xử lý gọn',
    badgeClass: '',
    rank: 2,
  },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; badgeClass: string }
> = {
  todo: { label: 'Chờ làm', badgeClass: '' },
  in_progress: { label: 'Đang triển khai', badgeClass: 'info' },
  done: { label: 'Hoàn thành', badgeClass: 'ok' },
};

export const TASK_DOMAIN_META: Record<
  LeverageTask['domain'],
  { label: string; catIndex: number }
> = {
  compass: { label: 'Chiến lược', catIndex: 0 },
  wealth: { label: 'Tài sản', catIndex: 2 },
  ventures: { label: 'Dự án AI', catIndex: 3 },
  life: { label: 'Đời sống', catIndex: 6 },
  brain: { label: 'Tri thức', catIndex: 1 },
};

export const CALENDAR_CATEGORY_META: Record<
  CalendarBlock['category'],
  { label: string; catIndex: number; accentVar: string }
> = {
  deep_work: {
    label: 'Deep Work · Tập trung sâu',
    catIndex: 0,
    accentVar: 'var(--seg-1)',
  },
  meeting: {
    label: 'Họp & Đồng bộ',
    catIndex: 1,
    accentVar: 'var(--seg-2)',
  },
  wealth: {
    label: 'Tài chính & Đầu tư',
    catIndex: 2,
    accentVar: 'var(--seg-3)',
  },
  health: {
    label: 'Thể lực & Năng lượng',
    catIndex: 4,
    accentVar: 'var(--seg-5)',
  },
  family: {
    label: 'Gia đình & Tổ ấm',
    catIndex: 6,
    accentVar: 'var(--seg-4)',
  },
};

export const DECISION_DOMAINS: DecisionRecord['domain'][] = [
  'Sản phẩm & Sự nghiệp',
  'Đầu tư & Tài sản',
  'Cuộc sống & Quan hệ',
];

export const DECISION_STATUS_META: Record<
  DecisionRecord['status'],
  { label: string; badgeClass: string }
> = {
  active: { label: 'Đang theo dõi', badgeClass: 'info' },
  validated: { label: 'Đã kiểm chứng đúng', badgeClass: 'ok' },
  lesson_learned: { label: 'Bài học đúc kết', badgeClass: 'warn' },
};

export function calcKrPct(current: number, target: number): number {
  if (target <= 0) return current > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

export function calcGoalCompletionPct(goal: GoalObjective): number {
  if (goal.status === 'achieved') return 100;
  if (goal.keyResults.length === 0) return 0;
  const sum = goal.keyResults.reduce(
    (acc, kr) => acc + calcKrPct(kr.current, kr.target),
    0
  );
  return Math.round(sum / goal.keyResults.length);
}

export function parseIsoLocal(isoDate: string): Date {
  const parts = isoDate.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const d = parseIsoLocal(isoDate);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const WEEKDAY_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export function formatDateVi(isoDate: string, includeWeekday = false): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const formatted = `${parts[2]}/${parts[1]}/${parts[0]}`;
  if (!includeWeekday) return formatted;
  const d = parseIsoLocal(isoDate);
  return `${WEEKDAY_VI[d.getDay()]}, ${formatted}`;
}

export function calcDurationMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map((n) => Number(n));
  const [eh, em] = endTime.split(':').map((n) => Number(n));
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return Math.max(0, diff);
}

export function formatMinutesVi(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0 phút';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} phút`;
  if (mins === 0) return `${hours} giờ`;
  return `${hours}h ${mins}p`;
}

export function catPillStyle(catIndex: number): { background: string; color: string } {
  const idx = Math.abs(catIndex) % 8;
  return {
    background: `var(--cat-${idx}-bg)`,
    color: `var(--cat-${idx}-fg)`,
  };
}
