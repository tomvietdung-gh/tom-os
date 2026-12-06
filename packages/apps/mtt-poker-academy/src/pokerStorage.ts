export const POKER_BASE_PATH = '/apps/run/mtt-poker-academy';
export const POKER_STORAGE_KEY = 'mtt-poker-academy-v1';

export interface LessonProgress {
  done: boolean;
  checks: Record<number, boolean>;
  answers: Record<number, number | null>;
  quiz: Record<string, { latest: number; best: number }>;
  stage: number;
  due: number;
}

export interface SpotProgress {
  choice?: number;
  attempts: number;
}

export interface JournalItem {
  id: string;
  title: string;
  text: string;
  position?: string;
  stack?: string;
  board?: string;
  profile?: string;
  resolved?: boolean;
  count?: number;
}

export interface PokerUserState {
  lessons: Record<number, LessonProgress>;
  spots: Record<number, SpotProgress>;
  notes: JournalItem[];
  leaks: JournalItem[];
  hands: JournalItem[];
  played: number;
}

export function createBlankPokerState(): PokerUserState {
  return { lessons: {}, spots: {}, notes: [], leaks: [], hands: [], played: 0 };
}

export function loadPokerState(): PokerUserState {
  if (typeof window === 'undefined') return createBlankPokerState();
  try {
    const raw = window.localStorage.getItem(POKER_STORAGE_KEY);
    if (!raw) return createBlankPokerState();
    const parsed = JSON.parse(raw) as Partial<PokerUserState>;
    return { ...createBlankPokerState(), ...parsed };
  } catch {
    return createBlankPokerState();
  }
}

export function savePokerState(state: PokerUserState): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(POKER_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function countCompletedLessonsFromState(state: PokerUserState): number {
  let count = 0;
  for (const progress of Object.values(state.lessons)) {
    if (progress?.done) count += 1;
  }
  return count;
}

export function countDueReviewsFromState(state: PokerUserState): number {
  const now = Date.now();
  let count = 0;
  for (const progress of Object.values(state.lessons)) {
    if (progress?.done && progress.due <= now) count += 1;
  }
  return count;
}
