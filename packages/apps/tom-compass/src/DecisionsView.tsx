import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  Pencil,
  Plus,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { todayIso, useTomStore, type DecisionRecord } from '@tom-os/db';
import { EmptyState, KpiStrip, Modal, useTomUI } from '@tom-os/ui';
import {
  catPillStyle,
  DECISION_DOMAINS,
  DECISION_STATUS_META,
  formatDateVi,
} from './helpers';

export interface DecisionsViewProps {
  openNewDecisionModal: boolean;
  onOpenNewDecisionModal: () => void;
  onCloseNewDecisionModal: () => void;
}

const DOMAIN_CAT_MAP: Record<DecisionRecord['domain'], number> = {
  'Sản phẩm & Sự nghiệp': 0,
  'Đầu tư & Tài sản': 2,
  'Cuộc sống & Quan hệ': 6,
};

export const DecisionsView: React.FC<DecisionsViewProps> = ({
  openNewDecisionModal,
  onOpenNewDecisionModal,
  onCloseNewDecisionModal,
}) => {
  const { data, addDecision, updateDecision } = useTomStore();
  const { pushToast } = useTomUI();

  const today = todayIso(0);

  // Filters
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | DecisionRecord['status']
  >('ALL');
  const [domainFilter, setDomainFilter] = useState<
    'ALL' | DecisionRecord['domain']
  >('ALL');

  // New Decision Modal State
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState<DecisionRecord['domain']>(
    'Sản phẩm & Sự nghiệp'
  );
  const [decDate, setDecDate] = useState(today);
  const [reviewDate, setReviewDate] = useState(todayIso(90));
  const [context, setContext] = useState('');
  const [chosenOption, setChosenOption] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [downsideRisk, setDownsideRisk] = useState('');
  const [initialStatus, setInitialStatus] =
    useState<DecisionRecord['status']>('active');
  const [initialReflection, setInitialReflection] = useState('');

  // Reflection / Review Modal State
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewStatusDraft, setReviewStatusDraft] =
    useState<DecisionRecord['status']>('validated');
  const [reviewReflectionDraft, setReviewReflectionDraft] = useState('');
  const [reviewNextDateDraft, setReviewNextDateDraft] = useState('');

  const reviewingDecision = useMemo(
    () =>
      reviewingId
        ? data.decisions.find((d) => d.id === reviewingId) ?? null
        : null,
    [data.decisions, reviewingId]
  );

  const openReflectionModal = (dec: DecisionRecord) => {
    setReviewingId(dec.id);
    setReviewStatusDraft(dec.status);
    setReviewReflectionDraft(dec.reflection ?? '');
    setReviewNextDateDraft(dec.reviewDate);
  };

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingDecision) return;

    updateDecision(reviewingDecision.id, {
      status: reviewStatusDraft,
      reflection: reviewReflectionDraft.trim() || undefined,
      reviewDate: reviewNextDateDraft || reviewingDecision.reviewDate,
    });

    setReviewingId(null);
    pushToast({
      title: 'Đã lưu phản tư & cập nhật Quyết định',
      description: `${reviewingDecision.title} → ${DECISION_STATUS_META[reviewStatusDraft].label}`,
      tone: 'ok',
    });
  };

  const resetNewDecisionForm = () => {
    setTitle('');
    setDomain('Sản phẩm & Sự nghiệp');
    setDecDate(today);
    setReviewDate(todayIso(90));
    setContext('');
    setChosenOption('');
    setExpectedOutcome('');
    setDownsideRisk('');
    setInitialStatus('active');
    setInitialReflection('');
  };

  const handleCreateDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !chosenOption.trim()) {
      pushToast({
        title: 'Vui lòng điền tiêu đề và phương án lựa chọn',
        tone: 'warn',
      });
      return;
    }

    addDecision({
      title: title.trim(),
      date: decDate || today,
      domain,
      context:
        context.trim() ||
        'Ghi nhận quyết định tại thời điểm ra lựa chọn để tránh thiên kiến nhận thức muộn.',
      chosenOption: chosenOption.trim(),
      expectedOutcome:
        expectedOutcome.trim() || 'Tạo đòn bẩy tích lũy tích cực trong dài hạn.',
      downsideRisk:
        downsideRisk.trim() || 'Rủi ro trong ngưỡng kiểm soát an toàn.',
      reviewDate: reviewDate || todayIso(90),
      status: initialStatus,
      reflection: initialReflection.trim() || undefined,
    });

    const savedTitle = title.trim();
    resetNewDecisionForm();
    onCloseNewDecisionModal();

    pushToast({
      title: 'Đã ghi vào Nhật ký Quyết định Chiến lược',
      description: savedTitle,
      tone: 'ok',
    });
  };

  const stats = useMemo(() => {
    const total = data.decisions.length;
    const activeCount = data.decisions.filter(
      (d) => d.status === 'active'
    ).length;
    const validatedCount = data.decisions.filter(
      (d) => d.status === 'validated'
    ).length;
    const lessonCount = data.decisions.filter(
      (d) => d.status === 'lesson_learned'
    ).length;
    const dueReviewCount = data.decisions.filter(
      (d) => d.status === 'active' && d.reviewDate <= today
    ).length;
    return { total, activeCount, validatedCount, lessonCount, dueReviewCount };
  }, [data.decisions, today]);

  const filteredDecisions = useMemo(() => {
    return data.decisions.filter((dec) => {
      if (statusFilter !== 'ALL' && dec.status !== statusFilter) return false;
      if (domainFilter !== 'ALL' && dec.domain !== domainFilter) return false;
      return true;
    });
  }, [data.decisions, domainFilter, statusFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Quyết định đã lưu trữ',
            value: <span className="tabular">{stats.total}</span>,
            sub: 'Chống thiên kiến nhận thức muộn (Hindsight Bias)',
            badge: <Scale size={14} style={{ color: 'var(--primary)' }} />,
          },
          {
            label: 'Đang theo dõi kiểm chứng',
            value: <span className="tabular">{stats.activeCount}</span>,
            sub:
              stats.dueReviewCount > 0
                ? `${stats.dueReviewCount} quyết định đã đến hạn rà soát`
                : 'Đang trong chu kỳ quan sát kết quả',
            badge: <Compass size={14} style={{ color: 'var(--info-fg)' }} />,
          },
          {
            label: 'Đã kiểm chứng đúng đắn',
            value: <span className="tabular">{stats.validatedCount}</span>,
            sub: 'Luận điểm ban đầu mang lại hiệu quả thực tế',
            badge: <Award size={14} style={{ color: 'var(--ok-fg)' }} />,
          },
          {
            label: 'Bài học kinh nghiệm quý',
            value: <span className="tabular">{stats.lessonCount}</span>,
            sub: 'Tinh chỉnh tư duy sắc bén hơn cho lần tới',
            badge: <BookOpen size={14} style={{ color: 'var(--warn-fg)' }} />,
          },
        ]}
      />

      {/* Filter Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div
          className="os-chip-row"
          role="group"
          aria-label="Lọc trạng thái quyết định"
        >
          {(
            [
              { id: 'ALL', label: 'Tất cả', count: data.decisions.length },
              {
                id: 'active',
                label: 'Đang theo dõi',
                count: stats.activeCount,
              },
              {
                id: 'validated',
                label: 'Đã kiểm chứng',
                count: stats.validatedCount,
              },
              {
                id: 'lesson_learned',
                label: 'Bài học đúc kết',
                count: stats.lessonCount,
              },
            ] as const
          ).map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                className={`os-chip ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => setStatusFilter(chip.id)}
              >
                <span>{chip.label}</span>
                <span className="tabular" style={{ opacity: 0.75 }}>
                  ({chip.count})
                </span>
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <select
            aria-label="Lọc lĩnh vực quyết định"
            className="os-select"
            style={{ width: 'auto', height: 34, fontSize: 12.5 }}
            value={domainFilter}
            onChange={(e) =>
              setDomainFilter(
                e.target.value as 'ALL' | DecisionRecord['domain']
              )
            }
          >
            <option value="ALL">Tất cả lĩnh vực</option>
            {DECISION_DOMAINS.map((dom) => (
              <option key={dom} value={dom}>
                {dom}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              resetNewDecisionForm();
              onOpenNewDecisionModal();
            }}
          >
            <Plus size={15} />
            + Ghi nhận Quyết định
          </button>
        </div>
      </div>

      {/* Decision Records List */}
      {filteredDecisions.length === 0 ? (
        <EmptyState
          icon={<Scale size={28} />}
          title="Chưa có Quyết định nào khớp bộ lọc"
          description="Mỗi khi đứng trước ngã rẽ lớn về Sản phẩm, Đầu tư hay Gia đình, hãy ghi lại luận điểm và rủi ro tại thời điểm ra quyết định để rèn giũa trực giác chiến lược."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                resetNewDecisionForm();
                onOpenNewDecisionModal();
              }}
            >
              <Plus size={15} />
              + Ghi nhận Quyết định đầu tiên
            </button>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredDecisions.map((dec) => {
            const statusMeta = DECISION_STATUS_META[dec.status];
            const catIdx = DOMAIN_CAT_MAP[dec.domain] ?? 0;
            const isDueForReview =
              dec.status === 'active' && dec.reviewDate <= today;

            return (
              <article key={dec.id} className="os-card">
                {/* Header Row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span className="os-badge" style={catPillStyle(catIdx)}>
                      {dec.domain}
                    </span>
                    <span className={`os-badge ${statusMeta.badgeClass}`}>
                      {statusMeta.label}
                    </span>
                    <span className="os-badge tabular">
                      Ngày chốt: {formatDateVi(dec.date)}
                    </span>
                    <span
                      className={`os-badge tabular ${
                        isDueForReview ? 'warn' : ''
                      }`}
                    >
                      <Calendar size={11} />
                      {isDueForReview
                        ? `Đến hạn rà soát: ${formatDateVi(dec.reviewDate)}`
                        : `Rà soát: ${formatDateVi(dec.reviewDate)}`}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <select
                      aria-label={`Trạng thái quyết định ${dec.title}`}
                      className="os-select"
                      style={{
                        width: 'auto',
                        height: 30,
                        padding: '0 9px',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                      value={dec.status}
                      onChange={(e) => {
                        const next = e.target.value as DecisionRecord['status'];
                        updateDecision(dec.id, { status: next });
                        pushToast({
                          title: 'Đã cập nhật trạng thái quyết định',
                          description: `${dec.title} → ${DECISION_STATUS_META[next].label}`,
                        });
                      }}
                    >
                      <option value="active">Đang theo dõi</option>
                      <option value="validated">Đã kiểm chứng đúng</option>
                      <option value="lesson_learned">Bài học đúc kết</option>
                    </select>

                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => openReflectionModal(dec)}
                    >
                      <Pencil size={12} />
                      Phản tư & Kiểm chứng
                    </button>
                  </div>
                </div>

                {/* Title */}
                <h3
                  style={{
                    margin: '0 0 14px',
                    fontSize: 17.5,
                    fontWeight: 600,
                    lineHeight: 1.38,
                    color: 'var(--text)',
                  }}
                >
                  {dec.title}
                </h3>

                {/* 2x2 Executive Thesis Breakdown */}
                <div className="os-grid-2" style={{ gap: 12 }}>
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--page)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: 'var(--muted)',
                        marginBottom: 4,
                      }}
                    >
                      1. Bối cảnh & Bài toán gốc
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        lineHeight: 1.55,
                        color: 'var(--text-2)',
                      }}
                    >
                      {dec.context}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--primary-light)',
                      border: '1px solid var(--primary-border)',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: 'var(--primary-text)',
                        marginBottom: 4,
                      }}
                    >
                      2. Phương án đã lựa chọn
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 500,
                        lineHeight: 1.55,
                        color: 'var(--text)',
                      }}
                    >
                      {dec.chosenOption}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--page)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: 'var(--ok-fg)',
                        marginBottom: 4,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <CheckCircle2 size={12} />
                      3. Kỳ vọng kết quả (Upside Thesis)
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        lineHeight: 1.55,
                        color: 'var(--text-2)',
                      }}
                    >
                      {dec.expectedOutcome}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--page)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: 'var(--warn-fg)',
                        marginBottom: 4,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <ShieldAlert size={12} />
                      4. Rủi ro mặt trái chấp nhận (Downside)
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        lineHeight: 1.55,
                        color: 'var(--text-2)',
                      }}
                    >
                      {dec.downsideRisk}
                    </div>
                  </div>
                </div>

                {/* Reflection Note Section */}
                {dec.reflection ? (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface-2)',
                      borderLeft: '3.5px solid var(--seg-3)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: 'var(--text)',
                          marginBottom: 3,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Sparkles size={13} style={{ color: 'var(--primary)' }} />
                        Ghi chú Phản tư & Kiểm chứng thực tế
                      </div>
                      <div
                        style={{
                          fontSize: 13.5,
                          lineHeight: 1.55,
                          color: 'var(--text-2)',
                        }}
                      >
                        {dec.reflection}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => openReflectionModal(dec)}
                    >
                      Sửa
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      borderTop: '1px dashed var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12.5,
                        color: 'var(--muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      {isDueForReview && (
                        <AlertTriangle
                          size={13}
                          style={{ color: 'var(--warn-fg)' }}
                        />
                      )}
                      Chưa có ghi chú phản tư hậu kiểm cho quyết định này.
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openReflectionModal(dec)}
                    >
                      + Bổ sung phản tư thực tế
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Add Strategic Decision */}
      <Modal
        open={openNewDecisionModal}
        onClose={onCloseNewDecisionModal}
        title="Ghi nhận Quyết định Chiến lược mới"
        subtitle="Lưu lại bối cảnh, luận điểm kỳ vọng và rủi ro ngay lúc ra quyết định để mài sắc tư duy dài hạn."
        maxWidth={650}
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={onCloseNewDecisionModal}
            >
              Hủy
            </button>
            <button
              type="submit"
              form="add-decision-form"
              className="btn btn-primary"
            >
              Lưu vào Nhật ký Quyết định
            </button>
          </>
        }
      >
        <form
          id="add-decision-form"
          onSubmit={handleCreateDecision}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label className="os-field-label" htmlFor="dec-title">
              Tên Quyết định lớn
            </label>
            <input
              id="dec-title"
              type="text"
              className="os-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Tái cơ cấu 30% danh mục sang ETF tăng trưởng & Vàng tích sản..."
              required
            />
          </div>

          <div className="os-grid-3" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="dec-domain">
                Lĩnh vực
              </label>
              <select
                id="dec-domain"
                className="os-select"
                value={domain}
                onChange={(e) =>
                  setDomain(e.target.value as DecisionRecord['domain'])
                }
              >
                {DECISION_DOMAINS.map((dom) => (
                  <option key={dom} value={dom}>
                    {dom}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="os-field-label" htmlFor="dec-date">
                Ngày ra quyết định
              </label>
              <input
                id="dec-date"
                type="date"
                className="os-input tabular"
                value={decDate}
                onChange={(e) => setDecDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="dec-review-date">
                Ngày hẹn hậu kiểm
              </label>
              <input
                id="dec-review-date"
                type="date"
                className="os-input tabular"
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="os-chip-row">
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              Chọn nhanh chu kỳ hậu kiểm:
            </span>
            {[
              { label: '+30 ngày', days: 30 },
              { label: '+90 ngày (1 Quý)', days: 90 },
              { label: '+180 ngày (6 Tháng)', days: 180 },
              { label: '+1 năm', days: 365 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="os-chip"
                onClick={() => setReviewDate(todayIso(preset.days))}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div>
            <label className="os-field-label" htmlFor="dec-context">
              1. Bối cảnh & Vấn đề cần giải quyết
            </label>
            <textarea
              id="dec-context"
              className="os-textarea"
              rows={2}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Điều gì đang diễn ra khiến bạn cần đưa ra lựa chọn này?"
            />
          </div>

          <div>
            <label className="os-field-label" htmlFor="dec-chosen">
              2. Phương án đã chọn (Chosen Option)
            </label>
            <textarea
              id="dec-chosen"
              className="os-textarea"
              rows={2}
              value={chosenOption}
              onChange={(e) => setChosenOption(e.target.value)}
              placeholder="Ghi rõ quyết định dứt khoát và nguyên tắc thực hiện..."
              required
            />
          </div>

          <div className="os-grid-2" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="dec-outcome">
                3. Kỳ vọng kết quả (Expected Outcome)
              </label>
              <textarea
                id="dec-outcome"
                className="os-textarea"
                rows={2}
                value={expectedOutcome}
                onChange={(e) => setExpectedOutcome(e.target.value)}
                placeholder="Chỉ số hoặc trạng thái thành công kỳ vọng sau 3–12 tháng..."
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="dec-risk">
                4. Rủi ro mặt trái chấp nhận (Downside Risk)
              </label>
              <textarea
                id="dec-risk"
                className="os-textarea"
                rows={2}
                value={downsideRisk}
                onChange={(e) => setDownsideRisk(e.target.value)}
                placeholder="Trường hợp xấu nhất là gì và vì sao bạn vẫn chấp nhận được?"
              />
            </div>
          </div>

          <div className="os-grid-2" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="dec-init-status">
                Trạng thái hiện tại
              </label>
              <select
                id="dec-init-status"
                className="os-select"
                value={initialStatus}
                onChange={(e) =>
                  setInitialStatus(e.target.value as DecisionRecord['status'])
                }
              >
                <option value="active">Đang theo dõi (Active)</option>
                <option value="validated">Đã kiểm chứng đúng (Validated)</option>
                <option value="lesson_learned">
                  Bài học đúc kết (Lesson Learned)
                </option>
              </select>
            </div>

            <div>
              <label className="os-field-label" htmlFor="dec-init-ref">
                Ghi chú phản tư ban đầu (tuỳ chọn)
              </label>
              <input
                id="dec-init-ref"
                type="text"
                className="os-input"
                value={initialReflection}
                onChange={(e) => setInitialReflection(e.target.value)}
                placeholder="Cảm nhận tâm lý hoặc bài học rút ra..."
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: Review & Reflection Modal */}
      <Modal
        open={Boolean(reviewingDecision)}
        onClose={() => setReviewingId(null)}
        title="Kiểm chứng & Đúc kết Phản tư Quyết định"
        subtitle={reviewingDecision?.title}
        maxWidth={580}
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setReviewingId(null)}
            >
              Đóng
            </button>
            <button
              type="submit"
              form="review-decision-form"
              className="btn btn-primary"
            >
              Lưu kết quả phản tư
            </button>
          </>
        }
      >
        {reviewingDecision && (
          <form
            id="review-decision-form"
            onSubmit={handleSaveReflection}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--page)',
                border: '1px solid var(--border)',
                fontSize: 13,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div>
                <strong style={{ color: 'var(--text)' }}>
                  Phương án ban đầu ({formatDateVi(reviewingDecision.date)}):{' '}
                </strong>
                <span style={{ color: 'var(--text-2)' }}>
                  {reviewingDecision.chosenOption}
                </span>
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>
                  Kỳ vọng lúc chốt:{' '}
                </strong>
                <span style={{ color: 'var(--text-2)' }}>
                  {reviewingDecision.expectedOutcome}
                </span>
              </div>
            </div>

            <div className="os-grid-2" style={{ gap: 10 }}>
              <div>
                <label className="os-field-label" htmlFor="rev-status">
                  Đánh giá trạng thái hậu kiểm
                </label>
                <select
                  id="rev-status"
                  className="os-select"
                  value={reviewStatusDraft}
                  onChange={(e) =>
                    setReviewStatusDraft(
                      e.target.value as DecisionRecord['status']
                    )
                  }
                >
                  <option value="active">Đang theo dõi tiếp</option>
                  <option value="validated">Đã kiểm chứng đúng đắn</option>
                  <option value="lesson_learned">
                    Bài học đúc kết cần điều chỉnh
                  </option>
                </select>
              </div>

              <div>
                <label className="os-field-label" htmlFor="rev-next-date">
                  Ngày rà soát tiếp theo / Ngày chốt
                </label>
                <input
                  id="rev-next-date"
                  type="date"
                  className="os-input tabular"
                  value={reviewNextDateDraft}
                  onChange={(e) => setReviewNextDateDraft(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="os-field-label" htmlFor="rev-reflection">
                Đúc kết thực tế & Bài học chiến lược (Reflection)
              </label>
              <textarea
                id="rev-reflection"
                className="os-textarea"
                rows={4}
                value={reviewReflectionDraft}
                onChange={(e) => setReviewReflectionDraft(e.target.value)}
                placeholder="Kết quả thực tế diễn ra thế nào so với kỳ vọng? Luận điểm nào đúng, giả định nào sai và nguyên tắc nào rút ra cho tương lai?"
              />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
