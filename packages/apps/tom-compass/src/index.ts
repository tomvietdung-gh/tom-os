import { Calendar, Compass, Flame, Scale } from 'lucide-react';
import { todayIso } from '@tom-os/db';
import { defineTomApp } from '@tom-os/app-kit';
import { CompassRoot } from './CompassRoot';

export { CompassRoot } from './CompassRoot';
export { GoalsView } from './GoalsView';
export { TasksView } from './TasksView';
export { CalendarView } from './CalendarView';
export { DecisionsView } from './DecisionsView';

export const tomCompassManifest = defineTomApp({
  id: 'tom-compass',
  slug: 'compass',
  name: 'Tom Compass',
  tagline: 'La bàn Mục tiêu, Việc Đòn Bẩy, Lịch & Quyết định lớn',
  shortDesc:
    'Biến tầm nhìn 3–5 năm thành OKRs theo Quý, Bảng thực thi đòn bẩy cao, Lịch Time-blocking (.ics) và Nhật ký Quyết định chiến lược.',
  category: 'Hệ thống lõi',
  visibility: 'private',
  coreSuiteId: 'compass',
  presetIcon: 'compass',
  presetColor: 'amber',
  highlights: [
    'North Star & OKRs Quý',
    'Ma trận Việc Đòn Bẩy Cao',
    'Time-blocking & Xuất .ics',
    'Nhật ký Quyết định',
  ],
  quickCommands: [
    {
      id: 'compass-goals',
      label: 'Mở La bàn Mục tiêu & OKRs Quý',
      subtitle: 'Tom Compass · Tầm nhìn North Star & Key Results',
      route: '/compass',
      keywords: ['okr', 'goal', 'muc tieu', 'north star', 'compass'],
    },
    {
      id: 'compass-tasks',
      label: 'Mở Bảng Việc Đòn Bẩy Cao',
      subtitle: 'Tom Compass · Thực thi ưu tiên hôm nay',
      route: '/compass/tasks',
      keywords: ['task', 'viec', 'don bay', 'todo', 'leverage'],
    },
    {
      id: 'compass-calendar',
      label: 'Mở Lịch Time-blocking & Xuất .ics',
      subtitle: 'Tom Compass · Khóa khung giờ Deep Work',
      route: '/compass/calendar',
      keywords: ['calendar', 'lich', 'ics', 'deep work', 'time block'],
    },
    {
      id: 'compass-decisions',
      label: 'Mở Nhật ký Quyết định Chiến lược',
      subtitle: 'Tom Compass · Ghi chép & phản tư quyết định lớn',
      route: '/compass/decisions',
      keywords: ['decision', 'quyet dinh', 'phan tu', 'review'],
    },
  ],
  sidebar: (snapshot) => {
    const today = todayIso(0);
    const openHighLeverageCount = snapshot.tasks.filter(
      (t) => t.leverageTier === 'high_leverage' && t.status !== 'done'
    ).length;
    const todayBlocksCount = snapshot.calendarBlocks.filter(
      (b) => b.date === today
    ).length;

    return [
      {
        title: 'La bàn điều hành',
        items: [
          {
            to: '/compass',
            label: 'Mục tiêu & North Star',
            icon: Compass,
            end: true,
          },
          {
            to: '/compass/tasks',
            label: 'Việc đòn bẩy',
            icon: Flame,
            badge: openHighLeverageCount > 0 ? openHighLeverageCount : undefined,
            badgeTone: openHighLeverageCount > 0 ? 'urgent' : 'neutral',
          },
          {
            to: '/compass/calendar',
            label: 'Lịch Time-blocking',
            icon: Calendar,
            badge: todayBlocksCount > 0 ? todayBlocksCount : undefined,
            badgeTone: 'neutral',
          },
          {
            to: '/compass/decisions',
            label: 'Nhật ký Quyết định',
            icon: Scale,
          },
        ],
      },
    ];
  },
  RootComponent: CompassRoot,
});

export default tomCompassManifest;
