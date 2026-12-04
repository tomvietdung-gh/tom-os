import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Edit3,
  ExternalLink,
  Flag,
  Layers,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { todayIso, useTomStore, type VentureProject } from '@tom-os/db';
import { EmptyState, KpiStrip, Modal, PrivacyValue, useTomUI } from '@tom-os/ui';
import {
  computeEffectiveHourlyVnd,
  formatNumericInput,
  formatSignedVnd,
  parseVndInput,
  VENTURE_STAGE_META,
} from './helpers';

type StageFilter = 'all' | VentureProject['stage'];

const STAGE_ORDER: VentureProject['stage'][] = ['scaling', 'launched', 'building', 'idea'];

export const VenturesView: React.FC = () => {
  const navigate = useNavigate();
  const {
    data,
    addVenture,
    updateVenture,
    deleteVenture,
    addTransaction,
  } = useTomStore();
  const { pushToast } = useTomUI();

  const [stageFilter, setStageFilter] = useState<StageFilter>('all');

  // Add / Edit Venture Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [stage, setStage] = useState<VentureProject['stage']>('building');
  const [revenueStr, setRevenueStr] = useState('15.000.000');
  const [costStr, setCostStr] = useState('500.000');
  const [hoursStr, setHoursStr] = useState('24');
  const [nextMilestone, setNextMilestone] = useState('');
  const [url, setUrl] = useState('');
  const [linkedAppSlug, setLinkedAppSlug] = useState('');

  const metrics = useMemo(() => {
    const totalRevenueVnd = data.ventures.reduce((s, v) => s + v.monthlyRevenueVnd, 0);
    const totalCostVnd = data.ventures.reduce((s, v) => s + v.monthlyCostVnd, 0);
    const totalNetProfitVnd = totalRevenueVnd - totalCostVnd;
    const totalHours = data.ventures.reduce((s, v) => s + v.hoursInvested, 0);
    const avgHourlyVnd = Math.round(totalNetProfitVnd / Math.max(1, totalHours));
    const marginPct =
      totalRevenueVnd > 0 ? Math.round((totalNetProfitVnd / totalRevenueVnd) * 100) : 0;

    return {
      totalRevenueVnd,
      totalCostVnd,
      totalNetProfitVnd,
      totalHours,
      avgHourlyVnd,
      marginPct,
    };
  }, [data.ventures]);

  const filteredVentures = useMemo(() => {
    const sorted = [...data.ventures].sort((a, b) => {
      const netA = a.monthlyRevenueVnd - a.monthlyCostVnd;
      const netB = b.monthlyRevenueVnd - b.monthlyCostVnd;
      if (netB !== netA) return netB - netA;
      return VENTURE_STAGE_META[b.stage].stepIndex - VENTURE_STAGE_META[a.stage].stepIndex;
    });
    if (stageFilter === 'all') return sorted;
    return sorted.filter((v) => v.stage === stageFilter);
  }, [data.ventures, stageFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setTagline('');
    setStage('building');
    setRevenueStr('0');
    setCostStr('300.000');
    setHoursStr('12');
    setNextMilestone('');
    setUrl('');
    setLinkedAppSlug('');
    setModalOpen(true);
  };

  const openEditModal = (ven: VentureProject) => {
    setEditingId(ven.id);
    setName(ven.name);
    setTagline(ven.tagline);
    setStage(ven.stage);
    setRevenueStr(formatNumericInput(ven.monthlyRevenueVnd));
    setCostStr(formatNumericInput(ven.monthlyCostVnd));
    setHoursStr(String(ven.hoursInvested));
    setNextMilestone(ven.nextMilestone);
    setUrl(ven.url ?? '');
    setLinkedAppSlug(ven.linkedAppSlug ?? '');
    setModalOpen(true);
  };

  const handleSaveVenture = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const payload: Omit<VentureProject, 'id'> = {
      name: cleanName,
      tagline:
        tagline.trim() ||
        'Sản phẩm số đòn bẩy cao được ươm tạo và vận hành từ Tom Ventures Lab.',
      stage,
      monthlyRevenueVnd: Math.max(0, parseVndInput(revenueStr)),
      monthlyCostVnd: Math.max(0, parseVndInput(costStr)),
      hoursInvested: Math.max(1, Math.round(Number(hoursStr) || 1)),
      nextMilestone:
        nextMilestone.trim() || 'Kiểm chứng khách hàng trả phí đầu tiên và tối ưu luồng tự động hóa',
      url: url.trim() || undefined,
      linkedAppSlug: linkedAppSlug.trim() || undefined,
    };

    if (editingId) {
      updateVenture(editingId, payload);
      pushToast({
        title: `Đã cập nhật dự án "${cleanName}"`,
        description: 'Chỉ số ROI và giá trị giờ công đã được đồng bộ.',
        tone: 'ok',
      });
    } else {
      addVenture(payload);
      pushToast({
        title: `Đã khởi tạo dự án "${cleanName}"`,
        description: 'Chào mừng sản phẩm mới gia nhập phòng thí nghiệm Tom Ventures.',
        tone: 'ok',
      });
    }

    setModalOpen(false);
  };

  const handleDeleteVenture = (ven: VentureProject) => {
    deleteVenture(ven.id);
    if (editingId === ven.id) setModalOpen(false);
    pushToast({
      title: `Đã xóa dự án "${ven.name}"`,
      tone: 'info',
    });
  };

  const handleQuickRecordMonthlyNet = (ven: VentureProject) => {
    const netVnd = ven.monthlyRevenueVnd - ven.monthlyCostVnd;
    if (netVnd <= 0) {
      pushToast({
        title: 'Dự án chưa có thặng dư dương',
        description: 'Hãy cập nhật doanh thu tháng khi dự án bắt đầu thu phí.',
        tone: 'warn',
      });
      return;
    }
    addTransaction({
      date: todayIso(0),
      type: 'income',
      amountVnd: netVnd,
      category: 'Side-Project / SaaS',
      title: `Dòng tiền ròng từ dự án ${ven.name}`,
      note: `Tự động ghi nhận từ Tom Ventures (${ven.hoursInvested}h tích lũy)`,
      ventureId: ven.id,
    });
    pushToast({
      title: `Đã hạch toán dòng tiền từ "${ven.name}"`,
      description: 'Giao dịch đã được ghi vào Sổ cái Dòng tiền & Thu chi.',
      tone: 'ok',
    });
  };

  const previewHourlyVnd = Math.round(
    (Math.max(0, parseVndInput(revenueStr)) - Math.max(0, parseVndInput(costStr))) /
      Math.max(1, Math.round(Number(hoursStr) || 1))
  );

  return (
    <>
      {/* 1. 4-Cell Ventures KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Tổng Doanh thu Ventures / tháng',
            value: <PrivacyValue amountVnd={metrics.totalRevenueVnd} compact />,
            badge: (
              <span className="os-badge ok">
                {data.ventures.filter((v) => v.monthlyRevenueVnd > 0).length} dự án tạo tiền
              </span>
            ),
            sub: (
              <span>
                Tổng thu gộp: <PrivacyValue amountVnd={metrics.totalRevenueVnd} />
              </span>
            ),
          },
          {
            label: 'Chi phí Hạ tầng & AI / tháng',
            value: <PrivacyValue amountVnd={metrics.totalCostVnd} compact />,
            badge: <span className="os-badge info">Chi phí biên thấp</span>,
            sub: (
              <span>
                Tổng chi vận hành: <PrivacyValue amountVnd={metrics.totalCostVnd} />
              </span>
            ),
          },
          {
            label: 'Lợi nhuận Ròng / tháng',
            value: (
              <span
                style={{
                  color: metrics.totalNetProfitVnd >= 0 ? 'var(--ok-fg)' : 'var(--danger-fg)',
                }}
              >
                <PrivacyValue
                  amountVnd={metrics.totalNetProfitVnd}
                  rawText={formatSignedVnd(metrics.totalNetProfitVnd, true)}
                />
              </span>
            ),
            badge: <span className="os-badge brand tabular">Biên {metrics.marginPct}%</span>,
            sub: (
              <span>
                Tương đương{' '}
                <PrivacyValue amountVnd={metrics.totalNetProfitVnd * 12} compact /> / năm
              </span>
            ),
          },
          {
            label: 'Giá trị Giờ công Bình quân',
            value: (
              <span>
                <PrivacyValue amountVnd={metrics.avgHourlyVnd} compact />
                <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--muted)' }}>
                  {' '}
                  / giờ
                </span>
              </span>
            ),
            badge: <span className="os-badge ok tabular">{metrics.totalHours}h đầu tư</span>,
            sub: (
              <span>
                Chi tiết: <PrivacyValue amountVnd={metrics.avgHourlyVnd} /> / giờ
              </span>
            ),
          },
        ]}
      />

      {/* 2. Stage Filter Bar + Primary Actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div className="os-chip-row" role="group" aria-label="Bộ lọc giai đoạn dự án">
          <button
            type="button"
            className={`os-chip ${stageFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStageFilter('all')}
          >
            Tất cả ({data.ventures.length})
          </button>
          {STAGE_ORDER.map((st) => {
            const count = data.ventures.filter((v) => v.stage === st).length;
            return (
              <button
                key={st}
                type="button"
                className={`os-chip ${stageFilter === st ? 'active' : ''}`}
                onClick={() => setStageFilter(st)}
              >
                {VENTURE_STAGE_META[st].label} ({count})
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => navigate('/studio')}
          >
            <Layers size={15} />
            <span>Mở App Studio</span>
          </button>

          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={15} />
            <span>Thêm Dự án Kiếm tiền</span>
          </button>
        </div>
      </div>

      {/* 3. Venture Cards Grid */}
      {filteredVentures.length === 0 ? (
        <EmptyState
          icon={<Rocket size={28} />}
          title="Chưa có dự án trong giai đoạn này"
          description="Biến ý tưởng thành Micro-SaaS, bộ công cụ AI hoặc sản phẩm số tạo dòng tiền tự động mỗi tháng."
          action={
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={15} /> Khởi tạo Venture mới
            </button>
          }
        />
      ) : (
        <div className="os-grid-2">
          {filteredVentures.map((ven) => {
            const stageMeta = VENTURE_STAGE_META[ven.stage];
            const netProfitVnd = ven.monthlyRevenueVnd - ven.monthlyCostVnd;
            const hourlyValueVnd = Math.round(
              (ven.monthlyRevenueVnd - ven.monthlyCostVnd) / Math.max(1, ven.hoursInvested)
            );

            return (
              <article
                key={ven.id}
                className="os-card"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
              >
                <div>
                  {/* Card Top Row: Stage Badge + Quick Edit/Delete */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className={stageMeta.badgeClass}>{stageMeta.label}</span>
                      <span className="os-badge tabular">
                        <Clock size={11} /> {ven.hoursInvested} giờ tích lũy
                      </span>
                    </div>

                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEditModal(ven)}
                        title="Chỉnh sửa thông số dự án"
                      >
                        <Edit3 size={13} />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28, color: 'var(--muted)' }}
                        onClick={() => handleDeleteVenture(ven)}
                        aria-label={`Xóa dự án ${ven.name}`}
                        title="Xóa dự án"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Venture Title & Tagline */}
                  <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>
                    {ven.name}
                  </h3>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
                    {ven.tagline}
                  </p>

                  {/* 4-Metric Financial & Leverage Readout */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 8,
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--page)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>
                        Doanh thu / tháng
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 700, marginTop: 2 }}>
                        <PrivacyValue amountVnd={ven.monthlyRevenueVnd} compact />
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--page)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>
                        Chi phí / tháng
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 600, marginTop: 2 }}>
                        <PrivacyValue amountVnd={ven.monthlyCostVnd} compact />
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--page)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>
                        Lợi nhuận ròng / tháng
                      </div>
                      <div
                        style={{
                          fontSize: 14.5,
                          fontWeight: 700,
                          marginTop: 2,
                          color: netProfitVnd >= 0 ? 'var(--ok-fg)' : 'var(--danger-fg)',
                        }}
                      >
                        <PrivacyValue
                          amountVnd={netProfitVnd}
                          rawText={formatSignedVnd(netProfitVnd, true)}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--primary-light)',
                        border: '1px solid var(--primary-border)',
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--primary-text)',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Zap size={11} /> Hiệu suất (₫ / giờ)
                      </div>
                      <div
                        style={{
                          fontSize: 14.5,
                          fontWeight: 700,
                          marginTop: 2,
                          color: 'var(--primary-text)',
                        }}
                      >
                        <PrivacyValue amountVnd={hourlyValueVnd} compact />
                        <span style={{ fontSize: 11.5, fontWeight: 600 }}> / giờ</span>
                      </div>
                    </div>
                  </div>

                  {/* Next Milestone Callout */}
                  <div
                    style={{
                      padding: '9px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface-2)',
                      fontSize: 12.5,
                      color: 'var(--text-2)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <Flag
                      size={14}
                      style={{ color: 'var(--primary)', marginTop: 2, flexShrink: 0 }}
                    />
                    <div>
                      <strong style={{ color: 'var(--text)' }}>Cột mốc tiếp theo:</strong>{' '}
                      {ven.nextMilestone}
                    </div>
                  </div>
                </div>

                {/* Footer Links: External Product Link, App Studio Link, Cashflow Sync */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {ven.url && (
                      <a
                        href={ven.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm"
                      >
                        <ExternalLink size={12} />
                        <span>Mở sản phẩm</span>
                      </a>
                    )}

                    {ven.linkedAppSlug ? (
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => navigate(`/apps/run/${ven.linkedAppSlug}`)}
                      >
                        <Sparkles size={12} />
                        <span>Chạy trên OS</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => navigate('/studio')}
                      >
                        <Layers size={12} />
                        <span>Gắn App Studio</span>
                      </button>
                    )}
                  </div>

                  {netProfitVnd > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--ok-fg)' }}
                      onClick={() => handleQuickRecordMonthlyNet(ven)}
                      title="Ghi nhận lợi nhuận tháng này vào Sổ cái Dòng tiền"
                    >
                      <Plus size={12} /> Hạch toán thu nhập
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Venture Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Cập nhật Dự án trong Tom Ventures' : 'Khởi tạo Dự án Kiếm tiền Mới'}
        subtitle="Đo lường rạch ròi doanh thu định kỳ, chi phí vận hành và đòn bẩy giá trị trên mỗi giờ công đầu tư."
        maxWidth={600}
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
                    const target = data.ventures.find((v) => v.id === editingId);
                    if (target) handleDeleteVenture(target);
                  }}
                >
                  <Trash2 size={14} /> Xóa dự án
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                Hủy
              </button>
              <button type="submit" form="venture-project-form" className="btn btn-primary">
                {editingId ? 'Lưu cập nhật' : 'Tạo dự án'}
              </button>
            </div>
          </div>
        }
      >
        <form
          id="venture-project-form"
          onSubmit={handleSaveVenture}
          style={{ display: 'flex', flexDirection: 'column', gap: 13 }}
        >
          <div className="os-grid-2">
            <div>
              <label className="os-field-label" htmlFor="ven-name-input">
                Tên dự án / Sản phẩm số
              </label>
              <input
                id="ven-name-input"
                type="text"
                className="os-input"
                placeholder="VD: AI Workflow Studio Pro"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="ven-stage-select">
                Giai đoạn phát triển (Stage)
              </label>
              <select
                id="ven-stage-select"
                className="os-select"
                value={stage}
                onChange={(e) => setStage(e.target.value as VentureProject['stage'])}
              >
                <option value="idea">idea — Ý tưởng & Thẩm định</option>
                <option value="building">building — Đang dựng MVP</option>
                <option value="launched">launched — Đã ra mắt & Có khách</option>
                <option value="scaling">scaling — Đang nhân rộng doanh thu</option>
              </select>
            </div>
          </div>

          <div>
            <label className="os-field-label" htmlFor="ven-tagline-input">
              Tuyên ngôn giá trị ngắn gọn (Tagline)
            </label>
            <input
              id="ven-tagline-input"
              type="text"
              className="os-input"
              placeholder="Giải quyết nỗi đau gì và kiếm tiền theo mô hình nào?"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>

          <div className="os-grid-3" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="ven-rev-input">
                Doanh thu / tháng (VND)
              </label>
              <input
                id="ven-rev-input"
                type="text"
                inputMode="numeric"
                className="os-input tabular"
                value={revenueStr}
                onChange={(e) => setRevenueStr(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="ven-cost-input">
                Chi phí / tháng (VND)
              </label>
              <input
                id="ven-cost-input"
                type="text"
                inputMode="numeric"
                className="os-input tabular"
                value={costStr}
                onChange={(e) => setCostStr(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="ven-hours-input">
                Tổng số giờ đã đầu tư
              </label>
              <input
                id="ven-hours-input"
                type="number"
                min={1}
                step={1}
                className="os-input tabular"
                value={hoursStr}
                onChange={(e) => setHoursStr(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Live Effective Hourly Value Preview */}
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--primary-light)',
              border: '1px solid var(--primary-border)',
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ color: 'var(--text-2)', fontWeight: 500 }}>
              Giá trị Giờ công Hiệu quả dự kiến (₫ / giờ):
            </span>
            <strong style={{ color: 'var(--primary-text)' }}>
              <PrivacyValue amountVnd={previewHourlyVnd} /> / giờ
            </strong>
          </div>

          <div>
            <label className="os-field-label" htmlFor="ven-milestone-input">
              Cột mốc đòn bẩy tiếp theo (Next Milestone)
            </label>
            <input
              id="ven-milestone-input"
              type="text"
              className="os-input"
              placeholder="VD: Chạm 100 khách hàng trả phí định kỳ hàng tháng"
              value={nextMilestone}
              onChange={(e) => setNextMilestone(e.target.value)}
              required
            />
          </div>

          <div className="os-grid-2">
            <div>
              <label className="os-field-label" htmlFor="ven-url-input">
                URL sản phẩm thực tế (tùy chọn)
              </label>
              <input
                id="ven-url-input"
                type="url"
                className="os-input"
                placeholder="https://..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="ven-app-slug-select">
                Liên kết App trong App Studio (tùy chọn)
              </label>
              <select
                id="ven-app-slug-select"
                className="os-select"
                value={linkedAppSlug}
                onChange={(e) => setLinkedAppSlug(e.target.value)}
              >
                <option value="">— Chưa liên kết —</option>
                {data.customApps.map((app) => (
                  <option key={app.id} value={app.slug}>
                    {app.name} (/{app.slug})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
};

// Re-export helper so callers can use exact formula if needed
export { computeEffectiveHourlyVnd };
