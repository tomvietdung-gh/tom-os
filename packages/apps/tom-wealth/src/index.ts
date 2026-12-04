import { ArrowLeftRight, PieChart, Rocket, Wallet } from 'lucide-react';
import { defineTomApp } from '@tom-os/app-kit';
import { TomWealthApp } from './TomWealthApp';

export const tomWealthManifest = defineTomApp({
  id: 'tom-wealth',
  slug: 'wealth',
  name: 'Tom Wealth',
  tagline: 'Tài sản ròng, Dòng tiền, Đầu tư & Phòng thí nghiệm Dự án',
  shortDesc:
    'Quản trị toàn diện Net Worth, Cột mốc Tự do Tài chính, Đa nguồn thu, Danh mục Đầu tư và ROI các dự án kiếm tiền kèm chế độ ẩn số bảo mật.',
  category: 'Tài chính & Đầu tư',
  visibility: 'private',
  vaultProtected: true,
  coreSuiteId: 'wealth',
  presetIcon: 'wallet',
  presetColor: 'emerald',
  highlights: [
    'Net Worth & Cột mốc Tự do',
    'Đa nguồn thu & Tỷ lệ tích sản',
    'Danh mục Đầu tư & Luận điểm',
    'Ventures ROI (₫/giờ)',
  ],
  sidebar: (snapshot) => {
    const activeVenturesCount = snapshot.ventures.filter((v) => v.stage !== 'idea').length;
    return [
      {
        title: 'Quản trị Gia sản',
        items: [
          {
            to: '/wealth',
            label: 'Tài sản ròng & Tự do',
            icon: Wallet,
            end: true,
          },
          {
            to: '/wealth/cashflow',
            label: 'Dòng tiền & Thu chi',
            icon: ArrowLeftRight,
          },
          {
            to: '/wealth/investments',
            label: 'Danh mục Đầu tư',
            icon: PieChart,
          },
          {
            to: '/wealth/ventures',
            label: 'Dự án Kiếm tiền',
            icon: Rocket,
            badge: activeVenturesCount,
            badgeTone: 'neutral',
          },
        ],
      },
    ];
  },
  quickCommands: [
    {
      id: 'cmd-wealth-overview',
      label: 'Tom Wealth: Tài sản ròng & Cột mốc Tự do',
      subtitle: 'Xem Net Worth, Quỹ an toàn và điều chỉnh mục tiêu Tự do Tài chính',
      route: '/wealth',
      keywords: ['wealth', 'net worth', 'tai san', 'tu do tai chinh', 'so du'],
    },
    {
      id: 'cmd-wealth-cashflow',
      label: 'Tom Wealth: Dòng tiền & Ghi nhận Thu chi',
      subtitle: 'Ghi nhanh thu nhập, chi tiêu, khoản DCA và xem tỷ lệ tiết kiệm',
      route: '/wealth/cashflow',
      keywords: ['cashflow', 'thu chi', 'dong tien', 'tiet kiem', 'dca'],
    },
    {
      id: 'cmd-wealth-investments',
      label: 'Tom Wealth: Danh mục Đầu tư & Luận điểm',
      subtitle: 'Đối chiếu lãi/lỗ tạm tính, tỷ trọng phân bổ và luận điểm nắm giữ',
      route: '/wealth/investments',
      keywords: ['investments', 'dau tu', 'co phieu', 'etf', 'vang', 'crypto'],
    },
    {
      id: 'cmd-wealth-ventures',
      label: 'Tom Wealth: Dự án Kiếm tiền (Tom Ventures)',
      subtitle: 'Đo lường doanh thu tháng và hiệu suất ₫/giờ các dự án Side-Project',
      route: '/wealth/ventures',
      keywords: ['ventures', 'side project', 'saas', 'du an kiem tien', 'roi'],
    },
  ],
  RootComponent: TomWealthApp,
});

export { TomWealthApp } from './TomWealthApp';
export { NetWorthView } from './NetWorthView';
export { CashflowView } from './CashflowView';
export { InvestmentsView } from './InvestmentsView';
export { VenturesView } from './VenturesView';
export default tomWealthManifest;
