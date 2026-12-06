export type ThemeMode = 'light' | 'dark' | 'sunset' | 'forest';

export type PresetIconKey =
  | 'compass'
  | 'wallet'
  | 'heart'
  | 'brain'
  | 'sparkles'
  | 'rocket'
  | 'code'
  | 'chart'
  | 'calendar'
  | 'globe'
  | 'bot'
  | 'layers';

export type PresetColorKey = 'amber' | 'emerald' | 'blue' | 'violet' | 'rose' | 'teal';

export type AppVisibility = 'private' | 'shared' | 'public';
export type AppIntegrationLevel = 'native' | 'bridge' | 'quicklink';
export type AppCategory =
  | 'Hệ thống lõi'
  | 'Công việc & AI'
  | 'Tài chính & Đầu tư'
  | 'Đời sống & Sức khỏe'
  | 'Tiện ích mở rộng';

export interface OwnerProfile {
  displayName: string;
  fullName: string;
  title: string;
  email: string;
  northStar: string;
  missionStatement: string;
  freedomTargetVnd: number;
  monthlySafeBurnVnd: number;
  principles: string[];
  onboardingCompleted?: boolean;
}

export interface DailyCheckin {
  date: string; // YYYY-MM-DD
  energyLevel: 1 | 2 | 3 | 4 | 5;
  mood: 'peak' | 'focused' | 'calm' | 'grateful' | 'tired';
  sleepHours: number;
  morningIntention: string;
  eveningWins: string[];
  gratitudeNote: string;
  completedMorning: boolean;
  completedEvening: boolean;
}

export interface KeyResult {
  id: string;
  title: string;
  current: number;
  target: number;
  unit: string;
}

export type LifePillar = 'career' | 'wealth' | 'vitality' | 'platform';

export interface GoalObjective {
  id: string;
  period: string;
  pillar: LifePillar;
  title: string;
  whyItMatters: string;
  status: 'on_track' | 'watch' | 'at_risk' | 'achieved';
  keyResults: KeyResult[];
  updatedAt: string;
}

export type LeverageTier = 'high_leverage' | 'momentum' | 'maintenance';
export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface LeverageTask {
  id: string;
  title: string;
  notes?: string;
  leverageTier: LeverageTier;
  domain: 'compass' | 'wealth' | 'ventures' | 'life' | 'brain';
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  pinnedToday: boolean;
  linkedGoalId?: string;
  linkedVentureId?: string;
  linkedContactId?: string;
  createdAt: string;
}

export interface CalendarBlock {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  category: 'deep_work' | 'meeting' | 'wealth' | 'health' | 'family';
  location?: string;
  notes?: string;
}

export interface DecisionRecord {
  id: string;
  title: string;
  date: string;
  domain: 'Sản phẩm & Sự nghiệp' | 'Đầu tư & Tài sản' | 'Cuộc sống & Quan hệ';
  context: string;
  chosenOption: string;
  expectedOutcome: string;
  downsideRisk: string;
  reviewDate: string;
  status: 'active' | 'validated' | 'lesson_learned';
  reflection?: string;
}

export type AccountType = 'cash' | 'savings' | 'stocks' | 'crypto' | 'gold' | 'real_estate' | 'equity';

export interface WealthAccount {
  id: string;
  name: string;
  type: AccountType;
  institution: string;
  balanceVnd: number;
  returnPct: number;
  liquid: boolean;
  updatedAt: string;
}

export interface CashflowTx {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense' | 'invest';
  amountVnd: number;
  category: string;
  title: string;
  note?: string;
  ventureId?: string;
}

export interface InvestmentPosition {
  id: string;
  symbol: string;
  name: string;
  assetClass: 'Cổ phiếu & ETF' | 'Vàng & Tích sản' | 'Crypto' | 'Quỹ mở & Tiền gửi';
  costBasisVnd: number;
  marketValueVnd: number;
  targetAllocationPct: number;
  thesis: string;
}

export interface VentureProject {
  id: string;
  name: string;
  tagline: string;
  stage: 'idea' | 'building' | 'launched' | 'scaling';
  monthlyRevenueVnd: number;
  monthlyCostVnd: number;
  hoursInvested: number;
  nextMilestone: string;
  url?: string;
  linkedAppSlug?: string;
}

export interface HabitRitual {
  id: string;
  title: string;
  category: 'body' | 'mind' | 'wealth' | 'craft';
  targetPerWeek: number;
  unitLabel: string;
  completedDates: string[]; // YYYY-MM-DD
}

export interface MemoryMoment {
  id: string;
  date: string;
  title: string;
  story: string;
  emotionTag: 'Tự hào' | 'Biết ơn' | 'Bình yên' | 'Đột phá' | 'Sum vầy';
  highlightMetric?: string;
  toneIndex: number;
}

export interface BucketItem {
  id: string;
  title: string;
  category: 'Trải nghiệm & Du lịch' | 'Tài sản & Sự nghiệp' | 'Gia đình & Cống hiến' | 'Kỹ năng & Sức khỏe';
  targetYear: number;
  completed: boolean;
  completedAt?: string;
  notes?: string;
}

export type RelationshipRing = 'inner_family' | 'close_friends' | 'mentors' | 'partners';

export interface CircleContact {
  id: string;
  name: string;
  initials: string;
  ring: RelationshipRing;
  roleTitle: string;
  birthday?: string; // MM-DD
  cadenceDays: number;
  lastConnectedDate: string; // YYYY-MM-DD
  favoritesAndNotes: string;
  openPromise?: string;
  avatarTone: number;
}

export type KnowledgeSpace = 'product-ai' | 'wealth-biz' | 'playbooks' | 'books' | 'prompts';

export interface KnowledgeNote {
  id: string;
  title: string;
  space: KnowledgeSpace;
  summary: string;
  content: string;
  tags: string[];
  pinned: boolean;
  updatedAt: string;
  readMinutes: number;
}

export interface InstalledPlatformApp {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  shortDesc: string;
  impactTag?: string;
  category: AppCategory;
  integrationLevel: AppIntegrationLevel;
  url: string;
  visibility: AppVisibility;
  sharedEmails: string[];
  pinnedTopbar: boolean;
  starred: boolean;
  iconMode: 'preset' | 'upload';
  presetIcon: PresetIconKey;
  presetColor: PresetColorKey;
  uploadedIconDataUrl?: string;
  builtWithAI: boolean;
  bridgeSecret?: string;
  createdAt: string;
  launchesCount: number;
}

export interface TodaySignalItem {
  id: string;
  priorityGroup: 1 | 2 | 3;
  severity: number;
  deadlineSort: number;
  sourceApp: string;
  sourceRoute: string;
  title: string;
  subtitle: string;
  urgencyLabel: string;
  urgencyTone: 'urgent' | 'warn' | 'info' | 'ok';
  ctaLabel: string;
  quickAction?:
    | { kind: 'complete_task'; taskId: string }
    | { kind: 'toggle_habit_today'; habitId: string }
    | { kind: 'touch_contact_today'; contactId: string }
    | { kind: 'morning_checkin' }
    | { kind: 'weekly_review' };
}

export interface NetWorthSnapshotPoint {
  date: string; // YYYY-MM-DD
  netWorthVnd: number;
  liquidAssetsVnd: number;
}

export interface WeeklyReviewEntry {
  id: string;
  weekKey: string; // e.g. "2026-W49"
  createdAt: string; // YYYY-MM-DD
  tasksDoneCount: number;
  habitAvgPct: number;
  avgGoalPct: number;
  topWins: string;
  bottleneck: string;
  nextWeekFocus: string;
}

export type AiActionPayload =
  | {
      type: 'add_transaction';
      txType: 'income' | 'expense' | 'invest';
      amountVnd: number;
      category: string;
      title: string;
      date: string;
    }
  | {
      type: 'create_task';
      title: string;
      leverageTier: LeverageTier;
      domain: LeverageTask['domain'];
      dueDate: string;
      pinnedToday: boolean;
    }
  | {
      type: 'schedule_block';
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      category: CalendarBlock['category'];
    }
  | {
      type: 'save_note';
      title: string;
      space: KnowledgeSpace;
      summary: string;
      content: string;
      tags: string[];
    }
  | {
      type: 'touch_contact';
      contactName: string;
      note: string;
    };

export interface AiProposalItem {
  id: string;
  label: string;
  targetApp: string;
  summary: string;
  status: 'pending' | 'applied' | 'dismissed';
  payload: AiActionPayload;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  timestamp: string;
  thinkingSteps?: { label: string; source: string }[];
  text: string;
  sources?: string[];
  proposals?: AiProposalItem[];
  followUps?: string[];
}

export interface TomOSDataSnapshot {
  version: number;
  updatedAt: string;
  profile: OwnerProfile;
  checkins: DailyCheckin[];
  goals: GoalObjective[];
  tasks: LeverageTask[];
  calendarBlocks: CalendarBlock[];
  decisions: DecisionRecord[];
  accounts: WealthAccount[];
  transactions: CashflowTx[];
  investments: InvestmentPosition[];
  ventures: VentureProject[];
  habits: HabitRitual[];
  memories: MemoryMoment[];
  bucketList: BucketItem[];
  contacts: CircleContact[];
  notes: KnowledgeNote[];
  customApps: InstalledPlatformApp[];
  aiMessages: AiChatMessage[];
  netWorthHistory?: NetWorthSnapshotPoint[];
  weeklyReviews?: WeeklyReviewEntry[];
  lastBackupAt?: string;
  /** Optional raw localStorage payloads for isolated native apps (e.g. MTT Poker Academy) included in Life Vault JSON backups */
  appStorage?: Record<string, string>;
}
