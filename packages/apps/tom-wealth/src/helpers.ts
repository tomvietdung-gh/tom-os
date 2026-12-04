import type { AccountType, CashflowTx, InvestmentPosition, VentureProject } from '@tom-os/db';

export interface AccountTypeMeta {
  label: string;
  shortLabel: string;
  segmentVar: string;
  badgeClass: string;
}

export const ACCOUNT_TYPE_META: Record<AccountType, AccountTypeMeta> = {
  stocks: {
    label: 'Cổ phiếu & Chứng chỉ quỹ ETF',
    shortLabel: 'Cổ phiếu & ETF',
    segmentVar: 'var(--seg-1)',
    badgeClass: 'os-badge brand',
  },
  savings: {
    label: 'Tiền gửi & Quỹ Trái phiếu',
    shortLabel: 'Tiền gửi & Trái phiếu',
    segmentVar: 'var(--seg-2)',
    badgeClass: 'os-badge info',
  },
  gold: {
    label: 'Vàng vật chất tích sản',
    shortLabel: 'Vàng tích sản',
    segmentVar: 'var(--seg-3)',
    badgeClass: 'os-badge ok',
  },
  crypto: {
    label: 'Tài sản số (Crypto)',
    shortLabel: 'Crypto',
    segmentVar: 'var(--seg-4)',
    badgeClass: 'os-badge',
  },
  equity: {
    label: 'Cổ phần & Vốn Dự án số',
    shortLabel: 'Cổ phần Ventures',
    segmentVar: 'var(--seg-5)',
    badgeClass: 'os-badge warn',
  },
  cash: {
    label: 'Tiền mặt & Thanh khoản ngày',
    shortLabel: 'Tiền mặt',
    segmentVar: 'var(--seg-6)',
    badgeClass: 'os-badge ok',
  },
  real_estate: {
    label: 'Bất động sản tích lũy',
    shortLabel: 'Bất động sản',
    segmentVar: 'var(--seg-5)',
    badgeClass: 'os-badge info',
  },
};

export const ACCOUNT_TYPE_ORDER: AccountType[] = [
  'stocks',
  'gold',
  'savings',
  'crypto',
  'equity',
  'real_estate',
  'cash',
];

export const TX_TYPE_META: Record<
  CashflowTx['type'],
  { label: string; badgeClass: string; sign: string; colorVar: string }
> = {
  income: {
    label: 'Thu nhập',
    badgeClass: 'os-badge ok',
    sign: '+',
    colorVar: 'var(--ok-fg)',
  },
  expense: {
    label: 'Chi tiêu',
    badgeClass: 'os-badge warn',
    sign: '-',
    colorVar: 'var(--text)',
  },
  invest: {
    label: 'Đầu tư & Tích sản',
    badgeClass: 'os-badge info',
    sign: '→',
    colorVar: 'var(--info-fg)',
  },
};

export const TX_CATEGORY_PRESETS: Record<CashflowTx['type'], string[]> = {
  income: [
    'Lương & Thưởng',
    'Side-Project / SaaS',
    'Tư vấn / Deal',
    'Cổ tức & Lãi tiền gửi',
    'Thu nhập khác',
  ],
  expense: [
    'Thiết yếu & Gia đình',
    'Đầu tư Bản thân & AI',
    'Quan hệ & Đối tác',
    'Sức khỏe & Thể thao',
    'Trải nghiệm & Du lịch',
  ],
  invest: [
    'Tích sản Định kỳ (DCA)',
    'Mua Vàng tích sản',
    'Cổ phiếu & ETF',
    'Tài sản số (Crypto)',
    'Bồi đắp Quỹ dự phòng',
  ],
};

export const ASSET_CLASS_OPTIONS: InvestmentPosition['assetClass'][] = [
  'Cổ phiếu & ETF',
  'Vàng & Tích sản',
  'Quỹ mở & Tiền gửi',
  'Crypto',
];

export const ASSET_CLASS_COLOR: Record<InvestmentPosition['assetClass'], string> = {
  'Cổ phiếu & ETF': 'var(--seg-1)',
  'Vàng & Tích sản': 'var(--seg-3)',
  'Quỹ mở & Tiền gửi': 'var(--seg-2)',
  Crypto: 'var(--seg-4)',
};

export const VENTURE_STAGE_META: Record<
  VentureProject['stage'],
  { label: string; shortTag: string; badgeClass: string; stepIndex: number }
> = {
  idea: {
    label: 'Ý tưởng · Idea',
    shortTag: 'idea',
    badgeClass: 'os-badge',
    stepIndex: 1,
  },
  building: {
    label: 'Đang dựng · Building',
    shortTag: 'building',
    badgeClass: 'os-badge info',
    stepIndex: 2,
  },
  launched: {
    label: 'Đã ra mắt · Launched',
    shortTag: 'launched',
    badgeClass: 'os-badge ok',
    stepIndex: 3,
  },
  scaling: {
    label: 'Nhân rộng · Scaling',
    shortTag: 'scaling',
    badgeClass: 'os-badge brand',
    stepIndex: 4,
  },
};

export function parseVndInput(raw: string): number {
  const cleaned = raw.replace(/[^\d-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatNumericInput(val: number): string {
  if (!Number.isFinite(val) || val === 0) return '0';
  return Math.round(val).toLocaleString('vi-VN');
}

export function computeEffectiveHourlyVnd(venture: Pick<VentureProject, 'monthlyRevenueVnd' | 'monthlyCostVnd' | 'hoursInvested'>): number {
  return Math.round((venture.monthlyRevenueVnd - venture.monthlyCostVnd) / Math.max(1, venture.hoursInvested));
}

export function formatSignedVnd(amount: number, compact = false): string {
  const abs = Math.abs(amount);
  const sign = amount > 0 ? '+' : amount < 0 ? '-' : '';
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
