import type React from 'react';
import { todayIso } from '@tom-os/db';
import type {
  BucketItem,
  CircleContact,
  DailyCheckin,
  HabitRitual,
  MemoryMoment,
  RelationshipRing,
} from '@tom-os/db';

export type LifeTabId = 'vitality' | 'circle' | 'memories' | 'bucket';

export const MOOD_META: Record<
  DailyCheckin['mood'],
  { label: string; hint: string; badgeTone: 'brand' | 'info' | 'ok' | 'warn' }
> = {
  peak: {
    label: 'Đỉnh cao',
    hint: 'Sẵn sàng cho việc đòn bẩy khó nhất',
    badgeTone: 'brand',
  },
  focused: {
    label: 'Tập trung',
    hint: 'Tâm trí sắc bén, vào guồng mượt mà',
    badgeTone: 'info',
  },
  calm: {
    label: 'Điềm tĩnh',
    hint: 'Nhịp thở sâu, sáng suốt và vững vàng',
    badgeTone: 'ok',
  },
  grateful: {
    label: 'Biết ơn',
    hint: 'Trân trọng hiện tại và những người bên cạnh',
    badgeTone: 'ok',
  },
  tired: {
    label: 'Cần nạp lại',
    hint: 'Ưu tiên việc nhẹ nhàng và nghỉ ngơi sớm',
    badgeTone: 'warn',
  },
};

export const ENERGY_LABELS: Record<DailyCheckin['energyLevel'], string> = {
  1: 'Phục hồi sâu',
  2: 'Nhẹ nhàng',
  3: 'Ổn định',
  4: 'Sung sức',
  5: 'Bùng nổ',
};

export const HABIT_CATEGORY_META: Record<
  HabitRitual['category'],
  { label: string; shortLabel: string; catIndex: number; unitDefault: string }
> = {
  body: {
    label: 'Thân thể & Sinh lực',
    shortLabel: 'Thân thể',
    catIndex: 2,
    unitDefault: 'buổi/tuần',
  },
  mind: {
    label: 'Tâm trí & Trí tuệ',
    shortLabel: 'Tâm trí',
    catIndex: 3,
    unitDefault: 'tối/tuần',
  },
  wealth: {
    label: 'Tài sản & Dòng tiền',
    shortLabel: 'Tài sản',
    catIndex: 5,
    unitDefault: 'lần/tuần',
  },
  craft: {
    label: 'Kỹ nghệ & Đòn bẩy',
    shortLabel: 'Kỹ nghệ',
    catIndex: 0,
    unitDefault: 'ngày/tuần',
  },
};

export const RING_META: Record<
  RelationshipRing,
  { label: string; desc: string; catIndex: number; defaultCadence: number }
> = {
  inner_family: {
    label: 'Gia đình',
    desc: 'Điểm tựa yêu thương cốt lõi nhất',
    catIndex: 6,
    defaultCadence: 3,
  },
  close_friends: {
    label: 'Tri kỷ',
    desc: 'Những người bạn đồng hành chân thành qua năm tháng',
    catIndex: 5,
    defaultCadence: 30,
  },
  mentors: {
    label: 'Mentors',
    desc: 'Người dẫn đường mở rộng tầm nhìn & tư duy hệ thống',
    catIndex: 1,
    defaultCadence: 14,
  },
  partners: {
    label: 'Đối tác',
    desc: 'Người cộng sự cùng kiến tạo sản phẩm & giá trị lớn',
    catIndex: 2,
    defaultCadence: 10,
  },
};

export const EMOTION_TAGS: MemoryMoment['emotionTag'][] = [
  'Tự hào',
  'Biết ơn',
  'Bình yên',
  'Đột phá',
  'Sum vầy',
];

export const EMOTION_META: Record<
  MemoryMoment['emotionTag'],
  { catIndex: number; subtitle: string }
> = {
  'Tự hào': { catIndex: 0, subtitle: 'Thành quả xứng đáng sau nỗ lực bền bỉ' },
  'Biết ơn': { catIndex: 2, subtitle: 'Đủ đầy và trân quý những điều đang có' },
  'Bình yên': { catIndex: 4, subtitle: 'Khoảnh khắc tĩnh tại không vướng bận' },
  'Đột phá': { catIndex: 3, subtitle: 'Bước ngoặt mở ra chân trời mới' },
  'Sum vầy': { catIndex: 6, subtitle: 'Trọn vẹn tiếng cười bên người thương yêu' },
};

export const BUCKET_CATEGORIES: BucketItem['category'][] = [
  'Trải nghiệm & Du lịch',
  'Tài sản & Sự nghiệp',
  'Gia đình & Cống hiến',
  'Kỹ năng & Sức khỏe',
];

export const BUCKET_CATEGORY_META: Record<
  BucketItem['category'],
  { catIndex: number; shortLabel: string }
> = {
  'Trải nghiệm & Du lịch': { catIndex: 4, shortLabel: 'Trải nghiệm' },
  'Tài sản & Sự nghiệp': { catIndex: 0, shortLabel: 'Tài sản & Sự nghiệp' },
  'Gia đình & Cống hiến': { catIndex: 6, shortLabel: 'Gia đình & Cống hiến' },
  'Kỹ năng & Sức khỏe': { catIndex: 2, shortLabel: 'Kỹ năng & Sức khỏe' },
};

export function parseLocalIsoDate(iso: string): Date {
  const parts = iso.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(iso);
}

export function daysBetweenIso(isoFrom: string, isoTo: string): number {
  const a = Date.parse(isoFrom);
  const b = Date.parse(isoTo);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function getContactGapDays(contact: CircleContact, referenceIso = todayIso(0)): number {
  return daysBetweenIso(contact.lastConnectedDate, referenceIso);
}

export function isContactOverdue(contact: CircleContact, referenceIso = todayIso(0)): boolean {
  return getContactGapDays(contact, referenceIso) >= contact.cadenceDays;
}

export function countOverdueContacts(contacts: CircleContact[], referenceIso = todayIso(0)): number {
  return contacts.filter((c) => isContactOverdue(c, referenceIso)).length;
}

export interface DayColumnMeta {
  iso: string;
  weekdayShort: string;
  dayMonth: string;
  isToday: boolean;
}

const VI_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function getLast7Days(): DayColumnMeta[] {
  const cols: DayColumnMeta[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const iso = todayIso(offset);
    const dt = parseLocalIsoDate(iso);
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    cols.push({
      iso,
      weekdayShort: VI_WEEKDAYS[dt.getDay()] ?? 'T2',
      dayMonth: `${dd}/${mm}`,
      isToday: offset === 0,
    });
  }
  return cols;
}

export function formatDateVi(iso: string): string {
  if (!iso) return '';
  const dt = parseLocalIsoDate(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatBirthdayVi(mmDd?: string): string | null {
  if (!mmDd) return null;
  const parts = mmDd.trim().split('-');
  if (parts.length !== 2) return mmDd;
  return `${parts[1].padStart(2, '0')}/${parts[0].padStart(2, '0')}`;
}

export function daysUntilBirthday(mmDd?: string): number | null {
  if (!mmDd) return null;
  const parts = mmDd.trim().split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
  const [month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBday = new Date(todayStart.getFullYear(), month - 1, day);
  if (nextBday.getTime() < todayStart.getTime()) {
    nextBday = new Date(todayStart.getFullYear() + 1, month - 1, day);
  }
  return Math.round((nextBday.getTime() - todayStart.getTime()) / 86_400_000);
}

export function deriveInitials(name: string): string {
  const words = name
    .trim()
    .replace(/[()·•-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'TM';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  const first = words[words.length - 2]?.[0] ?? words[0][0];
  const last = words[words.length - 1]?.[0] ?? '';
  return `${first}${last}`.toUpperCase();
}

export function pastelStyle(catIndex: number): React.CSSProperties {
  const idx = Math.abs(catIndex) % 8;
  return {
    background: `var(--cat-${idx}-bg)`,
    color: `var(--cat-${idx}-fg)`,
  };
}
