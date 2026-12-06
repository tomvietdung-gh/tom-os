import { lazy } from 'react';
import {
  BookOpen,
  Calculator,
  ClipboardList,
  Clock,
  LayoutDashboard,
  Layers,
  Play,
  Target,
} from 'lucide-react';
import { defineTomApp } from '@tom-os/app-kit';
import {
  POKER_BASE_PATH,
  countCompletedLessonsFromState,
  countDueReviewsFromState,
  loadPokerState,
} from './pokerStorage';

const MttPokerAcademyApp = lazy(() =>
  import('./MttPokerAcademyApp').then((m) => ({ default: m.MttPokerAcademyApp }))
);

export default defineTomApp({
  id: 'app-mtt-poker-academy',
  slug: 'mtt-poker-academy',
  name: 'MTT Poker Academy',
  tagline: 'Học No-Limit Hold’em MTT 27 ngày · Bàn luyện Bot & Máy tính EV',
  shortDesc:
    '27 bài học MTT bằng tiếng Việt, lịch ôn tập cách quãng, 12 tình huống thực chiến, bàn luyện bot chip ảo và nhật ký sửa leak — chạy Native 0ms trong Tom’s OS.',
  category: 'Tiện ích mở rộng',
  visibility: 'private',
  presetIcon: 'sparkles',
  presetColor: 'emerald',
  highlights: [
    'Lộ trình 27 bài học tiếng Việt',
    'Bàn chơi No-Limit Hold’em với Bot',
    '12 Tình huống MTT (ICM, PKO, Push/Fold)',
    'Máy tính Pot Odds, SPR & Shove EV',
  ],
  sidebar: () => {
    const state = loadPokerState();
    const doneCount = countCompletedLessonsFromState(state);
    const dueCount = countDueReviewsFromState(state);
    const leaksCount = state.leaks.filter((l) => !l.resolved).length;

    return [
      {
        title: 'MTT Poker Academy',
        items: [
          {
            to: POKER_BASE_PATH,
            label: 'Tổng quan',
            icon: LayoutDashboard,
            end: true,
          },
          {
            to: `${POKER_BASE_PATH}/learn`,
            label: 'Lộ trình 27 ngày',
            icon: BookOpen,
            badge: `${doneCount}/27`,
            badgeTone: 'neutral',
          },
          {
            to: `${POKER_BASE_PATH}/review`,
            label: 'Ôn tập cách quãng',
            icon: Clock,
            badge: dueCount > 0 ? dueCount : undefined,
            badgeTone: 'urgent',
          },
          {
            to: `${POKER_BASE_PATH}/table`,
            label: 'Bàn Poker với Bot',
            icon: Play,
          },
          {
            to: `${POKER_BASE_PATH}/spots`,
            label: 'Tình huống MTT',
            icon: Target,
            badge: 12,
            badgeTone: 'neutral',
          },
          {
            to: `${POKER_BASE_PATH}/journal/leaks`,
            label: 'Nhật ký & Leaks',
            icon: ClipboardList,
            badge: leaksCount > 0 ? leaksCount : undefined,
            badgeTone: 'neutral',
          },
          {
            to: `${POKER_BASE_PATH}/calc`,
            label: 'Máy tính Poker',
            icon: Calculator,
          },
        ],
      },
      {
        title: 'Điều hướng OS',
        items: [
          {
            to: '/apps',
            label: 'Quay về App Studio',
            icon: Layers,
          },
        ],
      },
    ];
  },
  quickCommands: [
    {
      id: 'cmd-poker-home',
      label: 'MTT Poker Academy · Tổng quan',
      subtitle: 'Mở giáo trình 27 ngày, lịch ôn và tiến độ học poker',
      route: POKER_BASE_PATH,
      keywords: ['poker', 'mtt', 'holdem', 'học poker'],
    },
    {
      id: 'cmd-poker-table',
      label: 'MTT Poker · Bàn luyện với Bot',
      subtitle: 'Chơi No-Limit Hold’em chip ảo với 1–3 bot TAG/LAG/Nit',
      route: `${POKER_BASE_PATH}/table`,
      keywords: ['poker table', 'bot poker', 'chơi poker', 'bàn poker'],
    },
    {
      id: 'cmd-poker-spots',
      label: 'MTT Poker · Luyện tình huống',
      subtitle: 'Push/Fold, Rejam, C-bet, Bluff-catcher, ICM & PKO',
      route: `${POKER_BASE_PATH}/spots`,
      keywords: ['spots', 'icm', 'pko', 'push fold', 'poker'],
    },
    {
      id: 'cmd-poker-calc',
      label: 'MTT Poker · Máy tính Pot Odds / SPR / EV',
      subtitle: 'Tính nhanh Pot Odds, SPR và Shove EV',
      route: `${POKER_BASE_PATH}/calc`,
      keywords: ['pot odds', 'spr', 'ev', 'shove', 'poker calc'],
    },
  ],
  RootComponent: MttPokerAcademyApp,
});
