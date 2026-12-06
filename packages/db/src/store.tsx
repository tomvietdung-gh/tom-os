import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialSeedSnapshot, formatVnd, todayIso } from './seed';
import { evaluateTodaySignals } from './signals';
import { restoreIntegratedAppStorage } from './vaultExport';
import type {
  AiActionPayload,
  AiChatMessage,
  BucketItem,
  CalendarBlock,
  CashflowTx,
  CircleContact,
  DailyCheckin,
  DecisionRecord,
  GoalObjective,
  HabitRitual,
  InstalledPlatformApp,
  InvestmentPosition,
  KnowledgeNote,
  LeverageTask,
  MemoryMoment,
  NetWorthSnapshotPoint,
  OwnerProfile,
  TodaySignalItem,
  TomOSDataSnapshot,
  VentureProject,
  WealthAccount,
  WeeklyReviewEntry,
} from './types';

const STORAGE_KEY = 'tom-os-vault-v2';
const LEGACY_STORAGE_KEY = 'tom-os-vault-v1';
const IDB_NAME = 'tom-os-indexeddb';
const IDB_STORE = 'snapshots';

let idbPromise: Promise<IDBDatabase> | null = null;

function openIndexedDb(): Promise<IDBDatabase> {
  if (!idbPromise) {
    idbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          idbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        idbPromise = null;
        reject(req.error);
      };
    });
  }
  return idbPromise;
}

async function saveToIndexedDb(snapshot: TomOSDataSnapshot): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const db = await openIndexedDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(snapshot, 'primary');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    idbPromise = null;
  }
}

async function loadFromIndexedDb(): Promise<TomOSDataSnapshot | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return null;
  try {
    const db = await openIndexedDb();
    return await new Promise<TomOSDataSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('primary');
      req.onsuccess = () => resolve((req.result as TomOSDataSnapshot | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

function upsertNetWorthHistory(
  existing: NetWorthSnapshotPoint[] | undefined,
  accounts: WealthAccount[]
): NetWorthSnapshotPoint[] {
  const today = todayIso(0);
  const netWorthVnd = accounts.reduce((s, a) => s + a.balanceVnd, 0);
  const liquidAssetsVnd = accounts.filter((a) => a.liquid).reduce((s, a) => s + a.balanceVnd, 0);
  const list = [...(existing ?? [])];
  const idx = list.findIndex((p) => p.date === today);
  const point: NetWorthSnapshotPoint = { date: today, netWorthVnd, liquidAssetsVnd };
  if (idx >= 0) {
    list[idx] = point;
  } else {
    list.push(point);
  }
  return list.sort((a, b) => a.date.localeCompare(b.date)).slice(-24);
}

function normalizeLoadedSnapshot(parsed: TomOSDataSnapshot): TomOSDataSnapshot {
  const seed = createInitialSeedSnapshot();
  const existingSlugs = new Set((parsed.customApps ?? []).map((a) => a.slug));
  const autoMergeSlugs = new Set(['famagent', 'mtt-poker-academy']);
  const missingBuiltInApps = seed.customApps.filter(
    (a) => autoMergeSlugs.has(a.slug) && !existingSlugs.has(a.slug)
  );
  const base: TomOSDataSnapshot = {
    ...parsed,
    netWorthHistory: parsed.netWorthHistory ?? [],
    weeklyReviews: parsed.weeklyReviews ?? [],
  };
  if (missingBuiltInApps.length > 0) {
    return {
      ...base,
      customApps: [...missingBuiltInApps, ...(parsed.customApps ?? [])],
    };
  }
  return base;
}

function loadInitialSnapshot(): { snapshot: TomOSDataSnapshot; fromLocalStorage: boolean } {
  if (typeof window === 'undefined') {
    return { snapshot: createInitialSeedSnapshot(), fromLocalStorage: false };
  }
  try {
    // Clear legacy v1 mock-seed vault so Tom starts clean on v2
    if (window.localStorage.getItem(LEGACY_STORAGE_KEY)) {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { snapshot: createInitialSeedSnapshot(), fromLocalStorage: false };
    const parsed = JSON.parse(raw) as TomOSDataSnapshot;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.goals)) {
      return { snapshot: createInitialSeedSnapshot(), fromLocalStorage: false };
    }
    return { snapshot: normalizeLoadedSnapshot(parsed), fromLocalStorage: true };
  } catch {
    return { snapshot: createInitialSeedSnapshot(), fromLocalStorage: false };
  }
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function exportCalendarIcs(blocks: CalendarBlock[]) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tom OS//Life Calendar//VI',
    ...blocks.flatMap((b) => {
      const dayClean = b.date.replace(/-/g, '');
      const startClean = b.startTime.replace(':', '') + '00';
      const endClean = b.endTime.replace(':', '') + '00';
      return [
        'BEGIN:VEVENT',
        `UID:${b.id}@tom-os.local`,
        `DTSTART:${dayClean}T${startClean}`,
        `DTEND:${dayClean}T${endClean}`,
        `SUMMARY:${b.title}`,
        `LOCATION:${b.location || 'Tom OS'}`,
        `DESCRIPTION:${(b.notes || b.category).replace(/\n/g, '\\n')}`,
        'END:VEVENT',
      ];
    }),
    'END:VCALENDAR',
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tom-os-schedule-${todayIso(0)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ComputedWealthMetrics {
  netWorthVnd: number;
  liquidAssetsVnd: number;
  freedomProgressPct: number;
  runwayMonths: number;
  monthIncomeVnd: number;
  monthExpenseVnd: number;
  monthInvestedVnd: number;
  savingsRatePct: number;
  venturesMonthlyNetVnd: number;
}

export interface TomStoreContextValue {
  data: TomOSDataSnapshot;
  signals: TodaySignalItem[];
  wealthMetrics: ComputedWealthMetrics;
  syncStatus: 'local_ready' | 'syncing' | 'cloud_synced';
  lastSyncedAt: string | null;

  // Profile & Checkin
  updateProfile: (patch: Partial<OwnerProfile>) => void;
  upsertTodayCheckin: (patch: Partial<DailyCheckin>) => void;

  // Compass: Goals, Tasks, Calendar, Decisions
  addGoal: (goal: Omit<GoalObjective, 'id' | 'updatedAt'>) => void;
  updateGoal: (id: string, patch: Partial<GoalObjective>) => void;
  updateKeyResult: (goalId: string, krId: string, current: number) => void;
  deleteGoal: (id: string) => void;

  addTask: (task: Omit<LeverageTask, 'id' | 'createdAt'>) => void;
  updateTask: (id: string, patch: Partial<LeverageTask>) => void;
  toggleTaskDone: (id: string) => void;
  toggleTaskPinToday: (id: string) => void;
  deleteTask: (id: string) => void;
  restoreTask: (task: LeverageTask) => void;
  rescheduleTodayTasksToTomorrow: () => number;

  addCalendarBlock: (block: Omit<CalendarBlock, 'id'>) => void;
  deleteCalendarBlock: (id: string) => void;

  addDecision: (dec: Omit<DecisionRecord, 'id'>) => void;
  updateDecision: (id: string, patch: Partial<DecisionRecord>) => void;

  // Wealth & Ventures
  addAccount: (acc: Omit<WealthAccount, 'id' | 'updatedAt'>) => void;
  updateAccountBalance: (id: string, balanceVnd: number) => void;
  deleteAccount: (id: string) => void;
  restoreAccount: (acc: WealthAccount) => void;

  addTransaction: (tx: Omit<CashflowTx, 'id'>) => void;
  deleteTransaction: (id: string) => void;
  restoreTransaction: (tx: CashflowTx) => void;

  addInvestment: (inv: Omit<InvestmentPosition, 'id'>) => void;
  updateInvestment: (id: string, patch: Partial<InvestmentPosition>) => void;
  deleteInvestment: (id: string) => void;

  addVenture: (ven: Omit<VentureProject, 'id'>) => void;
  updateVenture: (id: string, patch: Partial<VentureProject>) => void;
  deleteVenture: (id: string) => void;

  // Life, Vitality & Circle
  addHabit: (habit: Omit<HabitRitual, 'id' | 'completedDates'>) => void;
  toggleHabitDate: (habitId: string, date?: string) => void;
  deleteHabit: (id: string) => void;
  restoreHabit: (habit: HabitRitual) => void;

  addMemory: (mem: Omit<MemoryMoment, 'id'>) => void;
  deleteMemory: (id: string) => void;

  addBucketItem: (item: Omit<BucketItem, 'id'>) => void;
  toggleBucketItem: (id: string) => void;

  addContact: (contact: Omit<CircleContact, 'id'>) => void;
  updateContact: (id: string, patch: Partial<CircleContact>) => void;
  touchContactToday: (id: string, note?: string) => void;
  deleteContact: (id: string) => void;

  // Brain Knowledge Notes
  addNote: (note: Omit<KnowledgeNote, 'id' | 'updatedAt'>) => void;
  updateNote: (id: string, patch: Partial<KnowledgeNote>) => void;
  togglePinNote: (id: string) => void;
  deleteNote: (id: string) => void;
  restoreNote: (note: KnowledgeNote) => void;

  // Weekly Review & Backup Metadata
  addWeeklyReview: (review: Omit<WeeklyReviewEntry, 'id' | 'createdAt'>) => void;
  recordBackupTimestamp: () => void;

  // Custom / Native / Bridge Apps Platform
  registerPlatformApp: (app: Omit<InstalledPlatformApp, 'id' | 'createdAt' | 'launchesCount'>) => InstalledPlatformApp;
  updatePlatformApp: (id: string, patch: Partial<InstalledPlatformApp>) => void;
  deletePlatformApp: (id: string) => void;
  toggleStarApp: (id: string) => void;
  toggleTopbarPinApp: (id: string) => void;
  recordAppLaunch: (id: string) => void;

  // AI Copilot & Multi-Action Execution
  appendAiMessage: (msg: AiChatMessage) => void;
  applyAiProposal: (messageId: string, proposalId: string) => string;
  dismissAiProposal: (messageId: string, proposalId: string) => void;
  resetAiConversation: () => void;

  // Vault Import / Reset / Cloud Sync
  importVaultSnapshot: (snapshot: TomOSDataSnapshot) => void;
  resetToDemoSeed: () => void;
  resetToCleanVault: () => void;
  triggerCloudSync: () => Promise<boolean>;
}

const TomStoreContext = createContext<TomStoreContextValue | null>(null);

export const TomStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLoadRef = useRef<{ snapshot: TomOSDataSnapshot; fromLocalStorage: boolean } | null>(null);
  if (!initialLoadRef.current) {
    initialLoadRef.current = loadInitialSnapshot();
  }

  const [data, setData] = useState<TomOSDataSnapshot>(initialLoadRef.current.snapshot);
  const [syncStatus, setSyncStatus] = useState<'local_ready' | 'syncing' | 'cloud_synced'>('local_ready');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const hasMutatedRef = useRef(false);
  const dirtyRef = useRef(false);
  const persistTimerRef = useRef<number | null>(null);

  // Fallback recovery from IndexedDB if localStorage was cleared or unavailable
  useEffect(() => {
    if (initialLoadRef.current?.fromLocalStorage) return;
    let cancelled = false;
    void loadFromIndexedDb().then((idbSnap) => {
      if (cancelled || hasMutatedRef.current) return;
      if (idbSnap && typeof idbSnap === 'object' && Array.isArray(idbSnap.goals)) {
        setData(normalizeLoadedSnapshot(idbSnap));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced persistence + synchronous flush when leaving/hiding the tab
  useEffect(() => {
    if (!hasMutatedRef.current) return;
    dirtyRef.current = true;

    const flushPersist = () => {
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      const latest = dataRef.current;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
      } catch {
        // Ignore quota errors; IndexedDB backup handles larger snapshots
      }
      void saveToIndexedDb(latest);
    };

    if (persistTimerRef.current !== null) {
      window.clearTimeout(persistTimerRef.current);
    }
    persistTimerRef.current = window.setTimeout(() => {
      persistTimerRef.current = null;
      flushPersist();
    }, 300);

    return () => {
      if (persistTimerRef.current !== null) {
        window.clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
    };
  }, [data]);

  useEffect(() => {
    const flushNow = () => {
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      const latest = dataRef.current;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
      } catch {
        // Ignore quota errors
      }
      void saveToIndexedDb(latest);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const mutate = useCallback((updater: (prev: TomOSDataSnapshot) => TomOSDataSnapshot) => {
    hasMutatedRef.current = true;
    setData((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<OwnerProfile>) => {
      mutate((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
    },
    [mutate]
  );

  const upsertTodayCheckin = useCallback(
    (patch: Partial<DailyCheckin>) => {
      const today = todayIso(0);
      mutate((prev) => {
        const exists = prev.checkins.find((c) => c.date === today);
        if (exists) {
          return {
            ...prev,
            checkins: prev.checkins.map((c) => (c.date === today ? { ...c, ...patch } : c)),
          };
        }
        const fresh: DailyCheckin = {
          date: today,
          energyLevel: 4,
          mood: 'focused',
          sleepHours: 7.5,
          morningIntention: '',
          eveningWins: [],
          gratitudeNote: '',
          completedMorning: true,
          completedEvening: false,
          ...patch,
        };
        return { ...prev, checkins: [fresh, ...prev.checkins] };
      });
    },
    [mutate]
  );

  const addGoal = useCallback(
    (goal: Omit<GoalObjective, 'id' | 'updatedAt'>) => {
      mutate((prev) => ({
        ...prev,
        goals: [{ ...goal, id: uid('goal'), updatedAt: todayIso(0) }, ...prev.goals],
      }));
    },
    [mutate]
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<GoalObjective>) => {
      mutate((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: todayIso(0) } : g)),
      }));
    },
    [mutate]
  );

  const updateKeyResult = useCallback(
    (goalId: string, krId: string, current: number) => {
      mutate((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                updatedAt: todayIso(0),
                keyResults: g.keyResults.map((kr) => (kr.id === krId ? { ...kr, current } : kr)),
              }
            : g
        ),
      }));
    },
    [mutate]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
    },
    [mutate]
  );

  const addTask = useCallback(
    (task: Omit<LeverageTask, 'id' | 'createdAt'>) => {
      mutate((prev) => ({
        ...prev,
        tasks: [{ ...task, id: uid('task'), createdAt: todayIso(0) }, ...prev.tasks],
      }));
    },
    [mutate]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<LeverageTask>) => {
      mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    [mutate]
  );

  const toggleTaskDone = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, status: t.status === 'done' ? 'todo' : 'done' } : t
        ),
      }));
    },
    [mutate]
  );

  const toggleTaskPinToday = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, pinnedToday: !t.pinnedToday } : t)),
      }));
    },
    [mutate]
  );

  const deleteTask = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
    },
    [mutate]
  );

  const restoreTask = useCallback(
    (task: LeverageTask) => {
      mutate((prev) =>
        prev.tasks.some((t) => t.id === task.id) ? prev : { ...prev, tasks: [task, ...prev.tasks] }
      );
    },
    [mutate]
  );

  const rescheduleTodayTasksToTomorrow = useCallback((): number => {
    const today = todayIso(0);
    const tomorrow = todayIso(1);
    const affected = dataRef.current.tasks.filter(
      (t) => t.status !== 'done' && (t.dueDate <= today || t.pinnedToday)
    ).length;
    if (affected === 0) return 0;
    mutate((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.status !== 'done' && (t.dueDate <= today || t.pinnedToday)
          ? { ...t, dueDate: tomorrow, pinnedToday: false }
          : t
      ),
    }));
    return affected;
  }, [mutate]);

  const addCalendarBlock = useCallback(
    (block: Omit<CalendarBlock, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        calendarBlocks: [...prev.calendarBlocks, { ...block, id: uid('cal') }].sort((a, b) =>
          `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
        ),
      }));
    },
    [mutate]
  );

  const deleteCalendarBlock = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        calendarBlocks: prev.calendarBlocks.filter((b) => b.id !== id),
      }));
    },
    [mutate]
  );

  const addDecision = useCallback(
    (dec: Omit<DecisionRecord, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        decisions: [{ ...dec, id: uid('dec') }, ...prev.decisions],
      }));
    },
    [mutate]
  );

  const updateDecision = useCallback(
    (id: string, patch: Partial<DecisionRecord>) => {
      mutate((prev) => ({
        ...prev,
        decisions: prev.decisions.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
    },
    [mutate]
  );

  const addAccount = useCallback(
    (acc: Omit<WealthAccount, 'id' | 'updatedAt'>) => {
      mutate((prev) => {
        const nextAccounts = [...prev.accounts, { ...acc, id: uid('acc'), updatedAt: todayIso(0) }];
        return {
          ...prev,
          accounts: nextAccounts,
          netWorthHistory: upsertNetWorthHistory(prev.netWorthHistory, nextAccounts),
        };
      });
    },
    [mutate]
  );

  const updateAccountBalance = useCallback(
    (id: string, balanceVnd: number) => {
      mutate((prev) => {
        const nextAccounts = prev.accounts.map((a) =>
          a.id === id ? { ...a, balanceVnd, updatedAt: todayIso(0) } : a
        );
        return {
          ...prev,
          accounts: nextAccounts,
          netWorthHistory: upsertNetWorthHistory(prev.netWorthHistory, nextAccounts),
        };
      });
    },
    [mutate]
  );

  const deleteAccount = useCallback(
    (id: string) => {
      mutate((prev) => {
        const nextAccounts = prev.accounts.filter((a) => a.id !== id);
        return {
          ...prev,
          accounts: nextAccounts,
          netWorthHistory: upsertNetWorthHistory(prev.netWorthHistory, nextAccounts),
        };
      });
    },
    [mutate]
  );

  const restoreAccount = useCallback(
    (acc: WealthAccount) => {
      mutate((prev) => {
        if (prev.accounts.some((a) => a.id === acc.id)) return prev;
        const nextAccounts = [...prev.accounts, acc];
        return {
          ...prev,
          accounts: nextAccounts,
          netWorthHistory: upsertNetWorthHistory(prev.netWorthHistory, nextAccounts),
        };
      });
    },
    [mutate]
  );

  const addTransaction = useCallback(
    (tx: Omit<CashflowTx, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        transactions: [{ ...tx, id: uid('tx') }, ...prev.transactions],
      }));
    },
    [mutate]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
    },
    [mutate]
  );

  const restoreTransaction = useCallback(
    (tx: CashflowTx) => {
      mutate((prev) =>
        prev.transactions.some((t) => t.id === tx.id)
          ? prev
          : { ...prev, transactions: [tx, ...prev.transactions] }
      );
    },
    [mutate]
  );

  const addInvestment = useCallback(
    (inv: Omit<InvestmentPosition, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        investments: [...prev.investments, { ...inv, id: uid('inv') }],
      }));
    },
    [mutate]
  );

  const updateInvestment = useCallback(
    (id: string, patch: Partial<InvestmentPosition>) => {
      mutate((prev) => ({
        ...prev,
        investments: prev.investments.map((i) => (i.id === id ? { ...i, ...patch } : i)),
      }));
    },
    [mutate]
  );

  const deleteInvestment = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        investments: prev.investments.filter((i) => i.id !== id),
      }));
    },
    [mutate]
  );

  const addVenture = useCallback(
    (ven: Omit<VentureProject, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        ventures: [{ ...ven, id: uid('ven') }, ...prev.ventures],
      }));
    },
    [mutate]
  );

  const updateVenture = useCallback(
    (id: string, patch: Partial<VentureProject>) => {
      mutate((prev) => ({
        ...prev,
        ventures: prev.ventures.map((v) => (v.id === id ? { ...v, ...patch } : v)),
      }));
    },
    [mutate]
  );

  const deleteVenture = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        ventures: prev.ventures.filter((v) => v.id !== id),
      }));
    },
    [mutate]
  );

  const addHabit = useCallback(
    (habit: Omit<HabitRitual, 'id' | 'completedDates'>) => {
      mutate((prev) => ({
        ...prev,
        habits: [...prev.habits, { ...habit, id: uid('hab'), completedDates: [] }],
      }));
    },
    [mutate]
  );

  const toggleHabitDate = useCallback(
    (habitId: string, date = todayIso(0)) => {
      mutate((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== habitId) return h;
          const exists = h.completedDates.includes(date);
          return {
            ...h,
            completedDates: exists
              ? h.completedDates.filter((d) => d !== date)
              : [...h.completedDates, date],
          };
        }),
      }));
    },
    [mutate]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
    },
    [mutate]
  );

  const restoreHabit = useCallback(
    (habit: HabitRitual) => {
      mutate((prev) =>
        prev.habits.some((h) => h.id === habit.id) ? prev : { ...prev, habits: [...prev.habits, habit] }
      );
    },
    [mutate]
  );

  const addMemory = useCallback(
    (mem: Omit<MemoryMoment, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        memories: [{ ...mem, id: uid('mem') }, ...prev.memories],
      }));
    },
    [mutate]
  );

  const deleteMemory = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, memories: prev.memories.filter((m) => m.id !== id) }));
    },
    [mutate]
  );

  const addBucketItem = useCallback(
    (item: Omit<BucketItem, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        bucketList: [{ ...item, id: uid('bkt') }, ...prev.bucketList],
      }));
    },
    [mutate]
  );

  const toggleBucketItem = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        bucketList: prev.bucketList.map((b) =>
          b.id === id
            ? {
                ...b,
                completed: !b.completed,
                completedAt: !b.completed ? todayIso(0) : undefined,
              }
            : b
        ),
      }));
    },
    [mutate]
  );

  const addContact = useCallback(
    (contact: Omit<CircleContact, 'id'>) => {
      mutate((prev) => ({
        ...prev,
        contacts: [{ ...contact, id: uid('con') }, ...prev.contacts],
      }));
    },
    [mutate]
  );

  const updateContact = useCallback(
    (id: string, patch: Partial<CircleContact>) => {
      mutate((prev) => ({
        ...prev,
        contacts: prev.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    },
    [mutate]
  );

  const touchContactToday = useCallback(
    (id: string, note?: string) => {
      mutate((prev) => ({
        ...prev,
        contacts: prev.contacts.map((c) =>
          c.id === id
            ? {
                ...c,
                lastConnectedDate: todayIso(0),
                favoritesAndNotes: note
                  ? `${c.favoritesAndNotes}\n• [${todayIso(0)}] ${note}`.trim()
                  : c.favoritesAndNotes,
              }
            : c
        ),
      }));
    },
    [mutate]
  );

  const deleteContact = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, contacts: prev.contacts.filter((c) => c.id !== id) }));
    },
    [mutate]
  );

  const addNote = useCallback(
    (note: Omit<KnowledgeNote, 'id' | 'updatedAt'>) => {
      mutate((prev) => ({
        ...prev,
        notes: [{ ...note, id: uid('note'), updatedAt: todayIso(0) }, ...prev.notes],
      }));
    },
    [mutate]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<KnowledgeNote>) => {
      mutate((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: todayIso(0) } : n)),
      }));
    },
    [mutate]
  );

  const togglePinNote = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
      }));
    },
    [mutate]
  );

  const deleteNote = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
    },
    [mutate]
  );

  const restoreNote = useCallback(
    (note: KnowledgeNote) => {
      mutate((prev) =>
        prev.notes.some((n) => n.id === note.id) ? prev : { ...prev, notes: [note, ...prev.notes] }
      );
    },
    [mutate]
  );

  const addWeeklyReview = useCallback(
    (review: Omit<WeeklyReviewEntry, 'id' | 'createdAt'>) => {
      mutate((prev) => ({
        ...prev,
        weeklyReviews: [
          { ...review, id: uid('wrev'), createdAt: todayIso(0) },
          ...(prev.weeklyReviews ?? []),
        ],
      }));
    },
    [mutate]
  );

  const recordBackupTimestamp = useCallback(() => {
    mutate((prev) => ({
      ...prev,
      lastBackupAt: new Date().toISOString(),
    }));
  }, [mutate]);

  const registerPlatformApp = useCallback(
    (app: Omit<InstalledPlatformApp, 'id' | 'createdAt' | 'launchesCount'>): InstalledPlatformApp => {
      const created: InstalledPlatformApp = {
        ...app,
        id: uid('capp'),
        createdAt: todayIso(0),
        launchesCount: 1,
        bridgeSecret:
          app.integrationLevel === 'bridge'
            ? app.bridgeSecret || `tom_bridge_${Math.random().toString(36).slice(2, 12)}`
            : undefined,
      };
      mutate((prev) => ({
        ...prev,
        customApps: [created, ...prev.customApps],
      }));
      return created;
    },
    [mutate]
  );

  const updatePlatformApp = useCallback(
    (id: string, patch: Partial<InstalledPlatformApp>) => {
      mutate((prev) => ({
        ...prev,
        customApps: prev.customApps.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      }));
    },
    [mutate]
  );

  const deletePlatformApp = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        customApps: prev.customApps.filter((a) => a.id !== id),
      }));
    },
    [mutate]
  );

  const toggleStarApp = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        customApps: prev.customApps.map((a) => (a.id === id ? { ...a, starred: !a.starred } : a)),
      }));
    },
    [mutate]
  );

  const toggleTopbarPinApp = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        customApps: prev.customApps.map((a) =>
          a.id === id ? { ...a, pinnedTopbar: !a.pinnedTopbar } : a
        ),
      }));
    },
    [mutate]
  );

  const recordAppLaunch = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        customApps: prev.customApps.map((a) =>
          a.id === id ? { ...a, launchesCount: a.launchesCount + 1 } : a
        ),
      }));
    },
    [mutate]
  );

  const appendAiMessage = useCallback(
    (msg: AiChatMessage) => {
      mutate((prev) => ({ ...prev, aiMessages: [...prev.aiMessages, msg] }));
    },
    [mutate]
  );

  const applyPayload = useCallback(
    (payload: AiActionPayload): string => {
      switch (payload.type) {
        case 'add_transaction': {
          addTransaction({
            date: payload.date,
            type: payload.txType,
            amountVnd: payload.amountVnd,
            category: payload.category,
            title: payload.title,
          });
          return `Đã ghi nhận ${formatVnd(payload.amountVnd)} vào Tom Wealth`;
        }
        case 'create_task': {
          addTask({
            title: payload.title,
            leverageTier: payload.leverageTier,
            domain: payload.domain,
            status: 'todo',
            dueDate: payload.dueDate,
            estimatedMinutes: 45,
            pinnedToday: payload.pinnedToday,
          });
          return `Đã thêm việc "${payload.title}" vào Tom Compass`;
        }
        case 'schedule_block': {
          addCalendarBlock({
            title: payload.title,
            date: payload.date,
            startTime: payload.startTime,
            endTime: payload.endTime,
            category: payload.category,
          });
          return `Đã xếp lịch "${payload.title}" (${payload.startTime}–${payload.endTime})`;
        }
        case 'save_note': {
          addNote({
            title: payload.title,
            space: payload.space,
            summary: payload.summary,
            content: payload.content,
            tags: payload.tags,
            pinned: false,
            readMinutes: 3,
          });
          return `Đã lưu ghi chú "${payload.title}" vào Tom Brain`;
        }
        case 'touch_contact': {
          const found = dataRef.current.contacts.find((c) =>
            c.name.toLowerCase().includes(payload.contactName.toLowerCase())
          );
          if (found) {
            touchContactToday(found.id, payload.note);
            return `Đã cập nhật tương tác với ${found.name} trong Tom Circle`;
          }
          return `Đã lưu ghi chú kết nối với ${payload.contactName}`;
        }
      }
    },
    [addCalendarBlock, addNote, addTask, addTransaction, touchContactToday]
  );

  const applyAiProposal = useCallback(
    (messageId: string, proposalId: string): string => {
      const msg = dataRef.current.aiMessages.find((m) => m.id === messageId);
      const prop = msg?.proposals?.find((p) => p.id === proposalId);
      if (!prop || prop.status !== 'pending') return 'Hành động đã được xử lý.';
      const feedback = applyPayload(prop.payload);
      mutate((prev) => ({
        ...prev,
        aiMessages: prev.aiMessages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                proposals: m.proposals?.map((p) =>
                  p.id === proposalId ? { ...p, status: 'applied' } : p
                ),
              }
            : m
        ),
      }));
      return feedback;
    },
    [applyPayload, mutate]
  );

  const dismissAiProposal = useCallback(
    (messageId: string, proposalId: string) => {
      mutate((prev) => ({
        ...prev,
        aiMessages: prev.aiMessages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                proposals: m.proposals?.map((p) =>
                  p.id === proposalId ? { ...p, status: 'dismissed' } : p
                ),
              }
            : m
        ),
      }));
    },
    [mutate]
  );

  const resetAiConversation = useCallback(() => {
    const seed = createInitialSeedSnapshot();
    mutate((prev) => ({ ...prev, aiMessages: seed.aiMessages }));
  }, [mutate]);

  const importVaultSnapshot = useCallback((snapshot: TomOSDataSnapshot) => {
    hasMutatedRef.current = true;
    restoreIntegratedAppStorage(snapshot);
    setData(normalizeLoadedSnapshot(snapshot));
  }, []);

  const resetToCleanVault = useCallback(() => {
    hasMutatedRef.current = true;
    setData(createInitialSeedSnapshot());
  }, []);

  const resetToDemoSeed = resetToCleanVault;

  const triggerCloudSync = useCallback(async (): Promise<boolean> => {
    setSyncStatus('syncing');
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot: dataRef.current }),
      });
      if (res.ok) {
        setSyncStatus('cloud_synced');
        setLastSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
        return true;
      }
      setSyncStatus('local_ready');
      return false;
    } catch {
      setSyncStatus('local_ready');
      return false;
    }
  }, []);

  const signals = useMemo(
    () => evaluateTodaySignals(dataRef.current),
    [
      data.profile.onboardingCompleted,
      data.checkins,
      data.tasks,
      data.goals,
      data.contacts,
      data.habits,
      data.notes.length,
      data.accounts.length,
      data.weeklyReviews,
      data.lastBackupAt,
    ]
  );

  const wealthMetrics = useMemo<ComputedWealthMetrics>(() => {
    const netWorthVnd = data.accounts.reduce((s, a) => s + a.balanceVnd, 0);
    const liquidAssetsVnd = data.accounts.filter((a) => a.liquid).reduce((s, a) => s + a.balanceVnd, 0);
    const freedomProgressPct =
      data.profile.freedomTargetVnd > 0
        ? Math.min(100, Math.round((netWorthVnd / data.profile.freedomTargetVnd) * 1000) / 10)
        : 0;
    const runwayMonths =
      data.profile.monthlySafeBurnVnd > 0
        ? Math.round((liquidAssetsVnd / data.profile.monthlySafeBurnVnd) * 10) / 10
        : 0;

    const currentMonthPrefix = todayIso(0).slice(0, 7);
    const recentTxs = data.transactions.filter((t) => t.date.startsWith(currentMonthPrefix));
    let monthIncomeVnd = 0;
    let monthExpenseVnd = 0;
    let monthInvestedVnd = 0;
    for (const tx of recentTxs) {
      if (tx.type === 'income') monthIncomeVnd += tx.amountVnd;
      else if (tx.type === 'expense') monthExpenseVnd += tx.amountVnd;
      else if (tx.type === 'invest') monthInvestedVnd += tx.amountVnd;
    }
    const savingsRatePct =
      monthIncomeVnd > 0
        ? Math.max(0, Math.round(((monthIncomeVnd - monthExpenseVnd) / monthIncomeVnd) * 100))
        : 0;
    const venturesMonthlyNetVnd = data.ventures.reduce(
      (s, v) => s + (v.monthlyRevenueVnd - v.monthlyCostVnd),
      0
    );

    return {
      netWorthVnd,
      liquidAssetsVnd,
      freedomProgressPct,
      runwayMonths,
      monthIncomeVnd,
      monthExpenseVnd,
      monthInvestedVnd,
      savingsRatePct,
      venturesMonthlyNetVnd,
    };
  }, [data.accounts, data.profile.freedomTargetVnd, data.profile.monthlySafeBurnVnd, data.transactions, data.ventures]);

  const value = useMemo<TomStoreContextValue>(
    () => ({
      data,
      signals,
      wealthMetrics,
      syncStatus,
      lastSyncedAt,
      updateProfile,
      upsertTodayCheckin,
      addGoal,
      updateGoal,
      updateKeyResult,
      deleteGoal,
      addTask,
      updateTask,
      toggleTaskDone,
      toggleTaskPinToday,
      deleteTask,
      restoreTask,
      rescheduleTodayTasksToTomorrow,
      addCalendarBlock,
      deleteCalendarBlock,
      addDecision,
      updateDecision,
      addAccount,
      updateAccountBalance,
      deleteAccount,
      restoreAccount,
      addTransaction,
      deleteTransaction,
      restoreTransaction,
      addInvestment,
      updateInvestment,
      deleteInvestment,
      addVenture,
      updateVenture,
      deleteVenture,
      addHabit,
      toggleHabitDate,
      deleteHabit,
      restoreHabit,
      addMemory,
      deleteMemory,
      addBucketItem,
      toggleBucketItem,
      addContact,
      updateContact,
      touchContactToday,
      deleteContact,
      addNote,
      updateNote,
      togglePinNote,
      deleteNote,
      restoreNote,
      addWeeklyReview,
      recordBackupTimestamp,
      registerPlatformApp,
      updatePlatformApp,
      deletePlatformApp,
      toggleStarApp,
      toggleTopbarPinApp,
      recordAppLaunch,
      appendAiMessage,
      applyAiProposal,
      dismissAiProposal,
      resetAiConversation,
      importVaultSnapshot,
      resetToDemoSeed,
      resetToCleanVault,
      triggerCloudSync,
    }),
    [
      data,
      signals,
      wealthMetrics,
      syncStatus,
      lastSyncedAt,
      updateProfile,
      upsertTodayCheckin,
      addGoal,
      updateGoal,
      updateKeyResult,
      deleteGoal,
      addTask,
      updateTask,
      toggleTaskDone,
      toggleTaskPinToday,
      deleteTask,
      restoreTask,
      rescheduleTodayTasksToTomorrow,
      addCalendarBlock,
      deleteCalendarBlock,
      addDecision,
      updateDecision,
      addAccount,
      updateAccountBalance,
      deleteAccount,
      restoreAccount,
      addTransaction,
      deleteTransaction,
      restoreTransaction,
      addInvestment,
      updateInvestment,
      deleteInvestment,
      addVenture,
      updateVenture,
      deleteVenture,
      addHabit,
      toggleHabitDate,
      deleteHabit,
      restoreHabit,
      addMemory,
      deleteMemory,
      addBucketItem,
      toggleBucketItem,
      addContact,
      updateContact,
      touchContactToday,
      deleteContact,
      addNote,
      updateNote,
      togglePinNote,
      deleteNote,
      restoreNote,
      addWeeklyReview,
      recordBackupTimestamp,
      registerPlatformApp,
      updatePlatformApp,
      deletePlatformApp,
      toggleStarApp,
      toggleTopbarPinApp,
      recordAppLaunch,
      appendAiMessage,
      applyAiProposal,
      dismissAiProposal,
      resetAiConversation,
      importVaultSnapshot,
      resetToDemoSeed,
      resetToCleanVault,
      triggerCloudSync,
    ]
  );

  return <TomStoreContext.Provider value={value}>{children}</TomStoreContext.Provider>;
};

export function useTomStore(): TomStoreContextValue {
  const ctx = useContext(TomStoreContext);
  if (!ctx) {
    throw new Error('useTomStore must be used inside <TomStoreProvider>');
  }
  return ctx;
}
