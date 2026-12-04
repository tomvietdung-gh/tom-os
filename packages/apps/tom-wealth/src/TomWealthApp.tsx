import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Shield, Sparkles } from 'lucide-react';
import { useTomStore } from '@tom-os/db';
import { PageHeader, useTomUI, type TabDefinition } from '@tom-os/ui';
import { useTomShell } from '@tom-os/app-kit';
import { NetWorthView } from './NetWorthView';
import { CashflowView } from './CashflowView';
import { InvestmentsView } from './InvestmentsView';
import { VenturesView } from './VenturesView';

type WealthRouteKey = '/wealth' | '/wealth/cashflow' | '/wealth/investments' | '/wealth/ventures';

function resolveActiveRoute(pathname: string): WealthRouteKey {
  if (pathname.startsWith('/wealth/cashflow') || pathname.endsWith('/cashflow')) {
    return '/wealth/cashflow';
  }
  if (pathname.startsWith('/wealth/investments') || pathname.endsWith('/investments')) {
    return '/wealth/investments';
  }
  if (pathname.startsWith('/wealth/ventures') || pathname.endsWith('/ventures')) {
    return '/wealth/ventures';
  }
  return '/wealth';
}

const ROUTE_HEADER_META: Record<
  WealthRouteKey,
  {
    crumb: string;
    title: string;
    subtitle: string;
    aiPrompt: string;
  }
> = {
  '/wealth': {
    crumb: 'Tài sản ròng & Tự do',
    title: 'Tom Wealth — Pháo đài Tài sản & Tự do Tài chính',
    subtitle:
      'Toàn cảnh Net Worth, Quỹ an toàn thanh khoản, Cột mốc Tự do Tài chính và cơ cấu tháp tài sản tăng trưởng lãi kép.',
    aiPrompt:
      'Phân tích bức tranh Tài sản ròng, Quỹ an toàn và tiến độ chạm Cột mốc Tự do Tài chính của tôi.',
  },
  '/wealth/cashflow': {
    crumb: 'Dòng tiền & Thu chi',
    title: 'Dòng tiền Đa kênh & Kỷ luật Tích sản',
    subtitle:
      'Theo dõi cấu trúc đa nguồn thu, kiểm soát chi tiêu chuẩn mực và duy trì tỷ lệ tiết kiệm — tái đầu tư cao mỗi tháng.',
    aiPrompt:
      'Đánh giá sức khỏe dòng tiền, tỷ lệ tiết kiệm và đề xuất cách tối ưu hóa đa nguồn thu tháng này.',
  },
  '/wealth/investments': {
    crumb: 'Danh mục Đầu tư',
    title: 'Danh mục Đầu tư & Kho Luận điểm Dài hạn',
    subtitle:
      'Đối chiếu giá vốn, hiệu suất chưa chốt, độ lệch tỷ trọng mục tiêu và giữ kỷ luật theo luận điểm đầu tư gốc.',
    aiPrompt:
      'Soát xét danh mục đầu tư hiện tại, đối chiếu tỷ trọng thực tế so với mục tiêu và gợi ý hướng DCA tiếp theo.',
  },
  '/wealth/ventures': {
    crumb: 'Dự án Kiếm tiền',
    title: 'Tom Ventures — Phòng thí nghiệm Sản phẩm & Đòn bẩy Số',
    subtitle:
      'Đo lường doanh thu định kỳ, biên lợi nhuận ròng và Giá trị Giờ công Hiệu quả (₫/giờ) của các dự án AI & Micro-SaaS.',
    aiPrompt:
      'Phân tích ROI và hiệu suất ₫/giờ của các dự án trong Tom Ventures, dự án nào nên dồn lực nhân rộng nhất?',
  },
};

export const TomWealthApp: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { data } = useTomStore();
  const { privacyMasked, togglePrivacyMask, pushToast } = useTomUI();
  const { openAiSpotlight } = useTomShell();

  const activeRoute = resolveActiveRoute(location.pathname);
  const meta = ROUTE_HEADER_META[activeRoute];

  const activeVenturesCount = useMemo(
    () => data.ventures.filter((v) => v.stage !== 'idea').length,
    [data.ventures]
  );

  const tabs = useMemo<TabDefinition[]>(
    () => [
      {
        id: '/wealth',
        label: 'Tài sản ròng & Tự do',
        count: data.accounts.length,
      },
      {
        id: '/wealth/cashflow',
        label: 'Dòng tiền & Thu chi',
        count: data.transactions.length,
      },
      {
        id: '/wealth/investments',
        label: 'Danh mục Đầu tư',
        count: data.investments.length,
      },
      {
        id: '/wealth/ventures',
        label: 'Dự án Kiếm tiền',
        count: activeVenturesCount,
      },
    ],
    [
      activeVenturesCount,
      data.accounts.length,
      data.investments.length,
      data.transactions.length,
    ]
  );

  const handleTogglePrivacy = () => {
    const nextState = !privacyMasked;
    togglePrivacyMask();
    pushToast({
      title: nextState
        ? 'Đã bật chế độ Ẩn số bảo mật (Privacy Mask)'
        : 'Đã hiển thị lại số liệu tài sản',
      description: nextState
        ? 'Mọi con số VND đã được che an toàn. Bấm vào từng số để xem nhanh 3 giây.'
        : 'Bạn có thể nhấn Alt+P bất cứ lúc nào để ẩn nhanh tại văn phòng.',
      tone: 'info',
    });
  };

  return (
    <div className="os-container" style={{ width: '100%' }}>
      <PageHeader
        breadcrumbs={['Tom’s OS', 'Tom Wealth', meta.crumb]}
        title={meta.title}
        subtitle={meta.subtitle}
        tabs={tabs}
        activeTab={activeRoute}
        onTabChange={(tabId) => navigate(tabId)}
        actions={
          <>
            <button
              type="button"
              className={privacyMasked ? 'btn btn-soft' : 'btn'}
              onClick={handleTogglePrivacy}
              aria-pressed={privacyMasked}
              title="Bật/tắt chế độ ẩn số dư nhạy cảm (Phím tắt: Alt+P)"
            >
              {privacyMasked ? <EyeOff size={15} /> : <Eye size={15} />}
              <span>{privacyMasked ? 'Đang ẩn số liệu' : 'Ẩn số bảo mật'}</span>
              <span className="os-kbd">Alt+P</span>
            </button>

            <button
              type="button"
              className="btn btn-soft"
              onClick={() => openAiSpotlight(meta.aiPrompt)}
              title="Hỏi Quân sư AI phân tích chiến lược tài sản"
            >
              <Sparkles size={15} />
              <span>AI Cố vấn Tài sản</span>
            </button>

            {privacyMasked && (
              <span className="os-badge brand" title="Chế độ Vault Protected đang kích hoạt">
                <Shield size={12} /> Vault Masked
              </span>
            )}
          </>
        }
      />

      {activeRoute === '/wealth/cashflow' && <CashflowView />}
      {activeRoute === '/wealth/investments' && <InvestmentsView />}
      {activeRoute === '/wealth/ventures' && <VenturesView />}
      {activeRoute === '/wealth' && <NetWorthView />}
    </div>
  );
};
