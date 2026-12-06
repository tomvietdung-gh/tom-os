import type { InstalledPlatformApp, TomOSDataSnapshot } from './types';

export function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentQuarterLabel(date = new Date()): string {
  const q = Math.floor(date.getMonth() / 3) + 1;
  return `Q${q}/${date.getFullYear()}`;
}

export function formatVnd(amount: number, compact = false): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1_000_000_000) {
      const val = (abs / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '');
      return `${sign}${val} tỷ ₫`;
    }
    if (abs >= 1_000_000) {
      const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '');
      return `${sign}${val} tr ₫`;
    }
  }
  return `${sign}${Math.round(abs).toLocaleString('vi-VN')} ₫`;
}

export function getDefaultPersonalApps(): InstalledPlatformApp[] {
  const today = todayIso(0);
  return [
    {
      id: 'capp-famagent',
      slug: 'famagent',
      name: 'FamAgent · Tài chính Gia đình',
      tagline: 'Sổ thu chi gia đình, kế hoạch tháng, nợ vay, hồ sơ bé & du lịch',
      shortDesc:
        'Kết nối trực tiếp FamAgent qua Tom’s OS Bridge: đồng bộ 4 theme cảm xúc, ẩn số tiền Alt+P và giữ trọn backend Supabase + AI đọc hóa đơn.',
      impactTag: 'Bridge Live · 4 Theme',
      category: 'Tài chính & Đầu tư',
      integrationLevel: 'bridge',
      url: 'https://famagent.vercel.app/money',
      visibility: 'private',
      sharedEmails: [],
      pinnedTopbar: true,
      starred: true,
      iconMode: 'preset',
      presetIcon: 'wallet',
      presetColor: 'amber',
      builtWithAI: true,
      createdAt: today,
      launchesCount: 0,
    },
    {
      id: 'capp-mtt-poker-academy',
      slug: 'mtt-poker-academy',
      name: 'MTT Poker Academy',
      tagline: 'Học No-Limit Hold’em MTT 27 ngày · Bàn luyện Bot & Máy tính EV',
      shortDesc:
        '27 bài học MTT bằng tiếng Việt, ôn tập cách quãng, 12 tình huống thực chiến, bàn luyện bot chip ảo và nhật ký sửa leak — chạy Native 0ms.',
      impactTag: '27 ngày · Native 0ms',
      category: 'Tiện ích mở rộng',
      integrationLevel: 'native',
      url: '/apps/run/mtt-poker-academy',
      visibility: 'private',
      sharedEmails: [],
      pinnedTopbar: true,
      starred: true,
      iconMode: 'preset',
      presetIcon: 'sparkles',
      presetColor: 'emerald',
      builtWithAI: true,
      createdAt: today,
      launchesCount: 0,
    },
  ];
}

/**
 * Clean personal vault with zero mock-up data.
 * Keeps only Tom's 2 integrated personal apps (FamAgent & MTT Poker Academy)
 * so Tom can onboard and populate real data cleanly from scratch.
 */
export function createCleanVaultSnapshot(): TomOSDataSnapshot {
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    profile: {
      displayName: 'Tom',
      fullName: 'Nguyễn Việt Dũng',
      title: '',
      email: 'dungnv@ikameglobal.com',
      northStar: '',
      missionStatement: '',
      freedomTargetVnd: 0,
      monthlySafeBurnVnd: 0,
      principles: [],
      onboardingCompleted: false,
    },
    checkins: [],
    goals: [],
    tasks: [],
    calendarBlocks: [],
    decisions: [],
    accounts: [],
    transactions: [],
    investments: [],
    ventures: [],
    habits: [],
    memories: [],
    bucketList: [],
    contacts: [],
    notes: [],
    customApps: getDefaultPersonalApps(),
    netWorthHistory: [],
    weeklyReviews: [],
    aiMessages: [
      {
        id: 'ai-welcome',
        role: 'assistant',
        timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        text: 'Chào **Tom**! Hệ thống đã sẵn sàng ở trạng thái sạch sẽ.\n\nBạn có thể chạy **Thiết lập nhanh (Onboarding)** để nhập mục tiêu, tài sản, thói quen, hoặc gõ thẳng câu lệnh tự nhiên ngay tại đây (VD: *"Chi 150k cà phê và nhắc mai 9h họp dự án"*).',
        sources: ['Tom Hub'],
        followUps: [
          'Nhắc ngày mai 9h làm việc sâu 90 phút',
          'Ghi chú ý tưởng: Danh sách việc ưu tiên tuần này',
        ],
      },
    ],
  };
}

export function createInitialSeedSnapshot(): TomOSDataSnapshot {
  return createCleanVaultSnapshot();
}
