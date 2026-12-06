import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Layers,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { todayIso, useTomStore, type CashflowTx } from '@tom-os/db';
import { EmptyState, KpiStrip, PrivacyValue, useTomUI } from '@tom-os/ui';
import {
  formatNumericInput,
  formatSignedVnd,
  parseVndInput,
  TX_CATEGORY_PRESETS,
  TX_TYPE_META,
} from './helpers';

type TxFilter = 'all' | CashflowTx['type'];

export const CashflowView: React.FC = () => {
  const { data, wealthMetrics, addTransaction, deleteTransaction, restoreTransaction } = useTomStore();
  const { pushToast } = useTomUI();
  const navigate = useNavigate();
  const hasFamAgent = data.customApps.some((a) => a.slug === 'famagent');

  // Filter & Search
  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Add Transaction State
  const [txType, setTxType] = useState<CashflowTx['type']>('income');
  const [txAmountStr, setTxAmountStr] = useState('5.000.000');
  const [txCategory, setTxCategory] = useState<string>(TX_CATEGORY_PRESETS.income[0]);
  const [txTitle, setTxTitle] = useState('');
  const [txDate, setTxDate] = useState<string>(() => todayIso(0));
  const [txNote, setTxNote] = useState('');
  const [txVentureId, setTxVentureId] = useState('');

  const handleSwitchTxType = (nextType: CashflowTx['type']) => {
    setTxType(nextType);
    setTxCategory(TX_CATEGORY_PRESETS[nextType][0]);
  };

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVnd = Math.max(0, parseVndInput(txAmountStr));
    const trimmedTitle = txTitle.trim();
    if (!trimmedTitle || amountVnd <= 0) return;

    addTransaction({
      date: txDate || todayIso(0),
      type: txType,
      amountVnd,
      category: txCategory.trim() || TX_CATEGORY_PRESETS[txType][0],
      title: trimmedTitle,
      note: txNote.trim() || undefined,
      ventureId: txVentureId || undefined,
    });

    setTxTitle('');
    setTxNote('');
    setTxVentureId('');

    pushToast({
      title: `Đã ghi nhận ${TX_TYPE_META[txType].label.toLowerCase()}`,
      description: trimmedTitle,
      tone: 'ok',
    });
  };

  const incomeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    let totalIncome = 0;
    data.transactions
      .filter((t) => t.type === 'income')
      .forEach((t) => {
        totalIncome += t.amountVnd;
        map.set(t.category, (map.get(t.category) ?? 0) + t.amountVnd);
      });

    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([category, amountVnd], idx) => ({
        category,
        amountVnd,
        pct: totalIncome > 0 ? Math.round((amountVnd / totalIncome) * 1000) / 10 : 0,
        colorVar: `var(--seg-${(idx % 6) + 1})`,
      }));
  }, [data.transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...data.transactions]
      .filter((tx) => {
        if (txFilter !== 'all' && tx.type !== txFilter) return false;
        if (!q) return true;
        return (
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.note && tx.note.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.transactions, searchQuery, txFilter]);

  const ventureMap = useMemo(() => {
    const map = new Map<string, string>();
    data.ventures.forEach((v) => map.set(v.id, v.name));
    return map;
  }, [data.ventures]);

  const netSurplusVnd = wealthMetrics.monthIncomeVnd - wealthMetrics.monthExpenseVnd;
  const burnUsedPct =
    data.profile.monthlySafeBurnVnd > 0
      ? Math.round((wealthMetrics.monthExpenseVnd / data.profile.monthlySafeBurnVnd) * 100)
      : 0;

  const counts = useMemo(() => {
    let income = 0;
    let expense = 0;
    let invest = 0;
    data.transactions.forEach((t) => {
      if (t.type === 'income') income += 1;
      else if (t.type === 'expense') expense += 1;
      else invest += 1;
    });
    return { all: data.transactions.length, income, expense, invest };
  }, [data.transactions]);

  return (
    <>
      {hasFamAgent && (
        <section
          className="os-card spotlight"
          style={{
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>
              Sổ thu chi gia đình hàng ngày đang chạy trên FamAgent
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              Dùng FamAgent cho hóa đơn &amp; chi tiêu gia đình (có AI quét hóa đơn), còn Tom Wealth ghi nhận các dòng tiền lớn, lương thưởng và khoản DCA tích sản.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => navigate('/apps/run/famagent')}
          >
            Mở FamAgent <ArrowRight size={13} />
          </button>
        </section>
      )}

      {/* 1. 4-Cell Cashflow KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Tổng thu',
            value: <PrivacyValue amountVnd={wealthMetrics.monthIncomeVnd} compact />,
            badge: <span className="os-badge ok">{incomeBreakdown.length} kênh thu</span>,
            sub: (
              <span>
                Chi tiết: <PrivacyValue amountVnd={wealthMetrics.monthIncomeVnd} />
              </span>
            ),
          },
          {
            label: 'Tổng chi',
            value: <PrivacyValue amountVnd={wealthMetrics.monthExpenseVnd} compact />,
            badge: (
              <span
                className={`os-badge tabular ${
                  wealthMetrics.monthExpenseVnd <= data.profile.monthlySafeBurnVnd ? 'ok' : 'warn'
                }`}
              >
                {burnUsedPct}% hạn mức
              </span>
            ),
            sub: (
              <span>
                Ngưỡng chuẩn: <PrivacyValue amountVnd={data.profile.monthlySafeBurnVnd} compact />
              </span>
            ),
          },
          {
            label: 'Đã mang đi đầu tư',
            value: <PrivacyValue amountVnd={wealthMetrics.monthInvestedVnd} compact />,
            badge: <span className="os-badge info">DCA kỷ luật</span>,
            sub: (
              <span>
                Giải ngân ròng: <PrivacyValue amountVnd={wealthMetrics.monthInvestedVnd} />
              </span>
            ),
          },
          {
            label: 'Tỷ lệ tiết kiệm & tích sản',
            value: <span className="tabular">{wealthMetrics.savingsRatePct}%</span>,
            badge: (
              <span
                className={`os-badge ${
                  wealthMetrics.savingsRatePct >= 50
                    ? 'ok'
                    : wealthMetrics.savingsRatePct >= 30
                      ? 'info'
                      : 'warn'
                }`}
              >
                {wealthMetrics.savingsRatePct >= 50 ? 'Đòn bẩy cao' : 'Đang tích lũy'}
              </span>
            ),
            sub: (
              <span>
                Thặng dư:{' '}
                <PrivacyValue
                  amountVnd={netSurplusVnd}
                  rawText={formatSignedVnd(netSurplusVnd, true)}
                />
              </span>
            ),
          },
        ]}
      />

      {/* 2. Asymmetric Split: Multi-Stream Income Structure + Quick Add Transaction Card */}
      <div className="os-asymmetric">
        {/* Multi-Stream Income & Cashflow Architecture */}
        <section className="os-card" aria-label="Cấu trúc đa nguồn thu">
          <div className="os-card-head">
            <h2 className="os-card-title">
              <Layers size={17} style={{ color: 'var(--primary)' }} />
              <span>Cấu trúc Đa nguồn thu & Động cơ Tích sản</span>
            </h2>
            <span className="os-badge brand">Multi-Stream Engine</span>
          </div>

          {incomeBreakdown.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>
              Chưa có giao dịch thu nhập nào được ghi nhận.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Stacked Multi-Stream Bar */}
              <div
                style={{
                  display: 'flex',
                  height: 12,
                  borderRadius: 'var(--radius-pill)',
                  overflow: 'hidden',
                  background: 'var(--surface-2)',
                  gap: 2,
                }}
              >
                {incomeBreakdown.map((stream) => (
                  <div
                    key={stream.category}
                    title={`${stream.category}: ${stream.pct}%`}
                    style={{
                      width: `${Math.max(2, stream.pct)}%`,
                      background: stream.colorVar,
                    }}
                  />
                ))}
              </div>

              {/* Stream Rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {incomeBreakdown.map((stream) => (
                  <div
                    key={stream.category}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '9px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--page)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: stream.colorVar,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontWeight: 600, fontSize: 13.5 }}>{stream.category}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontWeight: 700 }}>
                        <PrivacyValue amountVnd={stream.amountVnd} />
                      </span>
                      <span className="os-badge tabular">{stream.pct}%</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cashflow Golden Rule Summary */}
              <div
                style={{
                  marginTop: 4,
                  padding: '11px 14px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--primary-light)',
                  border: '1px solid var(--primary-border)',
                  fontSize: 12.5,
                  color: 'var(--text-2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} style={{ color: 'var(--primary-text)' }} />
                  <strong>Nguyên tắc trả cho mình trước:</strong> Trích tối thiểu 50% thu nhập sang
                  danh mục sinh lời.
                </span>
                <span className="tabular" style={{ fontWeight: 700, color: 'var(--primary-text)' }}>
                  Hiện đạt {wealthMetrics.savingsRatePct}%
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Quick Add Transaction Card */}
        <section className="os-card" aria-label="Ghi nhận giao dịch nhanh">
          <div className="os-card-head">
            <h2 className="os-card-title">
              <Plus size={17} style={{ color: 'var(--primary)' }} />
              <span>Ghi nhận Giao dịch Nhanh</span>
            </h2>
          </div>

          <form onSubmit={handleAddTx} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {/* Type Switcher */}
            <div className="os-chip-row" role="radiogroup" aria-label="Loại giao dịch">
              <button
                type="button"
                className={`os-chip ${txType === 'income' ? 'active' : ''}`}
                onClick={() => handleSwitchTxType('income')}
              >
                <ArrowDownLeft size={13} /> Thu nhập
              </button>
              <button
                type="button"
                className={`os-chip ${txType === 'expense' ? 'active' : ''}`}
                onClick={() => handleSwitchTxType('expense')}
              >
                <ArrowUpRight size={13} /> Chi tiêu
              </button>
              <button
                type="button"
                className={`os-chip ${txType === 'invest' ? 'active' : ''}`}
                onClick={() => handleSwitchTxType('invest')}
              >
                <TrendingUp size={13} /> Đầu tư
              </button>
            </div>

            <div>
              <label className="os-field-label" htmlFor="quick-tx-title">
                Nội dung giao dịch
              </label>
              <input
                id="quick-tx-title"
                type="text"
                className="os-input"
                placeholder={
                  txType === 'income'
                    ? 'VD: Doanh thu gói Pro tháng 12...'
                    : txType === 'invest'
                      ? 'VD: Giải ngân DCA chứng chỉ quỹ ETF...'
                      : 'VD: Ăn tối ấm cúng cùng gia đình...'
                }
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                required
              />
            </div>

            <div className="os-grid-2">
              <div>
                <label className="os-field-label" htmlFor="quick-tx-amount">
                  Số tiền (VND)
                </label>
                <input
                  id="quick-tx-amount"
                  type="text"
                  inputMode="numeric"
                  className="os-input tabular"
                  value={txAmountStr}
                  onChange={(e) => setTxAmountStr(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="os-field-label" htmlFor="quick-tx-date">
                  Ngày ghi nhận
                </label>
                <input
                  id="quick-tx-date"
                  type="date"
                  className="os-input tabular"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Quick VND Presets */}
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {[500_000, 2_000_000, 10_000_000, 30_000_000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="os-chip"
                  style={{ height: 25, padding: '0 9px', fontSize: 11 }}
                  onClick={() => setTxAmountStr(formatNumericInput(preset))}
                >
                  <PrivacyValue amountVnd={preset} compact />
                </button>
              ))}
            </div>

            <div className="os-grid-2">
              <div>
                <label className="os-field-label" htmlFor="quick-tx-category">
                  Danh mục
                </label>
                <select
                  id="quick-tx-category"
                  className="os-select"
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                >
                  {TX_CATEGORY_PRESETS[txType].map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="os-field-label" htmlFor="quick-tx-venture">
                  Gắn với Venture (tùy chọn)
                </label>
                <select
                  id="quick-tx-venture"
                  className="os-select"
                  value={txVentureId}
                  onChange={(e) => setTxVentureId(e.target.value)}
                >
                  <option value="">— Tài chính cá nhân —</option>
                  {data.ventures.map((ven) => (
                    <option key={ven.id} value={ven.id}>
                      {ven.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="os-field-label" htmlFor="quick-tx-note">
                Ghi chú (tùy chọn)
              </label>
              <input
                id="quick-tx-note"
                type="text"
                className="os-input"
                placeholder="Ghi chú ngắn gọn cho sổ cái..."
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: 2 }}>
              <Plus size={15} />
              <span>Lưu vào Sổ cái Dòng tiền</span>
            </button>
          </form>
        </section>
      </div>

      {/* 3. Filter Chips + Search + Transaction Ledger Table */}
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
          <div className="os-chip-row" role="group" aria-label="Lọc sổ cái dòng tiền">
            <button
              type="button"
              className={`os-chip ${txFilter === 'all' ? 'active' : ''}`}
              onClick={() => setTxFilter('all')}
            >
              Tất cả ({counts.all})
            </button>
            <button
              type="button"
              className={`os-chip ${txFilter === 'income' ? 'active' : ''}`}
              onClick={() => setTxFilter('income')}
            >
              Thu nhập ({counts.income})
            </button>
            <button
              type="button"
              className={`os-chip ${txFilter === 'expense' ? 'active' : ''}`}
              onClick={() => setTxFilter('expense')}
            >
              Chi tiêu ({counts.expense})
            </button>
            <button
              type="button"
              className={`os-chip ${txFilter === 'invest' ? 'active' : ''}`}
              onClick={() => setTxFilter('invest')}
            >
              Đầu tư & DCA ({counts.invest})
            </button>
          </div>

          <div style={{ position: 'relative', minWidth: 240 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              className="os-input"
              style={{ height: 34, paddingLeft: 32 }}
              placeholder="Tìm giao dịch, danh mục..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm giao dịch"
            />
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <EmptyState
            icon={<TrendingUp size={28} />}
            title="Không tìm thấy giao dịch phù hợp"
            description="Thử chuyển bộ lọc sang Tất cả hoặc ghi nhận giao dịch mới ở biểu mẫu phía trên."
          />
        ) : (
          <div className="os-table-wrap">
            <table className="os-table">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Loại</th>
                  <th>Nội dung & Dự án liên kết</th>
                  <th>Danh mục</th>
                  <th style={{ textAlign: 'right' }}>Giá trị (VND)</th>
                  <th style={{ textAlign: 'right' }}>Xóa</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((tx) => {
                  const meta = TX_TYPE_META[tx.type];
                  const linkedVentureName = tx.ventureId ? ventureMap.get(tx.ventureId) : undefined;
                  const signedText =
                    tx.type === 'income'
                      ? formatSignedVnd(tx.amountVnd, false)
                      : tx.type === 'expense'
                        ? formatSignedVnd(-tx.amountVnd, false)
                        : `${Math.round(tx.amountVnd).toLocaleString('vi-VN')} ₫`;

                  return (
                    <tr key={tx.id}>
                      <td className="tabular" style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                        {tx.date}
                      </td>
                      <td>
                        <span className={meta.badgeClass}>{meta.label}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{tx.title}</div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                            marginTop: 2,
                          }}
                        >
                          {tx.note && (
                            <span style={{ fontSize: 12, color: 'var(--muted)' }}>{tx.note}</span>
                          )}
                          {linkedVentureName && (
                            <span className="os-badge brand" style={{ fontSize: 11 }}>
                              <Rocket size={11} /> {linkedVentureName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="os-badge">{tx.category}</span>
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          fontWeight: 700,
                          color: meta.colorVar,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <PrivacyValue amountVnd={tx.amountVnd} rawText={signedText} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 30, height: 30, color: 'var(--muted)' }}
                          onClick={() => {
                            deleteTransaction(tx.id);
                            pushToast({
                              title: 'Đã xóa giao dịch',
                              description: tx.title,
                              tone: 'info',
                              actionLabel: 'Hoàn tác',
                              onAction: () => restoreTransaction(tx),
                            });
                          }}
                          aria-label={`Xóa giao dịch ${tx.title}`}
                          title="Xóa giao dịch"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
};
