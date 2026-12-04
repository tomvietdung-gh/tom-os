import {
  BarChart3,
  BookOpen,
  Briefcase,
  Compass,
  Layers,
  Pin,
  Sparkles,
  Terminal,
  Timer,
  Wallet,
} from 'lucide-react';
import { defineTomApp, type TomAppManifest } from '@tom-os/app-kit';
import { DeepWorkStudioMiniApp } from './DeepWorkStudioMiniApp';
import { FreedomSimulatorMiniApp } from './FreedomSimulatorMiniApp';
import { TomBrainApp } from './TomBrainApp';

export const tomBrainManifest: TomAppManifest = defineTomApp({
  id: 'tom-brain',
  slug: 'brain',
  name: 'Tom Brain',
  coreSuiteId: 'brain',
  visibility: 'private',
  category: 'Hệ thống lõi',
  presetIcon: 'brain',
  presetColor: 'violet',
  tagline: 'Bộ não thứ hai, Playbooks cá nhân, Đúc kết Sách & Kho Prompt',
  shortDesc:
    'Không gian tri thức chuẩn biên tập (74ch + Mục lục nổi) giúp lưu trữ và tra cứu mọi bài học đắt giá, quy trình làm sản phẩm và kho Prompt AI.',
  highlights: [
    '5 Không gian Tri thức',
    'Chế độ đọc sâu 74ch',
    'Soạn thảo Markdown trực tiếp',
    'Kết nối AI Quân sư',
  ],
  sidebar: (snapshot) => {
    const pinnedCount = snapshot.notes.filter((n) => n.pinned).length;
    const countBySpace = (space: string) =>
      snapshot.notes.filter((n) => n.space === space).length;

    return [
      {
        title: 'Tra cứu & Ghim',
        items: [
          {
            to: '/brain',
            label: 'Khám phá tất cả',
            icon: Compass,
            badge: snapshot.notes.length,
            badgeTone: 'neutral',
            end: true,
          },
          {
            to: '/brain?pinned=1',
            label: 'Đã ghim quan trọng',
            icon: Pin,
            badge: pinnedCount,
            badgeTone: 'neutral',
          },
        ],
      },
      {
        title: '5 Không gian Tri thức',
        items: [
          {
            to: '/brain/space/playbooks',
            label: 'Playbooks cá nhân',
            icon: Layers,
            badge: countBySpace('playbooks'),
            badgeTone: 'neutral',
          },
          {
            to: '/brain/space/product-ai',
            label: 'Product & AI',
            icon: Sparkles,
            badge: countBySpace('product-ai'),
            badgeTone: 'neutral',
          },
          {
            to: '/brain/space/wealth-biz',
            label: 'Tài chính & Kinh doanh',
            icon: Briefcase,
            badge: countBySpace('wealth-biz'),
            badgeTone: 'neutral',
          },
          {
            to: '/brain/space/books',
            label: 'Đúc kết Sách',
            icon: BookOpen,
            badge: countBySpace('books'),
            badgeTone: 'neutral',
          },
          {
            to: '/brain/space/prompts',
            label: 'Kho Prompt AI',
            icon: Terminal,
            badge: countBySpace('prompts'),
            badgeTone: 'neutral',
          },
        ],
      },
    ];
  },
  quickCommands: [
    {
      id: 'cmd-brain-all',
      label: 'Tom Brain · Khám phá toàn bộ tri thức',
      subtitle: 'Mở kho Playbooks, Đúc kết Sách & Kho Prompt AI',
      route: '/brain',
      keywords: ['brain', 'tri thức', 'ghi chú', 'sách', 'notes'],
    },
    {
      id: 'cmd-brain-new',
      label: 'Tom Brain · Viết đúc kết mới',
      subtitle: 'Soạn thảo bài đúc kết hoặc quy trình Markdown mới',
      route: '/brain?new=1',
      keywords: ['new note', 'viết đúc kết', 'tạo ghi chú', 'markdown'],
    },
    {
      id: 'cmd-brain-playbooks',
      label: 'Tom Brain · Mở Playbooks cá nhân',
      subtitle: 'Quy trình thực chiến làm sản phẩm & kiếm tiền',
      route: '/brain/space/playbooks',
      keywords: ['playbook', 'quy trình', 'mvp'],
    },
    {
      id: 'cmd-brain-prompts',
      label: 'Tom Brain · Mở Kho Prompt AI',
      subtitle: 'Tra cứu và sao chép nhanh các Master Prompt',
      route: '/brain/space/prompts',
      keywords: ['prompt', 'ai', 'master prompt'],
    },
  ],
  RootComponent: TomBrainApp,
});

export const freedomSimulatorManifest: TomAppManifest = defineTomApp({
  id: 'freedom-simulator',
  slug: 'freedom-simulator',
  name: 'Freedom Compound Simulator',
  tagline: 'Mô phỏng lộ trình lãi kép & các kịch bản đạt Tự do Tài chính',
  shortDesc:
    'Mini-app tương tác tính toán điểm rơi tự do tài chính dựa trên tỷ lệ tiết kiệm, lợi suất đầu tư và doanh thu Side-Projects (hỗ trợ chia sẻ Public Link).',
  category: 'Tài chính & Đầu tư',
  visibility: 'public',
  presetIcon: 'chart',
  presetColor: 'emerald',
  highlights: [
    'Quy tắc 4% (25x chi phí năm)',
    'Biểu đồ lãi kép từng năm',
    'Đòn bẩy dòng tiền Side-Project',
    'Public Guest Link an toàn',
  ],
  sidebar: () => [
    {
      title: 'Freedom Simulator',
      items: [
        {
          to: '/apps/run/freedom-simulator',
          label: 'Mô phỏng Lãi kép',
          icon: BarChart3,
          end: true,
        },
        {
          to: '/wealth',
          label: 'Mở Tom Wealth',
          icon: Wallet,
        },
        {
          to: '/studio',
          label: 'Quay về App Studio',
          icon: Layers,
        },
      ],
    },
  ],
  quickCommands: [
    {
      id: 'cmd-mini-freedom-simulator',
      label: 'Mini-App · Freedom Compound Simulator',
      subtitle: 'Tính điểm rơi Tự do Tài chính (Quy tắc 4%) & lãi kép từng năm',
      route: '/apps/run/freedom-simulator',
      keywords: ['freedom', 'compound', 'lãi kép', 'tự do tài chính', '4%'],
    },
  ],
  RootComponent: FreedomSimulatorMiniApp,
});

export const deepWorkStudioManifest: TomAppManifest = defineTomApp({
  id: 'deep-work-studio',
  slug: 'deep-work-studio',
  name: 'Deep Work Flow Timer',
  tagline: 'Đồng hồ 90 phút tập trung sâu đồng bộ thẳng với Việc Đòn Bẩy',
  shortDesc:
    'Công cụ giữ nhịp tập trung cao độ không xao nhãng, hỗ trợ chia sẻ link độc lập cho bạn bè hoặc đồng đội cùng cày dự án.',
  category: 'Đời sống & Sức khỏe',
  visibility: 'shared',
  presetIcon: 'rocket',
  presetColor: 'violet',
  highlights: [
    'Chu kỳ Ultradian 90p / 50p / 25p',
    'Vòng tiến độ SVG mượt mà',
    'Khóa chủ đích tập trung',
    'Shared Link cùng đồng đội',
  ],
  sidebar: () => [
    {
      title: 'Deep Work Studio',
      items: [
        {
          to: '/apps/run/deep-work-studio',
          label: 'Đồng hồ Tập trung',
          icon: Timer,
          end: true,
        },
        {
          to: '/compass',
          label: 'Mở Việc Đòn Bẩy',
          icon: Compass,
        },
        {
          to: '/studio',
          label: 'Quay về App Studio',
          icon: Layers,
        },
      ],
    },
  ],
  quickCommands: [
    {
      id: 'cmd-mini-deep-work',
      label: 'Mini-App · Deep Work Flow Timer',
      subtitle: 'Khởi động phiên tập trung sâu 90p / 50p / 25p',
      route: '/apps/run/deep-work-studio',
      keywords: ['deep work', 'pomodoro', 'timer', 'tập trung', '90 phút'],
    },
  ],
  RootComponent: DeepWorkStudioMiniApp,
});

export const builtInShareableApps: TomAppManifest[] = [
  freedomSimulatorManifest,
  deepWorkStudioManifest,
];

export { TomBrainApp } from './TomBrainApp';
export { FreedomSimulatorMiniApp } from './FreedomSimulatorMiniApp';
export { DeepWorkStudioMiniApp } from './DeepWorkStudioMiniApp';
export * from './spaces';
export * from './NoteEditorModal';
export * from './NoteReaderView';
