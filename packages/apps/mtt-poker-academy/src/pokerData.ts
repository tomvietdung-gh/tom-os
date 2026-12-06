import './data/source.js';
import './data/word.js';
import './data/lessons.js';
import './data/scenarios.js';
import './engine/poker.cjs';

export interface WordSection {
  title: string;
  blocks: [string, string | string[][]][];
}

export interface PokerLesson {
  day: number;
  title: string;
  sections?: WordSection[];
  theory?: string[];
  example?: string;
  errors?: string[];
  checks: string[];
  questions: string[][];
  source?: string;
}

export interface CourseModule {
  title: string;
  range: [number, number];
}

export interface PokerAcademyData {
  modules: CourseModule[];
  lessons: PokerLesson[];
}

export type PokerSpot = [
  type: string,
  title: string,
  context: string,
  hole: string,
  board: string,
  question: string,
  choices: [string, string][],
];

export interface PokerSeat {
  id: number;
  stack: number;
  startingStack: number;
  style: string;
  hole: string[];
  folded: boolean;
  street: number;
  total: number;
  acted: number | null;
}

export interface PokerLegalActions {
  fold: boolean;
  check: boolean;
  call: number;
  kind: 'bet' | 'raise';
  min: number;
  max: number;
  raise: boolean;
  shove: boolean;
}

export interface PokerPayout {
  amount: number;
  winners: number[];
  eligible: number[];
  refund: boolean;
}

export interface PokerLogEntry {
  id: number;
  street: string;
  type: string;
  paid: number;
  to: number;
}

export interface PokerGameInstance {
  sb: number;
  bb: number;
  ante: number;
  styles: string[];
  seats: PokerSeat[];
  board: string[];
  street: number;
  done: boolean;
  turn: number;
  showdown?: boolean;
  button: number;
  small: number;
  big: number;
  pot: number;
  log: PokerLogEntry[];
  payouts: PokerPayout[];
  handRanks: Record<number, number[]>;
  live(): PokerSeat[];
  legal(): PokerLegalActions | null;
  act(type: string, target?: number): void;
  botView(): unknown;
}

export interface PokerEngineApi {
  Game: new (opts?: {
    stacks?: number[];
    sb?: number;
    bb?: number;
    ante?: number;
    button?: number;
    previousBig?: number;
    styles?: string[];
  }) => PokerGameInstance;
  chooseBot: (view: unknown) => [string, number?];
  profiles: Record<string, { loose: number; aggression: number; bluff: number }>;
  categories: string[];
  streets: string[];
  actions: Record<string, string>;
}

const g = globalThis as unknown as {
  Academy: PokerAcademyData;
  Spots: PokerSpot[];
  Poker: PokerEngineApi;
};

export const Academy: PokerAcademyData = g.Academy;
export const Spots: PokerSpot[] = g.Spots;
export const Poker: PokerEngineApi = g.Poker;

import {
  type PokerUserState,
  createBlankPokerState,
  loadPokerState,
  savePokerState,
  POKER_STORAGE_KEY,
  POKER_BASE_PATH,
} from './pokerStorage';

export type {
  LessonProgress,
  SpotProgress,
  JournalItem,
  PokerUserState,
} from './pokerStorage';
export {
  POKER_STORAGE_KEY,
  POKER_BASE_PATH,
  createBlankPokerState,
  loadPokerState,
  savePokerState,
};

export function getDueReviewLessons(state: PokerUserState): PokerLesson[] {
  const now = Date.now();
  return Academy.lessons.filter((l) => {
    const d = state.lessons[l.day];
    return Boolean(d?.done && d.due <= now);
  });
}

export function getCompletedLessonCount(state: PokerUserState): number {
  return Academy.lessons.filter((l) => state.lessons[l.day]?.done).length;
}
