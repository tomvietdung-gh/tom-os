import React, { useMemo, useState } from 'react';
import {
  Compass,
  Flag,
  Layers,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  uid,
  useTomStore,
  type GoalObjective,
  type KeyResult,
  type LifePillar,
} from '@tom-os/db';
import { EmptyState, KpiStrip, Modal, useTomUI } from '@tom-os/ui';
import {
  calcGoalCompletionPct,
  calcKrPct,
  catPillStyle,
  formatDateVi,
  GOAL_PERIODS,
  GOAL_STATUS_META,
  PILLAR_META,
} from './helpers';

export interface GoalsViewProps {
  openNewGoalModal: boolean;
  onOpenNewGoalModal: () => void;
  onCloseNewGoalModal: () => void;
  openNorthStarModal: boolean;
  onOpenNorthStarModal: () => void;
  onCloseNorthStarModal: () => void;
}

interface DraftKrRow {
  tempId: string;
  title: string;
  current: string;
  target: string;
  unit: string;
}

function createDraftKrRow(unit = '%', target = '100'): DraftKrRow {
  return {
    tempId: uid('draft-kr'),
    title: '',
    current: '0',
    target,
    unit,
  };
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  openNewGoalModal,
  onOpenNewGoalModal,
  onCloseNewGoalModal,
  openNorthStarModal,
  onOpenNorthStarModal,
  onCloseNorthStarModal,
}) => {
  const {
    data,
    updateProfile,
    addGoal,
    updateGoal,
    updateKeyResult,
    deleteGoal,
  } = useTomStore();
  const { pushToast } = useTomUI();

  const [periodFilter, setPeriodFilter] = useState<'ALL' | GoalObjective['period']>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // North Star Edit Modal State
  const [nsDraft, setNsDraft] = useState(data.profile.northStar);
  const [missionDraft, setMissionDraft] = useState(data.profile.missionStatement);
  const [principlesDraft, setPrinciplesDraft] = useState<string[]>(data.profile.principles);

  const handleOpenNorthStar = () => {
    setNsDraft(data.profile.northStar);
    setMissionDraft(data.profile.missionStatement);
    setPrinciplesDraft(
      data.profile.principles.length > 0 ? [...data.profile.principles] : ['']
    );
    onOpenNorthStarModal();
  };

  // Sync draft if opened from PageHeader action
  React.useEffect(() => {
    if (openNorthStarModal) {
      setNsDraft(data.profile.northStar);
      setMissionDraft(data.profile.missionStatement);
      setPrinciplesDraft(
        data.profile.principles.length > 0 ? [...data.profile.principles] : ['']
      );
    }
  }, [
    openNorthStarModal,
    data.profile.northStar,
    data.profile.missionStatement,
    data.profile.principles,
  ]);

  const handleSaveNorthStar = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPrinciples = principlesDraft
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (!nsDraft.trim()) {
      pushToast({
        title: 'Vui lòng nhập tuyên ngôn North Star',
        tone: 'warn',
      });
      return;
    }
    updateProfile({
      northStar: nsDraft.trim(),
      missionStatement: missionDraft.trim(),
      principles: cleanedPrinciples,
    });
    onCloseNorthStarModal();
    pushToast({
      title: 'Đã cập nhật Kim chỉ nam',
      description: 'Tầm nhìn North Star và bộ nguyên tắc sống đã được lưu.',
      tone: 'ok',
    });
  };

  // Update KR Modal State
  const [krModalState, setKrModalState] = useState<{
    goalId: string;
    krId: string;
    mode: 'update' | 'add_kr';
  } | null>(null);
  const [krValueInput, setKrValueInput] = useState<string>('0');
  const [newKrTitle, setNewKrTitle] = useState('');
  const [newKrTarget, setNewKrTarget] = useState('100');
  const [newKrCurrent, setNewKrCurrent] = useState('0');
  const [newKrUnit, setNewKrUnit] = useState('%');

  const activeKrGoal = useMemo(
    () =>
      krModalState
        ? data.goals.find((g) => g.id === krModalState.goalId) ?? null
        : null,
    [data.goals, krModalState]
  );

  const activeKrItem = useMemo<KeyResult | null>(() => {
    if (!activeKrGoal || !krModalState) return null;
    return (
      activeKrGoal.keyResults.find((k) => k.id === krModalState.krId) ??
      activeKrGoal.keyResults[0] ??
      null
    );
  }, [activeKrGoal, krModalState]);

  const openUpdateKrModal = (goal: GoalObjective, kr?: KeyResult) => {
    const targetKr =
      kr ??
      goal.keyResults.find((item) => item.current < item.target) ??
      goal.keyResults[0];
    if (!targetKr) {
      setKrModalState({ goalId: goal.id, krId: '', mode: 'add_kr' });
      setNewKrTitle('');
      setNewKrCurrent('0');
      setNewKrTarget('100');
      setNewKrUnit('%');
      return;
    }
    setKrModalState({ goalId: goal.id, krId: targetKr.id, mode: 'update' });
    setKrValueInput(String(targetKr.current));
    setNewKrTitle('');
    setNewKrCurrent('0');
    setNewKrTarget('100');
    setNewKrUnit('%');
  };

  const handleSelectKrInModal = (krId: string) => {
    if (!activeKrGoal) return;
    const found = activeKrGoal.keyResults.find((k) => k.id === krId);
    setKrModalState((prev) => (prev ? { ...prev, krId } : null));
    if (found) {
      setKrValueInput(String(found.current));
    }
  };

  const handleSaveKrModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKrGoal || !krModalState) return;

    if (krModalState.mode === 'add_kr') {
      if (!newKrTitle.trim()) {
        pushToast({ title: 'Vui lòng nhập tên Key Result', tone: 'warn' });
        return;
      }
      const parsedCurrent = Number(newKrCurrent) || 0;
      const parsedTarget = Math.max(0.01, Number(newKrTarget) || 100);
      const createdKr: KeyResult = {
        id: uid('kr'),
        title: newKrTitle.trim(),
        current: parsedCurrent,
        target: parsedTarget,
        unit: newKrUnit.trim() || '%',
      };
      updateGoal(activeKrGoal.id, {
        keyResults: [...activeKrGoal.keyResults, createdKr],
      });
      setKrModalState(null);
      pushToast({
        title: 'Đã bổ sung Key Result mới',
        description: createdKr.title,
        tone: 'ok',
      });
      return;
    }

    if (!activeKrItem) return;
    const numeric = Number(krValueInput);
    if (Number.isNaN(numeric) || numeric < 0) {
      pushToast({ title: 'Giá trị tiến độ không hợp lệ', tone: 'warn' });
      return;
    }
    updateKeyResult(activeKrGoal.id, activeKrItem.id, numeric);
    setKrModalState(null);
    pushToast({
      title: 'Đã cập nhật tiến độ KR',
      description: `${activeKrItem.title}: ${numeric}/${activeKrItem.target} ${activeKrItem.unit}`,
      tone: 'ok',
    });
  };

  // Add Goal Modal State
  const [goalTitle, setGoalTitle] = useState('');
  const [goalPeriod, setGoalPeriod] = useState<GoalObjective['period']>('Q4/2026');
  const [goalPillar, setGoalPillar] = useState<LifePillar>('platform');
  const [goalStatus, setGoalStatus] = useState<GoalObjective['status']>('on_track');
  const [goalWhy, setGoalWhy] = useState('');
  const [draftKrs, setDraftKrs] = useState<DraftKrRow[]>([
    createDraftKrRow('%', '100'),
    createDraftKrRow('sản phẩm', '3'),
  ]);

  const resetGoalForm = () => {
    setGoalTitle('');
    setGoalPeriod(periodFilter === 'ALL' ? 'Q4/2026' : periodFilter);
    setGoalPillar('platform');
    setGoalStatus('on_track');
    setGoalWhy('');
    setDraftKrs([
      createDraftKrRow('%', '100'),
      createDraftKrRow('kết quả', '5'),
    ]);
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) {
      pushToast({ title: 'Vui lòng nhập tên Mục tiêu (Objective)', tone: 'warn' });
      return;
    }
    const validKrs: KeyResult[] = draftKrs
      .filter((row) => row.title.trim().length > 0)
      .map((row) => ({
        id: uid('kr'),
        title: row.title.trim(),
        current: Math.max(0, Number(row.current) || 0),
        target: Math.max(0.01, Number(row.target) || 100),
        unit: row.unit.trim() || '%',
      }));

    if (validKrs.length === 0) {
      pushToast({
        title: 'Cần ít nhất 1 Key Result đo lường được',
        description: 'Hãy điền tiêu đề và chỉ số mục tiêu cho ít nhất 1 KR.',
        tone: 'warn',
      });
      return;
    }

    addGoal({
      title: goalTitle.trim(),
      period: goalPeriod,
      pillar: goalPillar,
      status: goalStatus,
      whyItMatters:
        goalWhy.trim() ||
        'Tập trung nguồn lực tạo đòn bẩy tích lũy dài hạn cho cuộc sống và sự nghiệp.',
      keyResults: validKrs,
    });

    resetGoalForm();
    onCloseNewGoalModal();
    pushToast({
      title: 'Đã khởi tạo Mục tiêu OKR mới',
      description: `Đã thêm "${goalTitle.trim()}" kèm ${validKrs.length} Key Results.`,
      tone: 'ok',
    });
  };

  // Filtered & Computed Metrics
  const filteredGoals = useMemo(() => {
    if (periodFilter === 'ALL') return data.goals;
    return data.goals.filter((g) => g.period === periodFilter);
  }, [data.goals, periodFilter]);

  const kpiStats = useMemo(() => {
    const totalGoals = data.goals.length;
    const totalKrs = data.goals.reduce((s, g) => s + g.keyResults.length, 0);
    const avgPct =
      totalGoals > 0
        ? Math.round(
            data.goals.reduce((s, g) => s + calcGoalCompletionPct(g), 0) /
              totalGoals
          )
        : 0;
    const healthyCount = data.goals.filter(
      (g) => g.status === 'on_track' || g.status === 'achieved'
    ).length;
    const linkedOpenTasks = data.tasks.filter(
      (t) => Boolean(t.linkedGoalId) && t.status !== 'done'
    ).length;
    return { totalGoals, totalKrs, avgPct, healthyCount, linkedOpenTasks };
  }, [data.goals, data.tasks]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Warm North Star Spotlight Card */}
      <section className="os-card spotlight" aria-label="Kim chỉ nam cuộc đời">
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="os-badge brand">
              <Compass size={13} />
              Kim chỉ nam · North Star 3–5 năm
            </span>
            <span className="os-badge">
              <Sparkles size={12} />
              {data.profile.displayName} · {data.profile.title}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleOpenNorthStar}
          >
            <Pencil size={13} />
            Chỉnh sửa Kim chỉ nam
          </button>
        </div>

        <h2
          style={{
            margin: '0 0 8px',
            fontSize: 20,
            lineHeight: 1.4,
            fontWeight: 700,
            letterSpacing: '-0.015em',
            color: 'var(--text)',
          }}
        >
          “{data.profile.northStar}”
        </h2>

        <p
          style={{
            margin: '0 0 16px',
            fontSize: 14,
            lineHeight: 1.65,
            color: 'var(--text-2)',
            maxWidth: '88ch',
          }}
        >
          {data.profile.missionStatement}
        </p>

        {data.profile.principles.length > 0 && (
          <div>
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--muted)',
                marginBottom: 8,
              }}
            >
              Nguyên tắc vận hành bất biến ({data.profile.principles.length})
            </div>
            <div className="os-grid-2" style={{ gap: 10 }}>
              {data.profile.principles.map((principle, idx) => (
                <div
                  key={`${idx}-${principle.slice(0, 18)}`}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span
                    className="os-badge brand tabular"
                    style={{ flexShrink: 0, marginTop: 1 }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text)' }}>
                    {principle}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* OKRs KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Mục tiêu đang theo đuổi',
            value: <span className="tabular">{kpiStats.totalGoals}</span>,
            sub: `${kpiStats.totalKrs} chỉ số Key Results định lượng`,
            badge: <Target size={14} style={{ color: 'var(--primary)' }} />,
          },
          {
            label: 'Tiến độ OKRs trung bình',
            value: <span className="tabular">{kpiStats.avgPct}%</span>,
            sub: 'Tính trên toàn bộ mục tiêu hiện hành',
            badge: <TrendingUp size={14} style={{ color: 'var(--ok-fg)' }} />,
          },
          {
            label: 'Đúng tiến độ / Đạt đích',
            value: (
              <span className="tabular">
                {kpiStats.healthyCount}/{kpiStats.totalGoals}
              </span>
            ),
            sub: 'Mục tiêu giữ vững nhịp độ xanh',
            badge: <Flag size={14} style={{ color: 'var(--info-fg)' }} />,
          },
          {
            label: 'Việc đòn bẩy gắn OKRs',
            value: <span className="tabular">{kpiStats.linkedOpenTasks}</span>,
            sub: 'Đầu việc mở đang trực tiếp đẩy KR',
            badge: <Layers size={14} style={{ color: 'var(--muted)' }} />,
          },
        ]}
      />

      {/* Filter Bar & Add Goal CTA */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div className="os-chip-row" role="group" aria-label="Lọc chu kỳ OKR">
          <button
            type="button"
            className={`os-chip ${periodFilter === 'ALL' ? 'active' : ''}`}
            aria-pressed={periodFilter === 'ALL'}
            onClick={() => setPeriodFilter('ALL')}
          >
            Tất cả
            <span className="tabular" style={{ opacity: 0.75 }}>
              ({data.goals.length})
            </span>
          </button>
          {GOAL_PERIODS.map((period) => {
            const count = data.goals.filter((g) => g.period === period).length;
            const active = periodFilter === period;
            return (
              <button
                key={period}
                type="button"
                className={`os-chip ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => setPeriodFilter(period)}
              >
                {period}
                <span className="tabular" style={{ opacity: 0.75 }}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            resetGoalForm();
            onOpenNewGoalModal();
          }}
        >
          <Plus size={15} />
          + Thêm Mục tiêu mới
        </button>
      </div>

      {/* OKR Objective Cards */}
      {filteredGoals.length === 0 ? (
        <EmptyState
          icon={<Target size={28} />}
          title="Chưa có Mục tiêu OKR nào trong chu kỳ này"
          description="Thiết lập từ 2–4 Mục tiêu chiến lược đi kèm Key Results định lượng rõ ràng để dồn toàn bộ năng lượng vào đúng điểm rơi."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                resetGoalForm();
                onOpenNewGoalModal();
              }}
            >
              <Plus size={15} />
              + Thêm Mục tiêu mới
            </button>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredGoals.map((goal) => {
            const pillarMeta = PILLAR_META[goal.pillar];
            const statusMeta = GOAL_STATUS_META[goal.status];
            const completionPct = calcGoalCompletionPct(goal);
            const linkedTasks = data.tasks.filter((t) => t.linkedGoalId === goal.id);
            const openLinkedCount = linkedTasks.filter((t) => t.status !== 'done').length;

            return (
              <article key={goal.id} className="os-card">
                {/* Top Metadata & Quick Controls */}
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
                    <span className="os-badge tabular">{goal.period}</span>
                    <span
                      className="os-badge"
                      style={catPillStyle(pillarMeta.catIndex)}
                    >
                      {pillarMeta.label}
                    </span>
                    <span className={`os-badge ${statusMeta.badgeClass}`}>
                      {statusMeta.label}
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
                      aria-label={`Trạng thái mục tiêu ${goal.title}`}
                      className="os-select"
                      style={{
                        width: 'auto',
                        height: 30,
                        padding: '0 10px',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                      value={goal.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as GoalObjective['status'];
                        updateGoal(goal.id, { status: nextStatus });
                        pushToast({
                          title: 'Đã đổi trạng thái OKR',
                          description: `${goal.title} → ${GOAL_STATUS_META[nextStatus].label}`,
                        });
                      }}
                    >
                      <option value="on_track">Đúng tiến độ</option>
                      <option value="watch">Cần chú ý</option>
                      <option value="at_risk">Rủi ro trễ</option>
                      <option value="achieved">Đã đạt đích</option>
                    </select>

                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => openUpdateKrModal(goal)}
                    >
                      + Cập nhật KR
                    </button>

                    {confirmDeleteId === goal.id ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{
                            background: 'var(--danger-bg)',
                            color: 'var(--danger-fg)',
                            borderColor: 'var(--danger-fg)',
                          }}
                          onClick={() => {
                            deleteGoal(goal.id);
                            setConfirmDeleteId(null);
                            pushToast({
                              title: 'Đã xóa Mục tiêu OKR',
                              description: goal.title,
                            });
                          }}
                        >
                          Xác nhận xóa
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 30, height: 30 }}
                        aria-label={`Xóa mục tiêu ${goal.title}`}
                        title="Xóa mục tiêu"
                        onClick={() => setConfirmDeleteId(goal.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Title & Overall Completion */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 16,
                    marginBottom: 10,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <h3
                      style={{
                        margin: '0 0 6px',
                        fontSize: 17.5,
                        lineHeight: 1.35,
                        fontWeight: 600,
                        color: 'var(--text)',
                      }}
                    >
                      {goal.title}
                    </h3>
                    <div
                      style={{
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--page)',
                        borderLeft: '3px solid var(--primary)',
                        fontSize: 13,
                        color: 'var(--text-2)',
                      }}
                    >
                      <strong style={{ color: 'var(--text)' }}>Ý nghĩa chiến lược: </strong>
                      {goal.whyItMatters}
                    </div>
                  </div>

                  <div
                    style={{
                      textAlign: 'right',
                      flexShrink: 0,
                      minWidth: 78,
                      padding: '6px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface-2)',
                    }}
                  >
                    <div
                      className="tabular"
                      style={{
                        fontSize: 22,
                        fontWeight: 700,
                        lineHeight: 1.15,
                        color:
                          completionPct >= 100
                            ? 'var(--ok-fg)'
                            : 'var(--primary-text)',
                      }}
                    >
                      {completionPct}%
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 500 }}>
                      Hoàn thành
                    </div>
                  </div>
                </div>

                {/* Overall Progress Bar */}
                <div className="os-progress-track" style={{ height: 6, marginBottom: 16 }}>
                  <div
                    className="os-progress-fill"
                    style={{
                      width: `${completionPct}%`,
                      background:
                        completionPct >= 100 ? 'var(--seg-3)' : 'var(--primary)',
                    }}
                  />
                </div>

                {/* Key Results Breakdown */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {goal.keyResults.map((kr, idx) => {
                    const pct = calcKrPct(kr.current, kr.target);
                    return (
                      <div
                        key={kr.id}
                        style={{
                          padding: '11px 14px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border)',
                          background: 'var(--surface)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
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
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              minWidth: 0,
                              flex: 1,
                            }}
                          >
                            <span
                              className="os-badge tabular"
                              style={{ fontSize: 11, padding: '1px 6px' }}
                            >
                              KR{idx + 1}
                            </span>
                            <span
                              style={{
                                fontSize: 13.5,
                                fontWeight: 500,
                                color: 'var(--text)',
                              }}
                            >
                              {kr.title}
                            </span>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              flexShrink: 0,
                            }}
                          >
                            <span
                              className="tabular"
                              style={{
                                fontSize: 13,
                                fontWeight: 600,
                                color: 'var(--text)',
                              }}
                            >
                              {kr.current}{' '}
                              <span style={{ color: 'var(--muted)', fontWeight: 400 }}>
                                / {kr.target} {kr.unit}
                              </span>
                            </span>
                            <span
                              className={`os-badge tabular ${
                                pct >= 100 ? 'ok' : pct >= 60 ? 'brand' : ''
                              }`}
                            >
                              {pct}%
                            </span>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 26, padding: '0 9px', fontSize: 11.5 }}
                              onClick={() => openUpdateKrModal(goal, kr)}
                            >
                              Cập nhật
                            </button>
                          </div>
                        </div>

                        <div className="os-progress-track" style={{ height: 6 }}>
                          <div
                            className="os-progress-fill"
                            style={{
                              width: `${pct}%`,
                              background:
                                pct >= 100
                                  ? 'var(--seg-3)'
                                  : pct >= 50
                                  ? 'var(--primary)'
                                  : 'var(--seg-2)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Card Footer */}
                <div
                  style={{
                    marginTop: 12,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    fontSize: 12,
                    color: 'var(--muted)',
                  }}
                >
                  <span>
                    Cập nhật gần nhất:{' '}
                    <strong className="tabular" style={{ color: 'var(--text-2)' }}>
                      {formatDateVi(goal.updatedAt)}
                    </strong>
                  </span>
                  <span>
                    {linkedTasks.length > 0 ? (
                      <>
                        Gắn kết thực thi:{' '}
                        <strong className="tabular" style={{ color: 'var(--text-2)' }}>
                          {openLinkedCount} việc đang mở
                        </strong>{' '}
                        / {linkedTasks.length} tổng việc
                      </>
                    ) : (
                      'Chưa gắn việc thực thi (có thể gắn từ tab Việc đòn bẩy)'
                    )}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Chỉnh sửa Kim chỉ nam */}
      <Modal
        open={openNorthStarModal}
        onClose={onCloseNorthStarModal}
        title="Chỉnh sửa Kim chỉ nam & Nguyên tắc sống"
        subtitle="Định hình tuyên ngôn 3–5 năm làm mỏ neo cho mọi mục tiêu, lịch trình và quyết định lớn."
        maxWidth={640}
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={onCloseNorthStarModal}
            >
              Hủy
            </button>
            <button
              type="submit"
              form="north-star-form"
              className="btn btn-primary"
            >
              Lưu Kim chỉ nam
            </button>
          </>
        }
      >
        <form
          id="north-star-form"
          onSubmit={handleSaveNorthStar}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label className="os-field-label" htmlFor="ns-statement">
              Tuyên ngôn North Star (Tầm nhìn 3–5 năm)
            </label>
            <textarea
              id="ns-statement"
              className="os-textarea"
              rows={2}
              value={nsDraft}
              onChange={(e) => setNsDraft(e.target.value)}
              placeholder="Ví dụ: Tự do tài chính bền vững, kiến tạo sản phẩm để đời..."
              required
            />
          </div>

          <div>
            <label className="os-field-label" htmlFor="ns-mission">
              Phương châm hành động hàng ngày (Mission Statement)
            </label>
            <textarea
              id="ns-mission"
              className="os-textarea"
              rows={3}
              value={missionDraft}
              onChange={(e) => setMissionDraft(e.target.value)}
              placeholder="Mỗi ngày tập trung vào đúng 3 việc tạo đòn bẩy cao nhất..."
            />
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 6,
              }}
            >
              <span className="os-field-label" style={{ marginBottom: 0 }}>
                Các nguyên tắc cốt lõi ({principlesDraft.length})
              </span>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => setPrinciplesDraft((prev) => [...prev, ''])}
              >
                <Plus size={13} />
                Thêm nguyên tắc
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {principlesDraft.map((item, idx) => (
                <div
                  key={idx}
                  style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  <span className="os-badge tabular">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <input
                    type="text"
                    className="os-input"
                    value={item}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPrinciplesDraft((prev) =>
                        prev.map((p, i) => (i === idx ? val : p))
                      );
                    }}
                    placeholder="Nhập nguyên tắc vận hành..."
                  />
                  {principlesDraft.length > 1 && (
                    <button
                      type="button"
                      className="btn-icon"
                      aria-label="Xóa nguyên tắc"
                      onClick={() =>
                        setPrinciplesDraft((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: + Cập nhật KR */}
      <Modal
        open={Boolean(krModalState && activeKrGoal)}
        onClose={() => setKrModalState(null)}
        title={
          krModalState?.mode === 'add_kr'
            ? 'Thêm Key Result mới vào Mục tiêu'
            : 'Cập nhật tiến độ Key Result'
        }
        subtitle={activeKrGoal?.title}
        maxWidth={520}
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setKrModalState(null)}
            >
              Đóng
            </button>
            <button
              type="submit"
              form="update-kr-form"
              className="btn btn-primary"
            >
              {krModalState?.mode === 'add_kr'
                ? 'Thêm Key Result'
                : 'Lưu tiến độ KR'}
            </button>
          </>
        }
      >
        {activeKrGoal && krModalState && (
          <form
            id="update-kr-form"
            onSubmit={handleSaveKrModal}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="os-chip-row">
              <button
                type="button"
                className={`os-chip ${krModalState.mode === 'update' ? 'active' : ''}`}
                onClick={() =>
                  setKrModalState((prev) =>
                    prev ? { ...prev, mode: 'update' } : null
                  )
                }
              >
                Cập nhật chỉ số hiện tại
              </button>
              <button
                type="button"
                className={`os-chip ${krModalState.mode === 'add_kr' ? 'active' : ''}`}
                onClick={() =>
                  setKrModalState((prev) =>
                    prev ? { ...prev, mode: 'add_kr' } : null
                  )
                }
              >
                + Bổ sung KR mới
              </button>
            </div>

            {krModalState.mode === 'update' && activeKrItem ? (
              <>
                <div>
                  <label className="os-field-label" htmlFor="kr-select">
                    Chọn Key Result cần cập nhật
                  </label>
                  <select
                    id="kr-select"
                    className="os-select"
                    value={activeKrItem.id}
                    onChange={(e) => handleSelectKrInModal(e.target.value)}
                  >
                    {activeKrGoal.keyResults.map((k, idx) => (
                      <option key={k.id} value={k.id}>
                        KR{idx + 1}: {k.title} ({k.current}/{k.target} {k.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="os-field-label" htmlFor="kr-current-input">
                    Giá trị đạt được hiện tại (Mục tiêu đích: {activeKrItem.target}{' '}
                    {activeKrItem.unit})
                  </label>
                  <input
                    id="kr-current-input"
                    type="number"
                    step="any"
                    min="0"
                    className="os-input tabular"
                    value={krValueInput}
                    onChange={(e) => setKrValueInput(e.target.value)}
                    required
                  />
                </div>

                <div className="os-chip-row">
                  {[
                    {
                      label: '+1',
                      next: Math.round(((Number(krValueInput) || 0) + 1) * 100) / 100,
                    },
                    {
                      label: '+5',
                      next: Math.round(((Number(krValueInput) || 0) + 5) * 100) / 100,
                    },
                    {
                      label: '+10% đích',
                      next:
                        Math.round(
                          ((Number(krValueInput) || 0) +
                            activeKrItem.target * 0.1) *
                            100
                        ) / 100,
                    },
                    {
                      label: `Đạt 100% (${activeKrItem.target} ${activeKrItem.unit})`,
                      next: activeKrItem.target,
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className="os-chip"
                      onClick={() => setKrValueInput(String(preset.next))}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13,
                  }}
                >
                  <span>Tỷ lệ hoàn thành mới dự kiến:</span>
                  <strong className="tabular" style={{ color: 'var(--primary-text)' }}>
                    {calcKrPct(Number(krValueInput) || 0, activeKrItem.target)}%
                  </strong>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="os-field-label" htmlFor="new-kr-title">
                    Tên Key Result định lượng
                  </label>
                  <input
                    id="new-kr-title"
                    type="text"
                    className="os-input"
                    value={newKrTitle}
                    onChange={(e) => setNewKrTitle(e.target.value)}
                    placeholder="Ví dụ: Doanh thu định kỳ từ sản phẩm AI đạt mốc..."
                    required
                  />
                </div>
                <div className="os-grid-3" style={{ gap: 10 }}>
                  <div>
                    <label className="os-field-label" htmlFor="new-kr-curr">
                      Hiện tại
                    </label>
                    <input
                      id="new-kr-curr"
                      type="number"
                      step="any"
                      min="0"
                      className="os-input tabular"
                      value={newKrCurrent}
                      onChange={(e) => setNewKrCurrent(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="os-field-label" htmlFor="new-kr-target">
                      Mục tiêu đích
                    </label>
                    <input
                      id="new-kr-target"
                      type="number"
                      step="any"
                      min="0.01"
                      className="os-input tabular"
                      value={newKrTarget}
                      onChange={(e) => setNewKrTarget(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="os-field-label" htmlFor="new-kr-unit">
                      Đơn vị
                    </label>
                    <input
                      id="new-kr-unit"
                      type="text"
                      className="os-input"
                      value={newKrUnit}
                      onChange={(e) => setNewKrUnit(e.target.value)}
                      placeholder="%, tỷ ₫, apps..."
                    />
                  </div>
                </div>
              </>
            )}
          </form>
        )}
      </Modal>

      {/* MODAL 3: + Thêm Mục tiêu mới */}
      <Modal
        open={openNewGoalModal}
        onClose={onCloseNewGoalModal}
        title="Thiết lập Mục tiêu OKR mới"
        subtitle="Kết nối trực tiếp tầm nhìn dài hạn với các chỉ số Key Results đo lường được."
        maxWidth={660}
        footer={
          <>
            <button type="button" className="btn" onClick={onCloseNewGoalModal}>
              Hủy
            </button>
            <button
              type="submit"
              form="create-goal-form"
              className="btn btn-primary"
            >
              Tạo Mục tiêu OKR
            </button>
          </>
        }
      >
        <form
          id="create-goal-form"
          onSubmit={handleCreateGoal}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label className="os-field-label" htmlFor="goal-title">
              Tên Mục tiêu (Objective)
            </label>
            <input
              id="goal-title"
              type="text"
              className="os-input"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Ví dụ: Ra mắt thành công hệ sinh thái AI Micro-SaaS tự vận hành"
              required
            />
          </div>

          <div className="os-grid-3" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="goal-period">
                Chu kỳ
              </label>
              <select
                id="goal-period"
                className="os-select"
                value={goalPeriod}
                onChange={(e) =>
                  setGoalPeriod(e.target.value as GoalObjective['period'])
                }
              >
                {GOAL_PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="os-field-label" htmlFor="goal-pillar">
                Trụ cột cuộc sống
              </label>
              <select
                id="goal-pillar"
                className="os-select"
                value={goalPillar}
                onChange={(e) => setGoalPillar(e.target.value as LifePillar)}
              >
                <option value="platform">Nền tảng & Hệ thống</option>
                <option value="career">Sự nghiệp & Sản phẩm</option>
                <option value="wealth">Tài sản & Tự do tài chính</option>
                <option value="vitality">Sinh lực & Gia đình</option>
              </select>
            </div>

            <div>
              <label className="os-field-label" htmlFor="goal-status">
                Trạng thái khởi đầu
              </label>
              <select
                id="goal-status"
                className="os-select"
                value={goalStatus}
                onChange={(e) =>
                  setGoalStatus(e.target.value as GoalObjective['status'])
                }
              >
                <option value="on_track">Đúng tiến độ</option>
                <option value="watch">Cần chú ý</option>
                <option value="at_risk">Rủi ro trễ</option>
                <option value="achieved">Đã đạt đích</option>
              </select>
            </div>
          </div>

          <div>
            <label className="os-field-label" htmlFor="goal-why">
              Vì sao Mục tiêu này thực sự quan trọng? (Why it matters)
            </label>
            <textarea
              id="goal-why"
              className="os-textarea"
              rows={2}
              value={goalWhy}
              onChange={(e) => setGoalWhy(e.target.value)}
              placeholder="Ghi rõ động lực cốt lõi và tác động đòn bẩy nếu hoàn thành xuất sắc mục tiêu này..."
            />
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}
            >
              <span className="os-field-label" style={{ marginBottom: 0 }}>
                Danh sách Key Results định lượng ({draftKrs.length})
              </span>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() =>
                  setDraftKrs((prev) => [...prev, createDraftKrRow('%', '100')])
                }
              >
                <Plus size={13} />
                + Thêm dòng KR
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {draftKrs.map((row, index) => (
                <div
                  key={row.tempId}
                  style={{
                    padding: 12,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--page)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="os-badge tabular">KR{index + 1}</span>
                    <input
                      type="text"
                      className="os-input"
                      placeholder="Chỉ số kết quả then chốt (ví dụ: Tỷ lệ tiết kiệm ròng hàng tháng)"
                      value={row.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftKrs((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId ? { ...r, title: val } : r
                          )
                        );
                      }}
                    />
                    {draftKrs.length > 1 && (
                      <button
                        type="button"
                        className="btn-icon"
                        aria-label="Xóa dòng KR"
                        onClick={() =>
                          setDraftKrs((prev) =>
                            prev.filter((r) => r.tempId !== row.tempId)
                          )
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div className="os-grid-3" style={{ gap: 8 }}>
                    <div>
                      <label className="os-field-label">Hiện tại</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="os-input tabular"
                        value={row.current}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftKrs((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId ? { ...r, current: val } : r
                            )
                          );
                        }}
                      />
                    </div>
                    <div>
                      <label className="os-field-label">Đích đến</label>
                      <input
                        type="number"
                        step="any"
                        min="0.01"
                        className="os-input tabular"
                        value={row.target}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftKrs((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId ? { ...r, target: val } : r
                            )
                          );
                        }}
                      />
                    </div>
                    <div>
                      <label className="os-field-label">Đơn vị</label>
                      <input
                        type="text"
                        className="os-input"
                        value={row.unit}
                        placeholder="%, tỷ ₫, giờ..."
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftKrs((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId ? { ...r, unit: val } : r
                            )
                          );
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
