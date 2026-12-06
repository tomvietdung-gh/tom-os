import { lazy } from 'react';
import { Compass, Heart, Sparkles, Users } from 'lucide-react';
import { defineTomApp } from '@tom-os/app-kit';
import { todayIso, type CircleContact } from '@tom-os/db';

const TomLifeApp = lazy(() =>
  import('./TomLifeApp').then((m) => ({ default: m.TomLifeApp }))
);

function countOverdueContactsLite(contacts: CircleContact[], today: string): number {
  const todayMs = Date.parse(today);
  if (!Number.isFinite(todayMs)) return 0;
  let count = 0;
  for (const c of contacts) {
    const lastMs = Date.parse(c.lastConnectedDate);
    if (!Number.isFinite(lastMs)) continue;
    const gap = Math.round((todayMs - lastMs) / 86_400_000);
    if (gap >= c.cadenceDays) count += 1;
  }
  return count;
}

export const tomLifeManifest = defineTomApp({
  id: 'tom-life',
  slug: 'life',
  name: 'Tom Life & Circle',
  tagline: 'Năng lượng, Thói quen bền vững, Kỷ niệm Hạnh phúc & Personal CRM',
  shortDesc:
    'Chăm sóc nền tảng thể chất, tinh thần, lưu giữ những khoảnh khắc đáng sống nhất và giữ kết nối sâu sắc với gia đình, tri kỷ, mentor.',
  category: 'Đời sống & Sức khỏe',
  visibility: 'private',
  coreSuiteId: 'life',
  presetIcon: 'heart',
  presetColor: 'rose',
  highlights: [
    'Năng lượng & Nhịp sinh học',
    'Ma trận Thói quen 7 ngày',
    'Memory Lane & Bucket List',
    'Personal CRM (Tom Circle)',
  ],
  sidebar: (snapshot) => {
    const overdueCount = countOverdueContactsLite(snapshot.contacts, todayIso(0));
    return [
      {
        title: 'Đời sống & Kết nối',
        items: [
          {
            to: '/life',
            label: 'Năng lượng & Thói quen',
            icon: Heart,
            end: true,
          },
          {
            to: '/life/circle',
            label: 'Tom Circle (CRM)',
            icon: Users,
            badge: overdueCount > 0 ? overdueCount : undefined,
            badgeTone: overdueCount > 0 ? 'urgent' : 'neutral',
          },
          {
            to: '/life/memories',
            label: 'Nhật ký Hạnh phúc',
            icon: Sparkles,
          },
          {
            to: '/life/bucket',
            label: 'Life Bucket List',
            icon: Compass,
          },
        ],
      },
    ];
  },
  quickCommands: [
    {
      id: 'cmd-life-vitality',
      label: 'Mở Năng lượng & Ma trận Thói quen 7 ngày',
      subtitle: 'Tom Life & Circle · Check-in nhịp sinh học & thói quen bền vững',
      route: '/life',
      keywords: ['life', 'habit', 'energy', 'thói quen', 'năng lượng', 'ngủ'],
    },
    {
      id: 'cmd-life-circle',
      label: 'Mở Tom Circle (Personal CRM)',
      subtitle: 'Tom Life & Circle · Giữ ấm kết nối gia đình, tri kỷ, mentor & đối tác',
      route: '/life/circle',
      keywords: ['circle', 'crm', 'contact', 'gia đình', 'mentor', 'kết nối'],
    },
    {
      id: 'cmd-life-memories',
      label: 'Mở Nhật ký Hạnh phúc (Memory Lane)',
      subtitle: 'Tom Life & Circle · Những khoảnh khắc tự hào, biết ơn & sum vầy',
      route: '/life/memories',
      keywords: ['memory', 'joy', 'kỷ niệm', 'hạnh phúc', 'biết ơn'],
    },
    {
      id: 'cmd-life-bucket',
      label: 'Mở Life Bucket List',
      subtitle: 'Tom Life & Circle · Theo dõi ước mơ & trải nghiệm đáng sống',
      route: '/life/bucket',
      keywords: ['bucket', 'dream', 'ước mơ', 'du lịch', 'trải nghiệm'],
    },
  ],
  RootComponent: TomLifeApp,
});

export default tomLifeManifest;
