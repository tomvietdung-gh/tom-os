import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Globe,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { useTomShell } from '@tom-os/app-kit';
import { formatVnd, useTomStore } from '@tom-os/db';
import { KpiStrip, PageHeader } from '@tom-os/ui';

interface SimulatorParams {
  initialCapitalM: number; // triệu VND
  monthlySavingsM: number; // triệu VND / tháng
  monthlySideProjectM: number; // triệu VND / tháng
  annualReturnPct: number; // % / năm
  monthlyFreedomBurnM: number; // triệu VND / tháng
}

interface YearlyProjectionRow {
  yearIndex: number;
  calendarYear: number;
  principalVnd: number;
  compoundGainVnd: number;
  totalVnd: number;
  withoutSideProjectVnd: number;
  freedomProgressPct: number;
  reachedFreedom: boolean;
  isCrossoverYear: boolean;
}

const DEFAULT_PARAMS: SimulatorParams = {
  initialCapitalM: 500,
  monthlySavingsM: 20,
  monthlySideProjectM: 10,
  annualReturnPct: 15,
  monthlyFreedomBurnM: 35,
};

const SCENARIO_PRESETS: { id: string; label: string; desc: string; params: SimulatorParams }[] = [
  {
    id: 'steady',
    label: 'Tích sản Kỷ luật',
    desc: 'Vốn 250tr · DCA 15tr/tháng · Lãi 12%/năm',
    params: {
      initialCapitalM: 250,
      monthlySavingsM: 15,
      monthlySideProjectM: 5,
      annualReturnPct: 12,
      monthlyFreedomBurnM: 28,
    },
  },
  {
    id: 'builder',
    label: 'Product Builder Tăng tốc',
    desc: 'Vốn 500tr · DCA 20tr + Side-Project 10tr · 15%/năm',
    params: DEFAULT_PARAMS,
  },
  {
    id: 'indie',
    label: 'Indie SaaS Đột phá',
    desc: 'Vốn 1.5 tỷ · DCA 30tr + SaaS 40tr · 16%/năm',
    params: {
      initialCapitalM: 1500,
      monthlySavingsM: 30,
      monthlySideProjectM: 40,
      annualReturnPct: 16,
      monthlyFreedomBurnM: 50,
    },
  },
];

/**
 * Rendered ONLY when `isGuestMode === false` so guest routes (`/s/freedom-simulator`)
 * never touch or subscribe to Tom's private financial vault.
 */
const OwnerWealthPresetButton: React.FC<{
  onApplyOwnerNumbers: (params: SimulatorParams) => void;
}> = ({ onApplyOwnerNumbers }) => {
  const { data, wealthMetrics } = useTomStore();
  const [applied, setApplied] = useState(false);

  const handleLoad = () => {
    const netWorthM = Math.max(0, Math.round(wealthMetrics.netWorthVnd / 1_000_000));
    const monthlyInvestM = Math.max(
      5,
      Math.round(
        (wealthMetrics.monthInvestedVnd > 0
          ? wealthMetrics.monthInvestedVnd
          : Math.max(0, wealthMetrics.monthIncomeVnd - wealthMetrics.monthExpenseVnd)) / 1_000_000
      )
    );
    const venturesNetM = Math.max(0, Math.round(wealthMetrics.venturesMonthlyNetVnd / 1_000_000));
    const safeBurnM = Math.max(10, Math.round(data.profile.monthlySafeBurnVnd / 1_000_000));

    onApplyOwnerNumbers({
      initialCapitalM: netWorthM,
      monthlySavingsM: monthlyInvestM,
      monthlySideProjectM: venturesNetM,
      annualReturnPct: 15,
      monthlyFreedomBurnM: safeBurnM,
    });
    setApplied(true);
    window.setTimeout(() => setApplied(false), 2000);
  };

  return (
    <button type="button" className="btn btn-soft" onClick={handleLoad}>
      {applied ? <Check size={14} /> : <Wallet size={14} />}
      <span>{applied ? 'Đã nạp từ Tom Wealth' : 'Nạp thông số từ Tom Wealth'}</span>
    </button>
  );
};

export const FreedomSimulatorMiniApp: React.FC = () => {
  const { isGuestMode, openAiSpotlight } = useTomShell();

  const [params, setParams] = useState<SimulatorParams>(DEFAULT_PARAMS);
  const [horizonYears, setHorizonYears] = useState<number>(20);
  const [inspectedYearIdx, setInspectedYearIdx] = useState<number | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const baseCalendarYear = new Date().getFullYear();

  const updateParam = <K extends keyof SimulatorParams>(key: K, value: number) => {
    const safeVal = Number.isFinite(value) ? Math.max(0, value) : 0;
    setParams((prev) => ({ ...prev, [key]: safeVal }));
  };

  const simulation = useMemo(() => {
    const initialCapitalVnd = params.initialCapitalM * 1_000_000;
    const monthlySavingsVnd = params.monthlySavingsM * 1_000_000;
    const monthlySideVnd = params.monthlySideProjectM * 1_000_000;
    const totalMonthlyInvestVnd = monthlySavingsVnd + monthlySideVnd;

    const monthlyBurnVnd = Math.max(1_000_000, params.monthlyFreedomBurnM * 1_000_000);
    const annualBurnVnd = monthlyBurnVnd * 12;
    // 4% Safe Withdrawal Rule => 25x annual expenses
    const freedomTargetVnd = annualBurnVnd * 25;

    const monthlyRate = params.annualReturnPct / 100 / 12;
    const maxSimMonths = Math.max(horizonYears * 12, 480); // simulate up to 40 years to find exact milestone

    let balanceWithSide = initialCapitalVnd;
    let balanceWithoutSide = initialCapitalVnd;

    let milestoneMonthWithSide: number | null =
      initialCapitalVnd >= freedomTargetVnd ? 0 : null;
    let milestoneMonthWithoutSide: number | null =
      initialCapitalVnd >= freedomTargetVnd ? 0 : null;

    const rows: YearlyProjectionRow[] = [];
    let markedCrossover = initialCapitalVnd >= freedomTargetVnd;

    for (let m = 1; m <= maxSimMonths; m++) {
      balanceWithSide = balanceWithSide * (1 + monthlyRate) + totalMonthlyInvestVnd;
      balanceWithoutSide = balanceWithoutSide * (1 + monthlyRate) + monthlySavingsVnd;

      if (milestoneMonthWithSide === null && balanceWithSide >= freedomTargetVnd) {
        milestoneMonthWithSide = m;
      }
      if (milestoneMonthWithoutSide === null && balanceWithoutSide >= freedomTargetVnd) {
        milestoneMonthWithoutSide = m;
      }

      if (m % 12 === 0) {
        const yearIdx = m / 12;
        if (yearIdx <= horizonYears) {
          const principalVnd = initialCapitalVnd + totalMonthlyInvestVnd * m;
          const totalVnd = Math.round(balanceWithSide);
          const compoundGainVnd = Math.max(0, totalVnd - principalVnd);
          const reached = totalVnd >= freedomTargetVnd;
          const isCrossover = reached && !markedCrossover;
          if (isCrossover) {
            markedCrossover = true;
          }

          rows.push({
            yearIndex: yearIdx,
            calendarYear: baseCalendarYear + yearIdx,
            principalVnd,
            compoundGainVnd,
            totalVnd,
            withoutSideProjectVnd: Math.round(balanceWithoutSide),
            freedomProgressPct:
              Math.round((totalVnd / Math.max(1, freedomTargetVnd)) * 1000) / 10,
            reachedFreedom: reached,
            isCrossoverYear: isCrossover,
          });
        }
      }
    }

    const yearsSavedBySideProject =
      milestoneMonthWithSide !== null &&
      milestoneMonthWithoutSide !== null &&
      milestoneMonthWithoutSide > milestoneMonthWithSide
        ? Math.round(((milestoneMonthWithoutSide - milestoneMonthWithSide) / 12) * 10) / 10
        : milestoneMonthWithSide !== null && milestoneMonthWithoutSide === null
          ? Math.max(1, Math.round((40 - milestoneMonthWithSide / 12) * 10) / 10)
          : 0;

    return {
      initialCapitalVnd,
      totalMonthlyInvestVnd,
      monthlyBurnVnd,
      annualBurnVnd,
      freedomTargetVnd,
      milestoneMonthWithSide,
      milestoneMonthWithoutSide,
      yearsSavedBySideProject,
      rows,
    };
  }, [params, horizonYears, baseCalendarYear]);

  const finalRow = simulation.rows[simulation.rows.length - 1];
  const activeInspectRow =
    (inspectedYearIdx !== null
      ? simulation.rows.find((r) => r.yearIndex === inspectedYearIdx)
      : null) ??
    simulation.rows.find((r) => r.isCrossoverYear) ??
    finalRow;

  const milestoneSummary = useMemo(() => {
    const m = simulation.milestoneMonthWithSide;
    if (m === null) {
      return {
        headline: '> 40 năm',
        sub: 'Hãy tăng mức tích sản hoặc lợi suất kép để rút ngắn lộ trình',
        crossoverYear: null as number | null,
      };
    }
    if (m === 0) {
      return {
        headline: 'Đã đạt ngay hôm nay!',
        sub: `Vốn ban đầu đã vượt mốc 25x chi phí năm (${baseCalendarYear})`,
        crossoverYear: baseCalendarYear,
      };
    }
    const yearsFloat = (m / 12).toFixed(1).replace(/\.0$/, '');
    const targetCalendarYear = baseCalendarYear + Math.ceil(m / 12);
    return {
      headline: `${yearsFloat} năm · Năm ${targetCalendarYear}`,
      sub:
        simulation.yearsSavedBySideProject > 0
          ? `Nhanh hơn ${simulation.yearsSavedBySideProject} năm nhờ dòng tiền Side-Project`
          : `Đạt cột mốc 100% Quy tắc 4% vào khoảng tháng thứ ${m}`,
      crossoverYear: targetCalendarYear,
    };
  }, [simulation.milestoneMonthWithSide, simulation.yearsSavedBySideProject, baseCalendarYear]);

  const chartMaxVnd = useMemo(() => {
    const maxRowTotal = simulation.rows.reduce((max, r) => Math.max(max, r.totalVnd), 0);
    return Math.max(maxRowTotal, simulation.freedomTargetVnd * 1.08, 1);
  }, [simulation.rows, simulation.freedomTargetVnd]);

  const targetLineBottomPct = Math.min(
    96,
    Math.max(4, (simulation.freedomTargetVnd / chartMaxVnd) * 100)
  );

  const compoundSharePct =
    finalRow && finalRow.totalVnd > 0
      ? Math.round((finalRow.compoundGainVnd / finalRow.totalVnd) * 100)
      : 0;

  const handleCopyPublicLink = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/s/freedom-simulator`
        : '/s/freedom-simulator';
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2200);
    } catch {
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2200);
    }
  };

  return (
    <div className="os-container">
      <PageHeader
        breadcrumbs={
          isGuestMode
            ? ['Tom’s OS · Public Mini-App', 'Freedom Compound Simulator']
            : ['Tom’s OS', 'App Studio', 'Freedom Compound Simulator']
        }
        title="Freedom Compound Simulator"
        subtitle="Mô phỏng lộ trình Lãi kép & tính chính xác điểm rơi Tự do Tài chính theo Quy tắc 4% (25x chi phí sống hàng năm)."
        actions={
          <>
            {isGuestMode ? (
              <span className="os-badge ok" style={{ height: 32, padding: '0 12px' }}>
                <Globe size={13} /> Chế độ Khách mời Độc lập · 100% Riêng tư trên trình duyệt
              </span>
            ) : (
              <>
                <OwnerWealthPresetButton onApplyOwnerNumbers={setParams} />
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleCopyPublicLink()}
                >
                  {copiedShareLink ? <Check size={14} /> : <Share2 size={14} />}
                  <span>{copiedShareLink ? 'Đã chép link /s/freedom-simulator' : 'Chia sẻ Public Link'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    openAiSpotlight(
                      `Dựa trên kịch bản mô phỏng Tự do Tài chính: Vốn đầu kỳ ${params.initialCapitalM} triệu, tích sản ${params.monthlySavingsM} triệu/tháng, Side-Project ${params.monthlySideProjectM} triệu/tháng, lợi suất ${params.annualReturnPct}%/năm, mục tiêu 4% rule là ${formatVnd(simulation.freedomTargetVnd, true)} (${milestoneSummary.headline}). Hãy đề xuất 3 chiến lược đòn bẩy giúp tôi rút ngắn thêm 2 năm!`
                    )
                  }
                >
                  <Sparkles size={14} />
                  <span>Phân tích cùng AI Quân sư</span>
                </button>
              </>
            )}
          </>
        }
      />

      <KpiStrip
        items={[
          {
            label: 'Cột mốc Tự do (Quy tắc 4%)',
            value: formatVnd(simulation.freedomTargetVnd, true),
            sub: `25x chi phí năm (${formatVnd(simulation.monthlyBurnVnd, true)}/tháng)`,
            badge: <span className="os-badge brand">4% Rule</span>,
          },
          {
            label: 'Điểm rơi Tự do Tài chính',
            value: milestoneSummary.headline,
            sub: milestoneSummary.sub,
            badge: (
              <span className={`os-badge ${simulation.milestoneMonthWithSide !== null ? 'ok' : 'warn'}`}>
                {simulation.milestoneMonthWithSide !== null ? 'Khả thi' : 'Cần tối ưu'}
              </span>
            ),
          },
          {
            label: `Tổng tài sản sau ${horizonYears} năm`,
            value: finalRow ? formatVnd(finalRow.totalVnd, true) : '0 ₫',
            sub: finalRow
              ? `Gấp ${(finalRow.totalVnd / Math.max(1, finalRow.principalVnd)).toFixed(1)}x tổng vốn tự đóng góp`
              : '',
          },
          {
            label: `Lãi kép tự sinh (${horizonYears} năm)`,
            value: finalRow ? formatVnd(finalRow.compoundGainVnd, true) : '0 ₫',
            sub: `Chiếm ${compoundSharePct}% tổng quy mô tài sản ròng`,
            badge: <span className="os-badge ok">Lãi mẹ đẻ lãi con</span>,
          },
        ]}
      />

      {/* Quick Scenario Presets */}
      <div
        className="os-card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>
            Kịch bản mẫu nhanh:
          </span>
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="os-chip"
              title={preset.desc}
              onClick={() => setParams(preset.params)}
            >
              <Zap size={12} style={{ color: 'var(--primary)' }} />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => {
            setParams(DEFAULT_PARAMS);
            setHorizonYears(20);
            setInspectedYearIdx(null);
          }}
        >
          <RotateCcw size={13} /> Đặt lại mặc định
        </button>
      </div>

      {/* Main Interactive Simulator Grid: Left Controls, Right Live Projection Chart */}
      <div className="os-asymmetric">
        {/* Left: Interactive Sliders & Numeric Inputs */}
        <section className="os-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="os-card-head" style={{ marginBottom: 0 }}>
            <h2 className="os-card-title">
              <TrendingUp size={17} style={{ color: 'var(--primary)' }} />
              <span>Tham số Dòng tiền & Lãi kép</span>
            </h2>
            <span className="os-badge tabular">
              Tổng nạp: {formatVnd(simulation.totalMonthlyInvestVnd, true)}/tháng
            </span>
          </div>

          {/* 1. Initial Capital */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="os-field-label" htmlFor="sim-initial" style={{ margin: 0 }}>
                1. Vốn đầu tư ban đầu (triệu ₫)
              </label>
              <span className="tabular" style={{ fontWeight: 700, color: 'var(--primary-text)' }}>
                {formatVnd(params.initialCapitalM * 1_000_000, true)}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10, alignItems: 'center' }}>
              <input
                id="sim-initial"
                type="range"
                min={0}
                max={10000}
                step={50}
                value={Math.min(10000, params.initialCapitalM)}
                onChange={(e) => updateParam('initialCapitalM', Number(e.target.value))}
                style={{ accentColor: 'var(--primary)', width: '100%' }}
              />
              <input
                type="number"
                className="os-input tabular"
                min={0}
                step={50}
                value={params.initialCapitalM}
                onChange={(e) => updateParam('initialCapitalM', Number(e.target.value))}
                aria-label="Vốn ban đầu theo triệu đồng"
              />
            </div>
          </div>

          {/* 2. Monthly Savings */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="os-field-label" htmlFor="sim-savings" style={{ margin: 0 }}>
                2. Tiết kiệm đầu tư mỗi tháng (triệu ₫)
              </label>
              <span className="tabular" style={{ fontWeight: 700, color: 'var(--text)' }}>
                {formatVnd(params.monthlySavingsM * 1_000_000, true)}/tháng
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10, alignItems: 'center' }}>
              <input
                id="sim-savings"
                type="range"
                min={0}
                max={150}
                step={1}
                value={Math.min(150, params.monthlySavingsM)}
                onChange={(e) => updateParam('monthlySavingsM', Number(e.target.value))}
                style={{ accentColor: 'var(--primary)', width: '100%' }}
              />
              <input
                type="number"
                className="os-input tabular"
                min={0}
                step={1}
                value={params.monthlySavingsM}
                onChange={(e) => updateParam('monthlySavingsM', Number(e.target.value))}
                aria-label="Tiết kiệm mỗi tháng theo triệu đồng"
              />
            </div>
          </div>

          {/* 3. Side-Project Monthly Revenue Reinvested */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="os-field-label" htmlFor="sim-side" style={{ margin: 0 }}>
                3. Doanh thu thêm từ Side-Project tái đầu tư (triệu ₫)
              </label>
              <span className="tabular" style={{ fontWeight: 700, color: 'var(--seg-3)' }}>
                +{formatVnd(params.monthlySideProjectM * 1_000_000, true)}/tháng
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10, alignItems: 'center' }}>
              <input
                id="sim-side"
                type="range"
                min={0}
                max={150}
                step={1}
                value={Math.min(150, params.monthlySideProjectM)}
                onChange={(e) => updateParam('monthlySideProjectM', Number(e.target.value))}
                style={{ accentColor: 'var(--seg-3)', width: '100%' }}
              />
              <input
                type="number"
                className="os-input tabular"
                min={0}
                step={1}
                value={params.monthlySideProjectM}
                onChange={(e) => updateParam('monthlySideProjectM', Number(e.target.value))}
                aria-label="Doanh thu Side-Project mỗi tháng theo triệu đồng"
              />
            </div>
          </div>

          {/* 4. Compound Annual Return % */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="os-field-label" htmlFor="sim-rate" style={{ margin: 0 }}>
                4. Lợi suất kép kỳ vọng (%/năm)
              </label>
              <span className="tabular" style={{ fontWeight: 700, color: 'var(--primary-text)' }}>
                {params.annualReturnPct}% / năm
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10, alignItems: 'center' }}>
              <input
                id="sim-rate"
                type="range"
                min={4}
                max={30}
                step={0.5}
                value={Math.min(30, params.annualReturnPct)}
                onChange={(e) => updateParam('annualReturnPct', Number(e.target.value))}
                style={{ accentColor: 'var(--primary)', width: '100%' }}
              />
              <input
                type="number"
                className="os-input tabular"
                min={0}
                max={60}
                step={0.5}
                value={params.annualReturnPct}
                onChange={(e) => updateParam('annualReturnPct', Number(e.target.value))}
                aria-label="Lợi suất kép phần trăm mỗi năm"
              />
            </div>
          </div>

          {/* 5. Desired Freedom Monthly Burn (4% Rule = 25x Annual) */}
          <div
            style={{
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="os-field-label" htmlFor="sim-burn" style={{ margin: 0 }}>
                5. Chi phí sống mong muốn khi tự do (triệu ₫/tháng)
              </label>
              <span className="tabular" style={{ fontWeight: 700, color: 'var(--text)' }}>
                {formatVnd(params.monthlyFreedomBurnM * 1_000_000, true)}/tháng
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10, alignItems: 'center' }}>
              <input
                id="sim-burn"
                type="range"
                min={10}
                max={150}
                step={1}
                value={Math.min(150, params.monthlyFreedomBurnM)}
                onChange={(e) => updateParam('monthlyFreedomBurnM', Number(e.target.value))}
                style={{ accentColor: 'var(--primary)', width: '100%' }}
              />
              <input
                type="number"
                className="os-input tabular"
                min={5}
                step={1}
                value={params.monthlyFreedomBurnM}
                onChange={(e) => updateParam('monthlyFreedomBurnM', Number(e.target.value))}
                aria-label="Chi phí sống mong muốn mỗi tháng theo triệu đồng"
              />
            </div>
            <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)' }}>
              Quy tắc 4% an toàn: Chi tiêu năm{' '}
              <strong className="tabular">{formatVnd(simulation.annualBurnVnd, true)}</strong> × 25 ={' '}
              <strong className="tabular" style={{ color: 'var(--primary-text)' }}>
                {formatVnd(simulation.freedomTargetVnd, true)}
              </strong>{' '}
              tài sản sinh lời ròng.
            </div>
          </div>
        </section>

        {/* Right: Milestone Callout + Live Year-by-Year CSS/SVG Stacked Bar Chart */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Exact Milestone Readout Banner */}
          <div className="os-card spotlight" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--primary-text)' }}>
                  <Target size={14} /> ĐIỂM RƠI TỰ DO TÀI CHÍNH DỰ KIẾN
                </div>
                <div className="tabular" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', marginTop: 4 }}>
                  {milestoneSummary.headline}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 3 }}>
                  {milestoneSummary.sub}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {[10, 15, 20, 25, 30].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    className={`btn btn-sm ${horizonYears === yr ? 'btn-primary' : ''}`}
                    onClick={() => {
                      setHorizonYears(yr);
                      setInspectedYearIdx(null);
                    }}
                  >
                    {yr} năm
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Year-by-Year Stacked Bar Chart Card */}
          <div className="os-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <h3 className="os-card-title" style={{ fontSize: 15 }}>
                <BarChart3 size={16} style={{ color: 'var(--seg-3)' }} />
                <span>Biểu đồ Phóng chiếu Lãi kép Từng năm</span>
              </h3>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: 'var(--muted)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--seg-1)', display: 'inline-block' }} />
                  Vốn gốc tích lũy
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--seg-3)', display: 'inline-block' }} />
                  Lãi kép sinh sôi
                </span>
              </div>
            </div>

            {/* Interactive Selected Year Inspector */}
            {activeInspectRow && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface-2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  fontSize: 12.5,
                }}
              >
                <div>
                  <strong className="tabular" style={{ color: 'var(--text)' }}>
                    Năm {activeInspectRow.calendarYear} (Năm thứ {activeInspectRow.yearIndex}):
                  </strong>{' '}
                  <span className="tabular" style={{ fontWeight: 700, color: 'var(--primary-text)' }}>
                    {formatVnd(activeInspectRow.totalVnd, true)}
                  </span>
                </div>
                <div className="tabular" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', color: 'var(--text-2)' }}>
                  <span>Vốn góp: {formatVnd(activeInspectRow.principalVnd, true)}</span>
                  <span style={{ color: 'var(--seg-3)', fontWeight: 600 }}>
                    +Lãi kép: {formatVnd(activeInspectRow.compoundGainVnd, true)}
                  </span>
                  <span className="os-badge ok">{activeInspectRow.freedomProgressPct}% mục tiêu</span>
                </div>
              </div>
            )}

            {/* Pure Clean CSS/SVG Stacked Bar Chart */}
            <div
              style={{
                position: 'relative',
                height: 248,
                paddingTop: 22,
                paddingBottom: 26,
                borderBottom: '1px solid var(--border-strong)',
              }}
            >
              {/* 4% Freedom Target Dashed Line */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: `calc(26px + (100% - 48px) * ${targetLineBottomPct / 100})`,
                  borderTop: '1.5px dashed var(--seg-3)',
                  pointerEvents: 'none',
                  zIndex: 2,
                }}
              >
                <span
                  className="tabular"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: -20,
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: 'var(--ok-bg)',
                    color: 'var(--ok-fg)',
                  }}
                >
                  Mốc 4% Rule: {formatVnd(simulation.freedomTargetVnd, true)}
                </span>
              </div>

              <div
                style={{
                  height: '100%',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${simulation.rows.length}, minmax(0, 1fr))`,
                  gap: horizonYears > 20 ? 3 : 6,
                  alignItems: 'end',
                }}
              >
                {simulation.rows.map((row) => {
                  const totalHeightPct = Math.max(2, (row.totalVnd / chartMaxVnd) * 100);
                  const principalRatio =
                    row.totalVnd > 0 ? Math.min(100, (row.principalVnd / row.totalVnd) * 100) : 100;
                  const gainRatio = Math.max(0, 100 - principalRatio);
                  const isInspected = activeInspectRow?.yearIndex === row.yearIndex;
                  const showYearTick =
                    horizonYears <= 15 ||
                    row.yearIndex === 1 ||
                    row.yearIndex % 5 === 0 ||
                    row.isCrossoverYear;

                  return (
                    <div
                      key={row.yearIndex}
                      onMouseEnter={() => setInspectedYearIdx(row.yearIndex)}
                      onClick={() => setInspectedYearIdx(row.yearIndex)}
                      style={{
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        position: 'relative',
                        cursor: 'pointer',
                      }}
                      title={`Năm ${row.calendarYear}: ${formatVnd(row.totalVnd, true)}`}
                    >
                      {row.isCrossoverYear && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: 'var(--seg-3)',
                            marginBottom: 2,
                            lineHeight: 1,
                          }}
                        >
                          ★
                        </span>
                      )}

                      <div
                        style={{
                          width: '100%',
                          height: `${totalHeightPct}%`,
                          borderRadius: '5px 5px 2px 2px',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-end',
                          outline: isInspected ? '2px solid var(--text)' : 'none',
                          outlineOffset: 1,
                          opacity: isInspected ? 1 : 0.9,
                          transition: 'height 0.2s ease, opacity 0.15s ease',
                        }}
                      >
                        <div
                          style={{
                            height: `${gainRatio}%`,
                            background: 'var(--seg-3)',
                            width: '100%',
                          }}
                        />
                        <div
                          style={{
                            height: `${principalRatio}%`,
                            background: 'var(--seg-1)',
                            width: '100%',
                          }}
                        />
                      </div>

                      {showYearTick && (
                        <span
                          className="tabular"
                          style={{
                            position: 'absolute',
                            bottom: -21,
                            fontSize: 10.5,
                            fontWeight: row.isCrossoverYear ? 700 : 500,
                            color: row.isCrossoverYear ? 'var(--seg-3)' : 'var(--muted)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          &apos;{String(row.calendarYear).slice(-2)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Detailed Year-by-Year Projection Table */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <h2 className="os-card-title" style={{ fontSize: 16 }}>
            Bảng chi tiết Lộ trình Tích sản & Điểm bùng nổ Lãi kép
          </h2>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            So sánh tốc độ có và không có dòng tiền Side-Project
          </span>
        </div>

        <div className="os-table-wrap">
          <table className="os-table tabular">
            <thead>
              <tr>
                <th>Cột mốc năm</th>
                <th>Tổng vốn đã góp</th>
                <th>Lãi kép tự sinh</th>
                <th>Tổng tài sản ròng</th>
                <th>Nếu không có Side-Project</th>
                <th>Tiến độ Tự do (4% Rule)</th>
              </tr>
            </thead>
            <tbody>
              {simulation.rows
                .filter(
                  (r) =>
                    horizonYears <= 15 ||
                    r.yearIndex <= 5 ||
                    r.yearIndex % 2 === 0 ||
                    r.isCrossoverYear ||
                    r.yearIndex === horizonYears
                )
                .map((row) => (
                  <tr
                    key={row.yearIndex}
                    style={
                      row.isCrossoverYear
                        ? { background: 'var(--primary-light)' }
                        : undefined
                    }
                  >
                    <td style={{ fontWeight: 600 }}>
                      Năm {row.calendarYear}{' '}
                      <span style={{ color: 'var(--muted)', fontWeight: 400 }}>
                        (Năm {row.yearIndex})
                      </span>
                    </td>
                    <td>{formatVnd(row.principalVnd, true)}</td>
                    <td style={{ color: 'var(--seg-3)', fontWeight: 600 }}>
                      +{formatVnd(row.compoundGainVnd, true)}
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--text)' }}>
                      {formatVnd(row.totalVnd, true)}
                    </td>
                    <td style={{ color: 'var(--muted)' }}>
                      {formatVnd(row.withoutSideProjectVnd, true)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600, minWidth: 48 }}>
                          {row.freedomProgressPct}%
                        </span>
                        {row.isCrossoverYear ? (
                          <span className="os-badge ok">★ Chạm mốc Tự do 4%</span>
                        ) : row.reachedFreedom ? (
                          <span className="os-badge ok">Tự do bền vững</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
