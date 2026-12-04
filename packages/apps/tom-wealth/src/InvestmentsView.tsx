import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  PieChart,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useTomStore, type InvestmentPosition } from '@tom-os/db';
import { EmptyState, KpiStrip, Modal, PrivacyValue, useTomUI } from '@tom-os/ui';
import {
  ASSET_CLASS_COLOR,
  ASSET_CLASS_OPTIONS,
  formatNumericInput,
  formatSignedVnd,
  parseVndInput,
} from './helpers';

type AssetFilter = 'all' | InvestmentPosition['assetClass'];

interface EnrichedPosition extends InvestmentPosition {
  gainVnd: number;
  gainPct: number;
  actualPct: number;
  driftPct: number;
}

export const InvestmentsView: React.FC = () => {
  const { data, addInvestment, updateInvestment, deleteInvestment } = useTomStore();
  const { pushToast } = useTomUI();

  const [assetFilter, setAssetFilter] = useState<AssetFilter>('all');

  // Add / Edit Position Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [assetClass, setAssetClass] =
    useState<InvestmentPosition['assetClass']>('Cổ phiếu & ETF');
  const [costBasisStr, setCostBasisStr] = useState('100.000.000');
  const [marketValueStr, setMarketValueStr] = useState('115.000.000');
  const [targetPctStr, setTargetPctStr] = useState('20');
  const [thesis, setThesis] = useState('');

  const summary = useMemo(() => {
    const totalCostVnd = data.investments.reduce((s, p) => s + p.costBasisVnd, 0);
    const totalMarketVnd = data.investments.reduce((s, p) => s + p.marketValueVnd, 0);
    const totalGainVnd = totalMarketVnd - totalCostVnd;
    const totalGainPct =
      totalCostVnd > 0 ? Math.round((totalGainVnd / totalCostVnd) * 1000) / 10 : 0;
    const totalTargetPct = data.investments.reduce((s, p) => s + p.targetAllocationPct, 0);

    const enriched: EnrichedPosition[] = data.investments
      .map((p) => {
        const gainVnd = p.marketValueVnd - p.costBasisVnd;
        const gainPct =
          p.costBasisVnd > 0 ? Math.round((gainVnd / p.costBasisVnd) * 1000) / 10 : 0;
        const actualPct =
          totalMarketVnd > 0 ? Math.round((p.marketValueVnd / totalMarketVnd) * 1000) / 10 : 0;
        const driftPct = Math.round((actualPct - p.targetAllocationPct) * 10) / 10;
        return {
          ...p,
          gainVnd,
          gainPct,
          actualPct,
          driftPct,
        };
      })
      .sort((a, b) => b.marketValueVnd - a.marketValueVnd);

    const maxAbsDriftPct = enriched.reduce(
      (max, p) => Math.max(max, Math.abs(p.driftPct)),
      0
    );

    return {
      totalCostVnd,
      totalMarketVnd,
      totalGainVnd,
      totalGainPct,
      totalTargetPct,
      maxAbsDriftPct,
      enriched,
    };
  }, [data.investments]);

  const filteredPositions = useMemo(() => {
    if (assetFilter === 'all') return summary.enriched;
    return summary.enriched.filter((p) => p.assetClass === assetFilter);
  }, [assetFilter, summary.enriched]);

  const openCreateModal = () => {
    setEditingId(null);
    setSymbol('');
    setName('');
    setAssetClass('Cổ phiếu & ETF');
    setCostBasisStr('100.000.000');
    setMarketValueStr('110.000.000');
    setTargetPctStr('15');
    setThesis('');
    setModalOpen(true);
  };

  const openEditModal = (pos: InvestmentPosition) => {
    setEditingId(pos.id);
    setSymbol(pos.symbol);
    setName(pos.name);
    setAssetClass(pos.assetClass);
    setCostBasisStr(formatNumericInput(pos.costBasisVnd));
    setMarketValueStr(formatNumericInput(pos.marketValueVnd));
    setTargetPctStr(String(pos.targetAllocationPct));
    setThesis(pos.thesis);
    setModalOpen(true);
  };

  const handleSavePosition = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanSymbol || !cleanName) return;

    const payload: Omit<InvestmentPosition, 'id'> = {
      symbol: cleanSymbol,
      name: cleanName,
      assetClass,
      costBasisVnd: Math.max(0, parseVndInput(costBasisStr)),
      marketValueVnd: Math.max(0, parseVndInput(marketValueStr)),
      targetAllocationPct: Math.max(0, Math.min(100, Number(targetPctStr) || 0)),
      thesis:
        thesis.trim() ||
        'Nắm giữ kỷ luật theo luận điểm tăng trưởng dài hạn và định kỳ tái cân bằng.',
    };

    if (editingId) {
      updateInvestment(editingId, payload);
      pushToast({
        title: `Đã cập nhật vị thế ${cleanSymbol}`,
        description: 'Giá trị thị trường và luận điểm đầu tư đã được đồng bộ.',
        tone: 'ok',
      });
    } else {
      addInvestment(payload);
      pushToast({
        title: `Đã thêm vị thế ${cleanSymbol}`,
        description: cleanName,
        tone: 'ok',
      });
    }

    setModalOpen(false);
  };

  const handleDeletePosition = (pos: InvestmentPosition) => {
    deleteInvestment(pos.id);
    if (editingId === pos.id) setModalOpen(false);
    pushToast({
      title: `Đã đóng / xóa vị thế ${pos.symbol}`,
      description: pos.name,
      tone: 'info',
    });
  };

  const modalPreviewGainVnd =
    Math.max(0, parseVndInput(marketValueStr)) - Math.max(0, parseVndInput(costBasisStr));

  return (
    <>
      {/* 1. 4-Cell Portfolio KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Giá trị Danh mục Đầu tư',
            value: <PrivacyValue amountVnd={summary.totalMarketVnd} compact />,
            badge: <span className="os-badge brand">{data.investments.length} vị thế</span>,
            sub: (
              <span>
                Tổng giá trị: <PrivacyValue amountVnd={summary.totalMarketVnd} />
              </span>
            ),
          },
          {
            label: 'Tổng Giá vốn (Cost Basis)',
            value: <PrivacyValue amountVnd={summary.totalCostVnd} compact />,
            badge: <span className="os-badge">Vốn giải ngân</span>,
            sub: (
              <span>
                Chi tiết vốn gốc: <PrivacyValue amountVnd={summary.totalCostVnd} />
              </span>
            ),
          },
          {
            label: 'Lãi / Lỗ chưa chốt (Unrealized)',
            value: (
              <span
                style={{
                  color: summary.totalGainVnd >= 0 ? 'var(--ok-fg)' : 'var(--danger-fg)',
                }}
              >
                <PrivacyValue
                  amountVnd={summary.totalGainVnd}
                  rawText={formatSignedVnd(summary.totalGainVnd, true)}
                />
              </span>
            ),
            badge: (
              <span
                className={`os-badge tabular ${summary.totalGainPct >= 0 ? 'ok' : 'urgent'}`}
              >
                {summary.totalGainPct >= 0 ? '+' : ''}
                {summary.totalGainPct}%
              </span>
            ),
            sub: (
              <span>
                Chênh lệch ròng:{' '}
                <PrivacyValue
                  amountVnd={summary.totalGainVnd}
                  rawText={formatSignedVnd(summary.totalGainVnd, false)}
                />
              </span>
            ),
          },
          {
            label: 'Kỷ luật Phân bổ Mục tiêu',
            value: <span className="tabular">±{summary.maxAbsDriftPct}%</span>,
            badge: (
              <span className={`os-badge ${summary.maxAbsDriftPct <= 5 ? 'ok' : 'warn'}`}>
                {summary.maxAbsDriftPct <= 5 ? 'Cân bằng chuẩn' : 'Cần Rebalance'}
              </span>
            ),
            sub: (
              <span className="tabular">
                Tổng tỷ trọng đích: {summary.totalTargetPct}%
              </span>
            ),
          },
        ]}
      />

      {/* 2. Actual vs Target Allocation Bar Card */}
      <section className="os-card" aria-label="Đối chiếu tỷ trọng thực tế và mục tiêu">
        <div className="os-card-head">
          <h2 className="os-card-title">
            <Scale size={17} style={{ color: 'var(--primary)' }} />
            <span>Đối chiếu Tỷ trọng Thực tế vs Mục tiêu (Rebalance Radar)</span>
          </h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={14} />
            <span>Thêm vị thế đầu tư</span>
          </button>
        </div>

        {summary.enriched.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Chưa có vị thế đầu tư nào trong danh mục.
          </div>
        ) : (
          <div className="os-grid-2" style={{ gap: 12 }}>
            {summary.enriched.map((pos) => {
              const colorVar = ASSET_CLASS_COLOR[pos.assetClass];
              const driftLabel =
                pos.driftPct > 3
                  ? `Vượt +${pos.driftPct}%`
                  : pos.driftPct < -3
                    ? `Thiếu ${pos.driftPct}% (Ưu tiên DCA)`
                    : 'Đúng biên độ kỷ luật';

              return (
                <div
                  key={pos.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--page)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: colorVar,
                        }}
                      />
                      <strong style={{ fontSize: 13.5 }}>{pos.symbol}</strong>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                        · {pos.assetClass}
                      </span>
                    </div>
                    <span className="tabular" style={{ fontSize: 12.5, fontWeight: 600 }}>
                      Thực tế {pos.actualPct}% / Đích {pos.targetAllocationPct}%
                    </span>
                  </div>

                  {/* Dual Visual Track */}
                  <div style={{ position: 'relative', paddingTop: 2 }}>
                    <div className="os-progress-track" style={{ height: 8 }}>
                      <div
                        className="os-progress-fill"
                        style={{
                          width: `${Math.min(100, pos.actualPct)}%`,
                          background: colorVar,
                        }}
                      />
                    </div>
                    <div
                      title={`Tỷ trọng mục tiêu: ${pos.targetAllocationPct}%`}
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: -2,
                        left: `${Math.min(99, Math.max(1, pos.targetAllocationPct))}%`,
                        width: 2,
                        background: 'var(--text)',
                        borderRadius: 2,
                      }}
                    />
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      color: 'var(--muted)',
                    }}
                  >
                    <span>
                      Giá trị: <PrivacyValue amountVnd={pos.marketValueVnd} compact />
                    </span>
                    <span
                      style={{
                        fontWeight: 600,
                        color:
                          Math.abs(pos.driftPct) <= 3 ? 'var(--ok-fg)' : 'var(--warn-fg)',
                      }}
                    >
                      {driftLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Filter Chips + Positions Table */}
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
          <div className="os-chip-row" role="group" aria-label="Bộ lọc lớp tài sản đầu tư">
            <button
              type="button"
              className={`os-chip ${assetFilter === 'all' ? 'active' : ''}`}
              onClick={() => setAssetFilter('all')}
            >
              Tất cả ({data.investments.length})
            </button>
            {ASSET_CLASS_OPTIONS.map((cls) => {
              const count = data.investments.filter((p) => p.assetClass === cls).length;
              return (
                <button
                  key={cls}
                  type="button"
                  className={`os-chip ${assetFilter === cls ? 'active' : ''}`}
                  onClick={() => setAssetFilter(cls)}
                >
                  {cls} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {filteredPositions.length === 0 ? (
          <EmptyState
            icon={<PieChart size={28} />}
            title="Chưa có vị thế đầu tư trong nhóm này"
            description="Ghi lại giá vốn, giá trị thị trường và luận điểm nắm giữ để đầu tư bình tĩnh không bị cảm xúc chi phối."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                <Plus size={15} /> Thêm vị thế mới
              </button>
            }
          />
        ) : (
          <>
            {/* Positions Ledger Table */}
            <div className="os-table-wrap">
              <table className="os-table">
                <thead>
                  <tr>
                    <th>Mã & Tên tài sản</th>
                    <th>Lớp tài sản</th>
                    <th style={{ textAlign: 'right' }}>Giá vốn (Cost Basis)</th>
                    <th style={{ textAlign: 'right' }}>Giá trị thị trường</th>
                    <th style={{ textAlign: 'right' }}>Lãi / Lỗ tạm tính</th>
                    <th style={{ textAlign: 'right' }}>Thực tế / Mục tiêu</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPositions.map((pos) => (
                    <tr key={pos.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--text)' }}>{pos.symbol}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 1 }}>
                          {pos.name}
                        </div>
                      </td>
                      <td>
                        <span className="os-badge">{pos.assetClass}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <PrivacyValue amountVnd={pos.costBasisVnd} />
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        <PrivacyValue amountVnd={pos.marketValueVnd} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            fontWeight: 700,
                            color: pos.gainVnd >= 0 ? 'var(--ok-fg)' : 'var(--danger-fg)',
                          }}
                        >
                          <PrivacyValue
                            amountVnd={pos.gainVnd}
                            rawText={formatSignedVnd(pos.gainVnd, true)}
                          />
                        </div>
                        <div
                          className="tabular"
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            color: pos.gainPct >= 0 ? 'var(--ok-fg)' : 'var(--danger-fg)',
                          }}
                        >
                          {pos.gainPct >= 0 ? '+' : ''}
                          {pos.gainPct}%
                        </div>
                      </td>
                      <td className="tabular" style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: 600 }}>{pos.actualPct}%</span>
                        <span style={{ color: 'var(--muted)' }}> / {pos.targetAllocationPct}%</span>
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
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => openEditModal(pos)}
                          >
                            <Edit3 size={13} />
                            <span>Cập nhật</span>
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 30, height: 30, color: 'var(--muted)' }}
                            onClick={() => handleDeletePosition(pos)}
                            aria-label={`Xóa vị thế ${pos.symbol}`}
                            title="Xóa vị thế"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Investment Thesis Cards */}
            <div style={{ marginTop: 6 }}>
              <h3
                style={{
                  margin: '0 0 12px',
                  fontSize: 15.5,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <BookOpen size={16} style={{ color: 'var(--primary)' }} />
                <span>Luận điểm Đầu tư Dài hạn (Investment Thesis Vault)</span>
              </h3>

              <div className="os-grid-2">
                {filteredPositions.map((pos) => (
                  <article key={`thesis-${pos.id}`} className="os-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 10,
                        marginBottom: 10,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 16, fontWeight: 700 }}>{pos.symbol}</span>
                          <span className="os-badge info">{pos.assetClass}</span>
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                          {pos.name}
                        </div>
                      </div>

                      <span
                        className={`os-badge tabular ${pos.gainPct >= 0 ? 'ok' : 'urgent'}`}
                      >
                        <TrendingUp size={12} /> {pos.gainPct >= 0 ? '+' : ''}
                        {pos.gainPct}%
                      </span>
                    </div>

                    <p
                      style={{
                        margin: '0 0 14px',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--page)',
                        borderLeft: '3px solid var(--primary)',
                        fontSize: 13.5,
                        color: 'var(--text-2)',
                        lineHeight: 1.55,
                      }}
                    >
                      “{pos.thesis}”
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 12.5,
                        color: 'var(--muted)',
                        borderTop: '1px solid var(--border)',
                        paddingTop: 10,
                      }}
                    >
                      <span>
                        Thị giá: <strong style={{ color: 'var(--text)' }}><PrivacyValue amountVnd={pos.marketValueVnd} compact /></strong>{' '}
                        (Lời:{' '}
                        <PrivacyValue
                          amountVnd={pos.gainVnd}
                          rawText={formatSignedVnd(pos.gainVnd, true)}
                        />
                        )
                      </span>

                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEditModal(pos)}
                      >
                        <Edit3 size={12} /> Sửa luận điểm
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Add / Edit Investment Position Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Cập nhật Vị thế & Luận điểm Đầu tư' : 'Thêm Vị thế Đầu tư Mới'}
        subtitle="Mọi quyết định mua nắm giữ đều cần gắn liền với luận điểm rõ ràng và tỷ trọng mục tiêu."
        footer={
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ color: 'var(--danger-fg)' }}
                  onClick={() => {
                    const target = data.investments.find((i) => i.id === editingId);
                    if (target) handleDeletePosition(target);
                  }}
                >
                  <Trash2 size={14} /> Xóa vị thế
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                Hủy
              </button>
              <button type="submit" form="investment-position-form" className="btn btn-primary">
                {editingId ? 'Lưu cập nhật' : 'Thêm vào Danh mục'}
              </button>
            </div>
          </div>
        }
      >
        <form
          id="investment-position-form"
          onSubmit={handleSavePosition}
          style={{ display: 'flex', flexDirection: 'column', gap: 13 }}
        >
          <div className="os-grid-2">
            <div>
              <label className="os-field-label" htmlFor="inv-symbol-input">
                Mã tài sản / Ticker
              </label>
              <input
                id="inv-symbol-input"
                type="text"
                className="os-input"
                placeholder="VD: FPT / E1VFVN30 / XAU"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="inv-class-select">
                Lớp tài sản
              </label>
              <select
                id="inv-class-select"
                className="os-select"
                value={assetClass}
                onChange={(e) =>
                  setAssetClass(e.target.value as InvestmentPosition['assetClass'])
                }
              >
                {ASSET_CLASS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="os-field-label" htmlFor="inv-name-input">
              Tên đầy đủ của vị thế
            </label>
            <input
              id="inv-name-input"
              type="text"
              className="os-input"
              placeholder="VD: Chứng chỉ quỹ ETF VN30 tích sản dài hạn"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="os-grid-3" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="inv-cost-input">
                Giá vốn gốc (VND)
              </label>
              <input
                id="inv-cost-input"
                type="text"
                inputMode="numeric"
                className="os-input tabular"
                value={costBasisStr}
                onChange={(e) => setCostBasisStr(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="inv-market-input">
                Giá trị hiện tại (VND)
              </label>
              <input
                id="inv-market-input"
                type="text"
                inputMode="numeric"
                className="os-input tabular"
                value={marketValueStr}
                onChange={(e) => setMarketValueStr(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="inv-target-input">
                Tỷ trọng đích (%)
              </label>
              <input
                id="inv-target-input"
                type="number"
                min={0}
                max={100}
                step={1}
                className="os-input tabular"
                value={targetPctStr}
                onChange={(e) => setTargetPctStr(e.target.value)}
                required
              />
            </div>
          </div>

          <div
            style={{
              padding: '9px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--page)',
              border: '1px solid var(--border)',
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ color: 'var(--muted)' }}>Chênh lệch Lãi / Lỗ dự kiến:</span>
            <strong
              style={{
                color: modalPreviewGainVnd >= 0 ? 'var(--ok-fg)' : 'var(--danger-fg)',
              }}
            >
              <PrivacyValue
                amountVnd={modalPreviewGainVnd}
                rawText={formatSignedVnd(modalPreviewGainVnd, false)}
              />
            </strong>
          </div>

          <div>
            <label className="os-field-label" htmlFor="inv-thesis-textarea">
              Luận điểm Đầu tư (Vì sao mua & Khi nào mới bán?)
            </label>
            <textarea
              id="inv-thesis-textarea"
              className="os-textarea"
              rows={3}
              placeholder="Ghi rõ lợi thế cạnh tranh, động lực tăng trưởng dài hạn và điều kiện nắm giữ..."
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </>
  );
};
