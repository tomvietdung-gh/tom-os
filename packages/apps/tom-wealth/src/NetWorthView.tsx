import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Edit3,
  Layers,
  Plus,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { formatVnd, useTomStore, type AccountType, type WealthAccount } from '@tom-os/db';
import { EmptyState, KpiStrip, Modal, PrivacyValue, TrendLineChart, useTomUI } from '@tom-os/ui';
import {
  ACCOUNT_TYPE_META,
  ACCOUNT_TYPE_ORDER,
  formatNumericInput,
  parseVndInput,
} from './helpers';

type AccountFilter = 'all' | 'liquid' | 'long_term';

export const NetWorthView: React.FC = () => {
  const {
    data,
    wealthMetrics,
    updateProfile,
    addAccount,
    updateAccountBalance,
    deleteAccount,
    restoreAccount,
  } = useTomStore();
  const { privacyMasked, pushToast } = useTomUI();

  // Filter & Inline Balance Edit
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editingBalanceStr, setEditingBalanceStr] = useState<string>('');

  // Freedom Target & Safe Burn Modal
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [freedomTargetStr, setFreedomTargetStr] = useState('');
  const [safeBurnStr, setSafeBurnStr] = useState('');

  // Add Account Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('stocks');
  const [accInstitution, setAccInstitution] = useState('');
  const [accBalanceStr, setAccBalanceStr] = useState('50.000.000');
  const [accReturnStr, setAccReturnStr] = useState('12');
  const [accLiquid, setAccLiquid] = useState(true);

  const allocationSegments = useMemo(() => {
    const total = Math.max(1, wealthMetrics.netWorthVnd);
    const byType = new Map<AccountType, { totalVnd: number; count: number }>();

    data.accounts.forEach((acc) => {
      const prev = byType.get(acc.type) ?? { totalVnd: 0, count: 0 };
      byType.set(acc.type, {
        totalVnd: prev.totalVnd + acc.balanceVnd,
        count: prev.count + 1,
      });
    });

    const sortedTypes = Array.from(byType.entries())
      .filter(([, entry]) => entry.totalVnd > 0)
      .sort((a, b) => b[1].totalVnd - a[1].totalVnd);

    return sortedTypes.map(([type, entry], idx) => {
      const pct = Math.round((entry.totalVnd / total) * 1000) / 10;
      const segIndex = (idx % 6) + 1;
      return {
        type,
        label: ACCOUNT_TYPE_META[type].shortLabel,
        fullLabel: ACCOUNT_TYPE_META[type].label,
        totalVnd: entry.totalVnd,
        count: entry.count,
        pct,
        colorVar: `var(--seg-${segIndex})`,
      };
    });
  }, [data.accounts, wealthMetrics.netWorthVnd]);

  const weightedExpectedReturnPct = useMemo(() => {
    if (wealthMetrics.netWorthVnd <= 0) return 0;
    const weightedSum = data.accounts.reduce(
      (sum, acc) => sum + acc.balanceVnd * acc.returnPct,
      0
    );
    return Math.round((weightedSum / wealthMetrics.netWorthVnd) * 10) / 10;
  }, [data.accounts, wealthMetrics.netWorthVnd]);

  const filteredAccounts = useMemo(() => {
    const base = [...data.accounts].sort((a, b) => b.balanceVnd - a.balanceVnd);
    if (accountFilter === 'liquid') return base.filter((a) => a.liquid);
    if (accountFilter === 'long_term') return base.filter((a) => !a.liquid);
    return base;
  }, [accountFilter, data.accounts]);

  const liquidSharePct =
    wealthMetrics.netWorthVnd > 0
      ? Math.round((wealthMetrics.liquidAssetsVnd / wealthMetrics.netWorthVnd) * 100)
      : 0;

  const burnCoveragePct =
    data.profile.monthlySafeBurnVnd > 0
      ? Math.round((wealthMetrics.venturesMonthlyNetVnd / data.profile.monthlySafeBurnVnd) * 100)
      : 0;

  const remainingToFreedomVnd = Math.max(
    0,
    data.profile.freedomTargetVnd - wealthMetrics.netWorthVnd
  );

  const passiveSwrMonthlyVnd = Math.round((wealthMetrics.netWorthVnd * 0.04) / 12);

  const openTargetModal = () => {
    setFreedomTargetStr(formatNumericInput(data.profile.freedomTargetVnd));
    setSafeBurnStr(formatNumericInput(data.profile.monthlySafeBurnVnd));
    setTargetModalOpen(true);
  };

  const handleSaveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    const nextTarget = Math.max(100_000_000, parseVndInput(freedomTargetStr));
    const nextBurn = Math.max(1_000_000, parseVndInput(safeBurnStr));
    updateProfile({
      freedomTargetVnd: nextTarget,
      monthlySafeBurnVnd: nextBurn,
    });
    setTargetModalOpen(false);
    pushToast({
      title: 'Đã cập nhật Cột mốc Tự do Tài chính',
      description: 'Mọi tỷ lệ hoàn thành & Quỹ an toàn đã tự động tính toán lại.',
      tone: 'ok',
    });
  };

  const startInlineEdit = (acc: WealthAccount) => {
    setEditingAccId(acc.id);
    setEditingBalanceStr(formatNumericInput(acc.balanceVnd));
  };

  const commitInlineEdit = (acc: WealthAccount) => {
    const nextBalance = Math.max(0, parseVndInput(editingBalanceStr));
    updateAccountBalance(acc.id, nextBalance);
    setEditingAccId(null);
    pushToast({
      title: `Đã cập nhật số dư "${acc.name}"`,
      description: 'Tổng tài sản ròng và tỷ trọng phân bổ đã được đồng bộ tức thì.',
      tone: 'ok',
    });
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = accName.trim();
    if (!trimmedName) return;
    const balanceVnd = Math.max(0, parseVndInput(accBalanceStr));
    const returnPct = Number.isFinite(Number(accReturnStr)) ? Number(accReturnStr) : 0;

    addAccount({
      name: trimmedName,
      type: accType,
      institution: accInstitution.trim() || 'Danh mục Cá nhân',
      balanceVnd,
      returnPct,
      liquid: accLiquid,
    });

    setAccName('');
    setAccInstitution('');
    setAccBalanceStr('50.000.000');
    setAccReturnStr('12');
    setAccLiquid(true);
    setAddModalOpen(false);

    pushToast({
      title: 'Đã thêm tài khoản tài sản mới',
      description: `"${trimmedName}" đã được cộng vào tháp tài sản ròng.`,
      tone: 'ok',
    });
  };

  const handleDeleteAccount = (acc: WealthAccount) => {
    deleteAccount(acc.id);
    if (editingAccId === acc.id) setEditingAccId(null);
    pushToast({
      title: 'Đã xóa tài khoản khỏi danh mục',
      description: acc.name,
      tone: 'info',
      actionLabel: 'Hoàn tác',
      onAction: () => restoreAccount(acc),
    });
  };

  const trendPoints = useMemo(
    () =>
      (data.netWorthHistory ?? []).map((p) => ({
        label: p.date.slice(5),
        value: p.netWorthVnd,
        formattedValue: privacyMasked ? '•••••• ₫' : formatVnd(p.netWorthVnd, true),
      })),
    [data.netWorthHistory, privacyMasked]
  );

  return (
    <>
      {/* 1. 4-Cell KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Tổng Tài sản ròng',
            value: <PrivacyValue amountVnd={wealthMetrics.netWorthVnd} compact />,
            badge: (
              <span className="os-badge ok tabular">
                {wealthMetrics.freedomProgressPct}% Tự do
              </span>
            ),
            sub: (
              <span>
                Chi tiết: <PrivacyValue amountVnd={wealthMetrics.netWorthVnd} /> ·{' '}
                {data.accounts.length} tài khoản
              </span>
            ),
          },
          {
            label: 'Thanh khoản sẵn sàng',
            value: <PrivacyValue amountVnd={wealthMetrics.liquidAssetsVnd} compact />,
            badge: <span className="os-badge info tabular">{liquidSharePct}% TS</span>,
            sub: (
              <span>
                {data.accounts.filter((a) => a.liquid).length} tài khoản rút linh hoạt 24/7
              </span>
            ),
          },
          {
            label: 'Quỹ an toàn',
            value: <span className="tabular">{wealthMetrics.runwayMonths} tháng</span>,
            badge: (
              <span
                className={`os-badge ${
                  wealthMetrics.runwayMonths >= 12
                    ? 'ok'
                    : wealthMetrics.runwayMonths >= 6
                      ? 'warn'
                      : 'urgent'
                }`}
              >
                {wealthMetrics.runwayMonths >= 12 ? 'Pháo đài vững' : 'Cần bồi đắp'}
              </span>
            ),
            sub: (
              <span>
                Mức chi chuẩn: <PrivacyValue amountVnd={data.profile.monthlySafeBurnVnd} compact />
                /tháng
              </span>
            ),
          },
          {
            label: 'Dòng tiền ròng từ Ventures',
            value: (
              <span>
                <PrivacyValue amountVnd={wealthMetrics.venturesMonthlyNetVnd} compact />
                <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--muted)' }}>
                  /tháng
                </span>
              </span>
            ),
            badge: <span className="os-badge brand tabular">{burnCoveragePct}% sinh hoạt</span>,
            sub: <span>Bù đắp chi phí chuẩn từ {data.ventures.length} dự án số</span>,
          },
        ]}
      />

      {/* 1.5. Net Worth Growth Trend Chart */}
      {data.accounts.length > 0 && (
        <section className="os-card">
          <div className="os-card-head">
            <h2 className="os-card-title">
              <Sparkles size={16} style={{ color: 'var(--primary)' }} /> Đường cong Tăng trưởng Tài sản ròng
            </h2>
            <span className="os-badge info tabular">{trendPoints.length} mốc ghi nhận</span>
          </div>
          <TrendLineChart
            points={trendPoints}
            colorVar="var(--primary)"
            emptyText="Mỗi lần bạn thêm hoặc cập nhật số dư tài khoản vào các ngày khác nhau, biểu đồ tăng trưởng Tài sản ròng sẽ tự động vẽ tại đây."
          />
        </section>
      )}

      {/* 2. Financial Freedom Milestone Spotlight Card */}
      <section className="os-card spotlight" aria-label="Cột mốc Tự do Tài chính">
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="os-badge brand">
                <Compass size={12} /> Cột mốc Tự do Tài chính Toàn phần
              </span>
              <span className="os-badge ok tabular">
                Lợi suất kỳ vọng bình quân +{weightedExpectedReturnPct}%/năm
              </span>
            </div>
            <h2 style={{ margin: '4px 0 2px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>
              Tiến độ đạt Đích Tự do:{' '}
              <span className="tabular" style={{ color: 'var(--primary-text)' }}>
                {wealthMetrics.freedomProgressPct}%
              </span>
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
              Đang tích lũy <PrivacyValue amountVnd={wealthMetrics.netWorthVnd} /> trên mục tiêu{' '}
              <PrivacyValue amountVnd={data.profile.freedomTargetVnd} /> · Còn cách đích{' '}
              <PrivacyValue amountVnd={remainingToFreedomVnd} compact />
            </p>
          </div>

          <button type="button" className="btn btn-soft" onClick={openTargetModal}>
            <Sliders size={15} />
            <span>Điều chỉnh Cột mốc & Mức chi</span>
          </button>
        </div>

        {/* Progress Track */}
        <div
          className="os-progress-track"
          style={{ height: 11, marginBottom: 12 }}
          role="progressbar"
          aria-valuenow={wealthMetrics.freedomProgressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="os-progress-fill"
            style={{
              width: `${Math.min(100, Math.max(2, wealthMetrics.freedomProgressPct))}%`,
            }}
          />
        </div>

        {/* Freedom Checkpoints & Passive Income Readout */}
        <div className="os-grid-3" style={{ gap: 12 }}>
          <div
            style={{
              padding: '10px 13px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 600 }}>
              Tầng 1 · Quy tắc 4% Rút vốn an toàn (SWR)
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
              <PrivacyValue amountVnd={passiveSwrMonthlyVnd} compact />
              <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--muted)' }}> / tháng</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
              Thu nhập thụ động từ tài sản hiện có
            </div>
          </div>

          <div
            style={{
              padding: '10px 13px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 600 }}>
              Tầng 2 · Tổng Dòng tiền Tự chủ (SWR + Ventures)
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2, color: 'var(--ok-fg)' }}>
              <PrivacyValue
                amountVnd={passiveSwrMonthlyVnd + wealthMetrics.venturesMonthlyNetVnd}
                compact
              />
              <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--muted)' }}> / tháng</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
              Đạt{' '}
              <strong className="tabular">
                {Math.round(
                  ((passiveSwrMonthlyVnd + wealthMetrics.venturesMonthlyNetVnd) /
                    Math.max(1, data.profile.monthlySafeBurnVnd)) *
                    100
                )}
                %
              </strong>{' '}
              ngưỡng Tự do dòng tiền tháng
            </div>
          </div>

          <div
            style={{
              padding: '10px 13px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 600 }}>
              Ngưỡng Chi tiêu Chuẩn mực An tâm
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
              <PrivacyValue amountVnd={data.profile.monthlySafeBurnVnd} />
              <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--muted)' }}> / tháng</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
              Tương đương{' '}
              <PrivacyValue amountVnd={data.profile.monthlySafeBurnVnd * 12} compact /> / năm
            </div>
          </div>
        </div>
      </section>

      {/* 3. Multi-segment Horizontal Asset Allocation Bar */}
      <section className="os-card" aria-label="Cơ cấu phân bổ tài sản">
        <div className="os-card-head">
          <h2 className="os-card-title">
            <Layers size={17} style={{ color: 'var(--primary)' }} />
            <span>Cơ cấu Phân bổ Tháp Tài sản</span>
          </h2>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            Tổng cộng <strong className="tabular">{allocationSegments.length}</strong> lớp tài sản
          </span>
        </div>

        {allocationSegments.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Chưa có dữ liệu phân bổ. Hãy thêm tài khoản đầu tiên bên dưới.
          </div>
        ) : (
          <>
            {/* Multi-segment Proportional Bar (--seg-1..6) */}
            <div
              style={{
                display: 'flex',
                width: '100%',
                height: 16,
                borderRadius: 'var(--radius-pill)',
                overflow: 'hidden',
                background: 'var(--surface-2)',
                gap: 2,
                marginBottom: 16,
              }}
              role="img"
              aria-label="Thanh tỷ trọng các lớp tài sản"
            >
              {allocationSegments.map((seg) => (
                <div
                  key={seg.type}
                  title={`${seg.fullLabel}: ${seg.pct}%`}
                  style={{
                    width: `${Math.max(1.5, seg.pct)}%`,
                    background: seg.colorVar,
                    transition: 'width 0.3s ease',
                  }}
                />
              ))}
            </div>

            {/* Segment Legend Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                gap: 10,
              }}
            >
              {allocationSegments.map((seg) => (
                <div
                  key={seg.type}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '9px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--page)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: seg.colorVar,
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {seg.label}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        <PrivacyValue amountVnd={seg.totalVnd} compact />
                      </div>
                    </div>
                  </div>
                  <span className="os-badge tabular">{seg.pct}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* 4. Accounts List & Inline Balance Update Table */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div className="os-chip-row" role="group" aria-label="Bộ lọc tài khoản">
            <button
              type="button"
              className={`os-chip ${accountFilter === 'all' ? 'active' : ''}`}
              onClick={() => setAccountFilter('all')}
            >
              Tất cả ({data.accounts.length})
            </button>
            <button
              type="button"
              className={`os-chip ${accountFilter === 'liquid' ? 'active' : ''}`}
              onClick={() => setAccountFilter('liquid')}
            >
              <ShieldCheck size={13} /> Thanh khoản 24/7 (
              {data.accounts.filter((a) => a.liquid).length})
            </button>
            <button
              type="button"
              className={`os-chip ${accountFilter === 'long_term' ? 'active' : ''}`}
              onClick={() => setAccountFilter('long_term')}
            >
              <Sparkles size={13} /> Nắm giữ dài hạn (
              {data.accounts.filter((a) => !a.liquid).length})
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAddModalOpen(true)}
          >
            <Plus size={15} />
            <span>Thêm tài khoản tài sản</span>
          </button>
        </div>

        {filteredAccounts.length === 0 ? (
          <EmptyState
            icon={<Wallet size={28} />}
            title="Chưa có tài khoản trong nhóm này"
            description="Thêm tài khoản ngân hàng, chứng khoán, vàng hoặc cổ phần dự án để theo dõi trọn vẹn Net Worth."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAddModalOpen(true)}
              >
                <Plus size={15} /> Thêm tài khoản đầu tiên
              </button>
            }
          />
        ) : (
          <div className="os-table-wrap">
            <table className="os-table">
              <thead>
                <tr>
                  <th>Tài khoản & Định chế lưu ký</th>
                  <th>Lớp tài sản</th>
                  <th>Thanh khoản</th>
                  <th>Lợi suất kỳ vọng</th>
                  <th>Tỷ trọng</th>
                  <th style={{ textAlign: 'right' }}>Số dư hiện tại</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map((acc) => {
                  const meta = ACCOUNT_TYPE_META[acc.type];
                  const weightPct =
                    wealthMetrics.netWorthVnd > 0
                      ? Math.round((acc.balanceVnd / wealthMetrics.netWorthVnd) * 1000) / 10
                      : 0;
                  const isEditing = editingAccId === acc.id;

                  return (
                    <tr key={acc.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{acc.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                          {acc.institution} · Cập nhật {acc.updatedAt}
                        </div>
                      </td>
                      <td>
                        <span className={meta.badgeClass}>{meta.shortLabel}</span>
                      </td>
                      <td>
                        {acc.liquid ? (
                          <span className="os-badge ok">Thanh khoản ngay</span>
                        ) : (
                          <span className="os-badge">Tài sản chiến lược</span>
                        )}
                      </td>
                      <td className="tabular" style={{ fontWeight: 600, color: 'var(--ok-fg)' }}>
                        +{acc.returnPct}%/năm
                      </td>
                      <td className="tabular" style={{ color: 'var(--text-2)' }}>
                        {weightPct}%
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        {isEditing ? (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              justifyContent: 'flex-end',
                            }}
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              className="os-input tabular"
                              style={{ width: 155, height: 32, textAlign: 'right', padding: '4px 8px' }}
                              value={editingBalanceStr}
                              onChange={(e) => setEditingBalanceStr(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitInlineEdit(acc);
                                if (e.key === 'Escape') setEditingAccId(null);
                              }}
                              autoFocus
                              aria-label={`Số dư mới cho ${acc.name}`}
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => commitInlineEdit(acc)}
                              title="Lưu số dư"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditingAccId(null)}
                              title="Hủy"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <PrivacyValue amountVnd={acc.balanceVnd} />
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            justifyContent: 'flex-end',
                          }}
                        >
                          {!isEditing && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => startInlineEdit(acc)}
                              title="Cập nhật số dư"
                            >
                              <Edit3 size={13} />
                              <span>Số dư</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 30, height: 30, color: 'var(--muted)' }}
                            onClick={() => handleDeleteAccount(acc)}
                            aria-label={`Xóa ${acc.name}`}
                            title="Xóa tài khoản"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal: Adjust Freedom Target & Monthly Safe Burn */}
      <Modal
        open={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        title="Thiết lập Cột mốc Tự do Tài chính"
        subtitle="Tinh chỉnh con số Bắc Đẩu để hệ thống tính chính xác Quỹ an toàn và tốc độ chạm đích Tự do."
        footer={
          <>
            <button type="button" className="btn" onClick={() => setTargetModalOpen(false)}>
              Hủy
            </button>
            <button type="submit" form="wealth-target-form" className="btn btn-primary">
              Lưu thiết lập
            </button>
          </>
        }
      >
        <form
          id="wealth-target-form"
          onSubmit={handleSaveTargets}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label className="os-field-label" htmlFor="freedom-target-input">
              Mục tiêu Tài sản ròng Tự do Tài chính (VND)
            </label>
            <input
              id="freedom-target-input"
              type="text"
              inputMode="numeric"
              className="os-input tabular"
              value={freedomTargetStr}
              onChange={(e) => setFreedomTargetStr(e.target.value)}
              placeholder="15.000.000.000"
              required
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              {[5_000_000_000, 10_000_000_000, 15_000_000_000, 25_000_000_000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="os-chip"
                  style={{ height: 26, fontSize: 11.5 }}
                  onClick={() => setFreedomTargetStr(formatNumericInput(preset))}
                >
                  <PrivacyValue amountVnd={preset} compact />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="os-field-label" htmlFor="safe-burn-input">
              Mức chi tiêu chuẩn mực an toàn mỗi tháng (VND / tháng)
            </label>
            <input
              id="safe-burn-input"
              type="text"
              inputMode="numeric"
              className="os-input tabular"
              value={safeBurnStr}
              onChange={(e) => setSafeBurnStr(e.target.value)}
              placeholder="35.000.000"
              required
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              {[25_000_000, 35_000_000, 50_000_000, 70_000_000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="os-chip"
                  style={{ height: 26, fontSize: 11.5 }}
                  onClick={() => setSafeBurnStr(formatNumericInput(preset))}
                >
                  <PrivacyValue amountVnd={preset} compact />
                  /tháng
                </button>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal: Add New Asset Account */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Thêm Tài khoản Tài sản mới"
        subtitle="Ghi nhận thêm nguồn tiền mặt, tài khoản chứng khoán, vàng vật chất, crypto hoặc cổ phần dự án."
        footer={
          <>
            <button type="button" className="btn" onClick={() => setAddModalOpen(false)}>
              Đóng
            </button>
            <button type="submit" form="add-wealth-account-form" className="btn btn-primary">
              <Plus size={15} /> Thêm vào Net Worth
            </button>
          </>
        }
      >
        <form
          id="add-wealth-account-form"
          onSubmit={handleAddAccount}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label className="os-field-label" htmlFor="acc-name-input">
              Tên tài khoản / Khoản tích sản
            </label>
            <input
              id="acc-name-input"
              type="text"
              className="os-input"
              placeholder="VD: Danh mục ETF Tăng trưởng Dài hạn"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              required
            />
          </div>

          <div className="os-grid-2">
            <div>
              <label className="os-field-label" htmlFor="acc-type-select">
                Phân lớp tài sản
              </label>
              <select
                id="acc-type-select"
                className="os-select"
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
              >
                {ACCOUNT_TYPE_ORDER.map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    {ACCOUNT_TYPE_META[typeKey].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="os-field-label" htmlFor="acc-inst-input">
                Định chế / Nơi lưu ký
              </label>
              <input
                id="acc-inst-input"
                type="text"
                className="os-input"
                placeholder="VD: Techcombank / SSI / SJC / Ledger"
                value={accInstitution}
                onChange={(e) => setAccInstitution(e.target.value)}
              />
            </div>
          </div>

          <div className="os-grid-2">
            <div>
              <label className="os-field-label" htmlFor="acc-balance-input">
                Số dư hiện tại (VND)
              </label>
              <input
                id="acc-balance-input"
                type="text"
                inputMode="numeric"
                className="os-input tabular"
                value={accBalanceStr}
                onChange={(e) => setAccBalanceStr(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="acc-return-input">
                Lợi suất kỳ vọng (%/năm)
              </label>
              <input
                id="acc-return-input"
                type="number"
                step="0.1"
                className="os-input tabular"
                value={accReturnStr}
                onChange={(e) => setAccReturnStr(e.target.value)}
              />
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--page)',
              border: '1px solid var(--border)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={accLiquid}
              onChange={(e) => setAccLiquid(e.target.checked)}
              style={{ width: 16, height: 16 }}
            />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                Tài sản thanh khoản cao (rút được trong 24–48 giờ)
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                Được tính vào Quỹ an toàn (Runway) để bảo vệ gia đình trước mọi biến động.
              </div>
            </div>
          </label>
        </form>
      </Modal>
    </>
  );
};
