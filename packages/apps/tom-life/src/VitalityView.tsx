import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Heart,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { todayIso, useTomStore, type DailyCheckin, type HabitRitual } from '@tom-os/db';
import { EmptyState, Modal, TrendLineChart, useTomUI } from '@tom-os/ui';
import {
  ENERGY_LABELS,
  getLast7Days,
  HABIT_CATEGORY_META,
  MOOD_META,
  pastelStyle,
  formatDateVi,
} from './helpers';

const ENERGY_LEVELS: DailyCheckin['energyLevel'][] = [1, 2, 3, 4, 5];
const MOOD_KEYS: DailyCheckin['mood'][] = ['peak', 'focused', 'calm', 'grateful', 'tired'];
const SLEEP_PRESETS = [6, 6.5, 7, 7.5, 8, 8.5];
const HABIT_CATEGORIES: HabitRitual['category'][] = ['body', 'mind', 'wealth', 'craft'];

const HABIT_PRESETS: {
  title: string;
  category: HabitRitual['category'];
  targetPerWeek: number;
  unitLabel: string;
}[] = [
  {
    title: 'Thiền tĩnh tâm & hít thở sâu 10 phút sáng sớm',
    category: 'mind',
    targetPerWeek: 5,
    unitLabel: 'sáng/tuần',
  },
  {
    title: 'Đi bộ ngoài trời / Tập sức bền 30 phút',
    category: 'body',
    targetPerWeek: 4,
    unitLabel: 'buổi/tuần',
  },
  {
    title: '90 phút Deep Work không thông báo cho sản phẩm lõi',
    category: 'craft',
    targetPerWeek: 5,
    unitLabel: 'ngày/tuần',
  },
  {
    title: 'Rà soát danh mục tích sản & dòng tiền tuần',
    category: 'wealth',
    targetPerWeek: 2,
    unitLabel: 'lần/tuần',
  },
];

export interface VitalityViewProps {
  habitModalOpen: boolean;
  onOpenHabitModal: () => void;
  onCloseHabitModal: () => void;
}

export const VitalityView: React.FC<VitalityViewProps> = ({
  habitModalOpen,
  onOpenHabitModal,
  onCloseHabitModal,
}) => {
  const { data, upsertTodayCheckin, addHabit, toggleHabitDate, deleteHabit, restoreHabit } = useTomStore();
  const { pushToast } = useTomUI();

  const today = todayIso(0);
  const days7 = useMemo(() => getLast7Days(), [today]);

  const todayCheckin = useMemo<DailyCheckin>(() => {
    const found = data.checkins.find((c) => c.date === today);
    if (found) return found;
    return {
      date: today,
      energyLevel: 4,
      mood: 'focused',
      sleepHours: 7.5,
      morningIntention: '',
      eveningWins: [],
      gratitudeNote: '',
      completedMorning: false,
      completedEvening: false,
    };
  }, [data.checkins, today]);

  // Local text drafts synced when date or store values update externally
  const [morningDraft, setMorningDraft] = useState(todayCheckin.morningIntention);
  const [gratitudeDraft, setGratitudeDraft] = useState(todayCheckin.gratitudeNote);
  const [winInput, setWinInput] = useState('');

  useEffect(() => {
    setMorningDraft(todayCheckin.morningIntention);
  }, [todayCheckin.date, todayCheckin.morningIntention]);

  useEffect(() => {
    setGratitudeDraft(todayCheckin.gratitudeNote);
  }, [todayCheckin.date, todayCheckin.gratitudeNote]);

  // Habit Matrix filter & Add Habit modal state
  const [categoryFilter, setCategoryFilter] = useState<'all' | HabitRitual['category']>('all');
  const [habitTitle, setHabitTitle] = useState('');
  const [habitCategory, setHabitCategory] = useState<HabitRitual['category']>('body');
  const [habitTarget, setHabitTarget] = useState<number>(4);
  const [habitUnit, setHabitUnit] = useState<string>('buổi/tuần');

  const filteredHabits = useMemo(() => {
    if (categoryFilter === 'all') return data.habits;
    return data.habits.filter((h) => h.category === categoryFilter);
  }, [data.habits, categoryFilter]);

  const recentCheckins = useMemo(() => {
    return [...data.checkins]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [data.checkins]);

  const handleSaveMorning = () => {
    upsertTodayCheckin({
      morningIntention: morningDraft.trim(),
      completedMorning: true,
    });
    pushToast({
      title: 'Đã định tâm buổi sáng',
      description: 'Chúc bạn một ngày giàu năng lượng, điềm tĩnh và tập trung vào điều cốt lõi.',
      tone: 'ok',
    });
  };

  const handleAddWin = () => {
    const clean = winInput.trim();
    if (!clean) return;
    const nextWins = [...todayCheckin.eveningWins, clean];
    upsertTodayCheckin({ eveningWins: nextWins });
    setWinInput('');
  };

  const handleRemoveWin = (idx: number) => {
    const nextWins = todayCheckin.eveningWins.filter((_, i) => i !== idx);
    upsertTodayCheckin({ eveningWins: nextWins });
  };

  const handleSaveEvening = () => {
    const pendingWin = winInput.trim();
    const nextWins = pendingWin
      ? [...todayCheckin.eveningWins, pendingWin]
      : todayCheckin.eveningWins;
    if (pendingWin) setWinInput('');

    upsertTodayCheckin({
      eveningWins: nextWins,
      gratitudeNote: gratitudeDraft.trim(),
      completedEvening: true,
    });
    pushToast({
      title: 'Đã lưu phản tư & lời biết ơn cuối ngày',
      description: 'Hãy thả lỏng tâm trí và tận hưởng giấc ngủ sâu đêm nay nhé.',
      tone: 'ok',
    });
  };

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = habitTitle.trim();
    if (!cleanTitle) return;
    const clampedTarget = Math.min(7, Math.max(1, Math.round(habitTarget || 4)));
    addHabit({
      title: cleanTitle,
      category: habitCategory,
      targetPerWeek: clampedTarget,
      unitLabel: habitUnit.trim() || HABIT_CATEGORY_META[habitCategory].unitDefault,
    });
    pushToast({
      title: 'Đã thêm nhịp thói quen mới',
      description: `${cleanTitle} (${clampedTarget} ${habitUnit.trim() || 'lần/tuần'})`,
      tone: 'ok',
    });
    setHabitTitle('');
    setHabitCategory('body');
    setHabitTarget(4);
    setHabitUnit('buổi/tuần');
    onCloseHabitModal();
  };

  const moodMeta = MOOD_META[todayCheckin.mood];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* 1. Daily Energy & Mind Check-in Card */}
      <section className="os-card spotlight" aria-label="Check-in Năng lượng & Tâm trí hôm nay">
        <div className="os-card-head" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="os-card-title">
              <Zap size={18} style={{ color: 'var(--primary)' }} />
              <span>Nhịp Sinh Học & Định Tâm Hôm Nay ({formatDateVi(today)})</span>
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Lắng nghe cơ thể trước khi tăng tốc — năng lượng dồi dào là gốc rễ của sự sáng suốt và hạnh phúc dài lâu.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`os-badge ${todayCheckin.completedMorning ? 'ok' : 'info'}`}>
              <Sun size={12} />
              {todayCheckin.completedMorning ? 'Đã mở ngày mới' : ' Đón ngày mới'}
            </span>
            <span className={`os-badge ${todayCheckin.completedEvening ? 'ok' : ''}`}>
              <Moon size={12} />
              {todayCheckin.completedEvening ? 'Đã khép lại buổi tối' : 'Phản tư buổi tối'}
            </span>
          </div>
        </div>

        {/* Energy, Mood & Sleep Controls */}
        <div
          className="os-grid-3"
          style={{
            paddingBottom: 16,
            marginBottom: 16,
            borderBottom: '1px solid var(--border)',
          }}
        >
          {/* Energy Level 1..5 */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
              padding: '13px 15px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 9,
              }}
            >
              <span className="os-field-label" style={{ margin: 0 }}>
                Mức năng lượng cơ thể
              </span>
              <span className="os-badge brand tabular">
                {todayCheckin.energyLevel}/5⚡ · {ENERGY_LABELS[todayCheckin.energyLevel]}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
              {ENERGY_LEVELS.map((lvl) => {
                const active = todayCheckin.energyLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={active}
                    onClick={() => upsertTodayCheckin({ energyLevel: lvl })}
                    className={active ? 'btn btn-primary btn-sm tabular' : 'btn btn-sm tabular'}
                    style={{ padding: 0, height: 34 }}
                    title={`${lvl}⚡ — ${ENERGY_LABELS[lvl]}`}
                  >
                    {lvl}⚡
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mood Selection */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
              padding: '13px 15px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 9,
              }}
            >
              <span className="os-field-label" style={{ margin: 0 }}>
                Trạng thái tâm trí
              </span>
              <span className={`os-badge ${moodMeta.badgeTone}`}>{moodMeta.label}</span>
            </div>
            <div className="os-chip-row" style={{ gap: 5 }}>
              {MOOD_KEYS.map((mKey) => {
                const active = todayCheckin.mood === mKey;
                return (
                  <button
                    key={mKey}
                    type="button"
                    aria-pressed={active}
                    className={`os-chip ${active ? 'active' : ''}`}
                    style={{ height: 29, padding: '0 10px', fontSize: 12 }}
                    onClick={() => upsertTodayCheckin({ mood: mKey })}
                  >
                    {MOOD_META[mKey].label}
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 7, fontSize: 12, color: 'var(--muted)' }}>{moodMeta.hint}</div>
          </div>

          {/* Sleep Hours */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
              padding: '13px 15px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 9,
              }}
            >
              <span className="os-field-label" style={{ margin: 0 }}>
                Giấc ngủ đêm qua
              </span>
              <span
                className={`os-badge tabular ${
                  todayCheckin.sleepHours >= 7 ? 'ok' : 'warn'
                }`}
              >
                {todayCheckin.sleepHours} giờ
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {SLEEP_PRESETS.map((hrs) => {
                const active = todayCheckin.sleepHours === hrs;
                return (
                  <button
                    key={hrs}
                    type="button"
                    aria-pressed={active}
                    className={`os-chip tabular ${active ? 'active' : ''}`}
                    style={{ height: 29, padding: '0 9px', fontSize: 12 }}
                    onClick={() => upsertTodayCheckin({ sleepHours: hrs })}
                  >
                    {hrs}h
                  </button>
                );
              })}
              <input
                type="number"
                min={0}
                max={14}
                step={0.5}
                aria-label="Số giờ ngủ"
                value={todayCheckin.sleepHours}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val) && val >= 0 && val <= 16) {
                    upsertTodayCheckin({ sleepHours: val });
                  }
                }}
                className="os-input tabular"
                style={{ width: 70, height: 29, padding: '2px 8px', fontSize: 12.5 }}
              />
            </div>
            <div style={{ marginTop: 7, fontSize: 12, color: 'var(--muted)' }}>
              {todayCheckin.sleepHours >= 7.5
                ? 'Ngủ sâu đủ giấc — nền tảng tuyệt vời cho ngày mới.'
                : todayCheckin.sleepHours >= 6.5
                  ? 'Nhịp ngủ khá ổn, có thể chợp mắt 15 phút buổi trưa.'
                  : 'Hôm nay hãy nhẹ nhàng với bản thân và lên giường sớm hơn tối nay nhé.'}
            </div>
          </div>
        </div>

        {/* Morning Intention & Evening Reflection Columns */}
        <div className="os-grid-2">
          {/* Morning Intention */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                }}
              >
                <label
                  htmlFor="life-morning-intention"
                  style={{
                    fontSize: 13.5,
                    fontWeight: 600,
                    color: 'var(--text)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Sun size={15} style={{ color: 'var(--primary)' }} />
                  Ý định trọng tâm buổi sáng (Morning Intention)
                </label>
              </div>
              <textarea
                id="life-morning-intention"
                rows={3}
                className="os-textarea"
                placeholder="Hôm nay nếu chỉ chọn 1–2 điều thật sự ý nghĩa để hiện diện trọn vẹn, đó sẽ là gì?"
                value={morningDraft}
                onChange={(e) => setMorningDraft(e.target.value)}
                onBlur={() => {
                  if (morningDraft.trim() !== todayCheckin.morningIntention) {
                    upsertTodayCheckin({ morningIntention: morningDraft.trim() });
                  }
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                {todayCheckin.completedMorning
                  ? 'Bạn đã chốt la bàn tâm trí cho hôm nay.'
                  : 'Viết ngắn gọn 1 câu giúp tâm trí không xao nhãng.'}
              </span>
              <button type="button" className="btn btn-soft btn-sm" onClick={handleSaveMorning}>
                <Check size={14} />
                {todayCheckin.completedMorning ? 'Cập nhật ý định' : 'Chốt ý định sáng'}
              </button>
            </div>
          </div>

          {/* Evening Wins & Gratitude */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 11,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: 'var(--text)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Heart size={15} style={{ color: 'var(--primary)' }} />
                Chiến thắng nhỏ & Lời biết ơn buổi tối
              </span>
              <span className="os-badge tabular">{todayCheckin.eveningWins.length} niềm vui</span>
            </div>

            {/* Wins List */}
            {todayCheckin.eveningWins.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {todayCheckin.eveningWins.map((win, idx) => (
                  <div
                    key={`${win}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface-2)',
                      fontSize: 13,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Sparkles size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                      <span>{win}</span>
                    </span>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 24, height: 24 }}
                      aria-label="Xóa chiến thắng nhỏ"
                      onClick={() => handleRemoveWin(idx)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="os-input"
                style={{ height: 34, fontSize: 13 }}
                placeholder="Thêm 1 chiến thắng nhỏ đáng ghi nhận hôm nay..."
                value={winInput}
                onChange={(e) => setWinInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddWin();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                style={{ height: 34 }}
                onClick={handleAddWin}
                disabled={!winInput.trim()}
              >
                <Plus size={14} />
                Thêm
              </button>
            </div>

            <div>
              <label htmlFor="life-gratitude-note" className="os-field-label">
                Ghi chú biết ơn (Gratitude Note)
              </label>
              <textarea
                id="life-gratitude-note"
                rows={2}
                className="os-textarea"
                placeholder="Điều bình dị hoặc con người nào khiến hôm nay trở nên ấm áp?"
                value={gratitudeDraft}
                onChange={(e) => setGratitudeDraft(e.target.value)}
                onBlur={() => {
                  if (gratitudeDraft.trim() !== todayCheckin.gratitudeNote) {
                    upsertTodayCheckin({ gratitudeNote: gratitudeDraft.trim() });
                  }
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveEvening}>
                <Check size={14} />
                {todayCheckin.completedEvening ? 'Cập nhật phản tư tối' : 'Khép lại ngày biết ơn'}
              </button>
            </div>
          </div>
        </div>

        {/* Gentle Recent Pulse */}
        {recentCheckins.length > 1 && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px dashed var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>
              Nhịp sinh học các ngày gần đây:
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {recentCheckins.map((chk) => (
                <span
                  key={chk.date}
                  className="os-badge tabular"
                  style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                  title={chk.morningIntention || chk.gratitudeNote || undefined}
                >
                  <span>{chk.date === today ? 'Hôm nay' : formatDateVi(chk.date).slice(0, 5)}</span>
                  <span>· {chk.energyLevel}⚡</span>
                  <span>· {chk.sleepHours}h</span>
                  <span>· {MOOD_META[chk.mood].label}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 30-Day Energy Trend Chart */}
      {data.checkins.length > 0 && (
        <section className="os-card">
          <div className="os-card-head">
            <h2 className="os-card-title">
              <Zap size={16} style={{ color: 'var(--primary)' }} /> Biểu đồ Năng lượng 30 ngày gần nhất
            </h2>
            <span className="os-badge ok tabular">{Math.min(30, data.checkins.length)} ngày check-in</span>
          </div>
          <TrendLineChart
            points={[...data.checkins]
              .sort((a, b) => a.date.localeCompare(b.date))
              .slice(-30)
              .map((c) => ({
                label: c.date.slice(5),
                value: c.energyLevel,
                formattedValue: `${c.energyLevel}/5 ⚡ (${c.sleepHours}h ngủ)`,
              }))}
            colorVar="var(--ok-fg)"
            emptyText="Check-in ít nhất 2 ngày để xem đường xu hướng năng lượng và giấc ngủ."
          />
        </section>
      )}

      {/* 2. 7-Day Interactive Habit Matrix */}
      <section className="os-card" aria-label="Ma trận Thói quen 7 ngày">
        <div className="os-card-head" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="os-card-title">Ma Trận Thói Quen Bền Vững (7 Ngày Gần Nhất)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Chạm vào vòng tròn từng ngày để đánh dấu hoàn thành. Không đếm chuỗi gây áp lực — chỉ giữ nhịp tuần hài hòa và bền bỉ.
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenHabitModal}>
            <Plus size={15} />
            + Thêm thói quen
          </button>
        </div>

        {/* Category Filter Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div className="os-chip-row">
            <button
              type="button"
              className={`os-chip ${categoryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setCategoryFilter('all')}
            >
              Tất cả ({data.habits.length})
            </button>
            {HABIT_CATEGORIES.map((cat) => {
              const count = data.habits.filter((h) => h.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`os-chip ${categoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {HABIT_CATEGORY_META[cat].shortLabel} ({count})
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            Cửa sổ nhịp 7 ngày: <strong className="tabular">{days7[0]?.dayMonth}</strong> →{' '}
            <strong className="tabular">{days7[days7.length - 1]?.dayMonth} (Hôm nay)</strong>
          </span>
        </div>

        {filteredHabits.length === 0 ? (
          <EmptyState
            title="Chưa có thói quen nào trong nhóm này"
            description="Hãy bắt đầu từ 1 nghi thức nhỏ dễ duy trì nhất cho cơ thể hoặc tâm trí của bạn."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={onOpenHabitModal}>
                <Plus size={14} />+ Thêm thói quen đầu tiên
              </button>
            }
          />
        ) : (
          <div className="os-table-wrap">
            <table className="os-table" aria-label="Bảng thói quen 7 ngày">
              <thead>
                <tr>
                  <th style={{ minWidth: 250 }}>Thói quen / Nghi thức</th>
                  {days7.map((col) => (
                    <th
                      key={col.iso}
                      style={{
                        textAlign: 'center',
                        width: 58,
                        color: col.isToday ? 'var(--primary-text)' : undefined,
                        background: col.isToday ? 'var(--primary-light)' : undefined,
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>{col.isToday ? 'Nay' : col.weekdayShort}</div>
                      <div className="tabular" style={{ fontSize: 11, opacity: 0.85 }}>
                        {col.dayMonth}
                      </div>
                    </th>
                  ))}
                  <th style={{ minWidth: 165 }}>Nhịp 7 ngày</th>
                  <th style={{ width: 48, textAlign: 'right' }} aria-label="Thao tác" />
                </tr>
              </thead>
              <tbody>
                {filteredHabits.map((habit) => {
                  const catMeta = HABIT_CATEGORY_META[habit.category];
                  const completedThisWeek = days7.reduce(
                    (acc, d) => acc + (habit.completedDates.includes(d.iso) ? 1 : 0),
                    0
                  );
                  const pct = Math.min(
                    100,
                    Math.round((completedThisWeek / Math.max(1, habit.targetPerWeek)) * 100)
                  );
                  const targetMet = completedThisWeek >= habit.targetPerWeek;

                  return (
                    <tr key={habit.id}>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                          <span style={{ fontWeight: 600, color: 'var(--text)' }}>{habit.title}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                            <span
                              className="os-badge"
                              style={pastelStyle(catMeta.catIndex)}
                            >
                              {catMeta.shortLabel}
                            </span>
                            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                              Mục tiêu: <strong className="tabular">{habit.targetPerWeek}</strong>{' '}
                              {habit.unitLabel}
                            </span>
                          </div>
                        </div>
                      </td>

                      {days7.map((col) => {
                        const done = habit.completedDates.includes(col.iso);
                        return (
                          <td
                            key={col.iso}
                            style={{
                              textAlign: 'center',
                              background: col.isToday ? 'rgba(234, 88, 12, 0.04)' : undefined,
                            }}
                          >
                            <button
                              type="button"
                              aria-pressed={done}
                              aria-label={`${habit.title} — ${col.weekdayShort} ${col.dayMonth}`}
                              title={
                                done
                                  ? `Đã thực hiện (${col.dayMonth}) — Bấm để hoàn tác`
                                  : `Đánh dấu hoàn thành ngày ${col.dayMonth}`
                              }
                              onClick={() => toggleHabitDate(habit.id, col.iso)}
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                border: done
                                  ? '1.5px solid var(--ok-fg)'
                                  : col.isToday
                                    ? '1.5px dashed var(--primary)'
                                    : '1.5px solid var(--border-strong)',
                                background: done
                                  ? 'var(--ok-bg)'
                                  : col.isToday
                                    ? 'var(--surface)'
                                    : 'var(--surface-2)',
                                color: done ? 'var(--ok-fg)' : 'var(--muted)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'transform 0.12s ease, background 0.15s ease, border-color 0.15s ease',
                              }}
                            >
                              {done ? (
                                <Check size={15} strokeWidth={2.6} />
                              ) : (
                                <span
                                  style={{
                                    width: 5,
                                    height: 5,
                                    borderRadius: '50%',
                                    background: col.isToday ? 'var(--primary)' : 'transparent',
                                  }}
                                />
                              )}
                            </button>
                          </td>
                        );
                      })}

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                            }}
                          >
                            <span className="tabular" style={{ fontSize: 13, fontWeight: 600 }}>
                              {completedThisWeek} / {habit.targetPerWeek}
                            </span>
                            <span
                              className={`os-badge ${
                                targetMet ? 'ok' : completedThisWeek > 0 ? 'brand' : ''
                              }`}
                            >
                              {targetMet
                                ? 'Đạt nhịp tuần'
                                : completedThisWeek > 0
                                  ? 'Đang giữ nhịp'
                                  : 'Khởi động nhẹ'}
                            </span>
                          </div>
                          <div className="os-progress-track">
                            <div
                              className="os-progress-fill"
                              style={{
                                width: `${pct}%`,
                                background: targetMet ? 'var(--ok-fg)' : 'var(--primary)',
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          title="Xóa thói quen này"
                          aria-label={`Xóa thói quen ${habit.title}`}
                          onClick={() => {
                            deleteHabit(habit.id);
                            pushToast({
                              title: 'Đã gỡ thói quen khỏi danh sách',
                              description: habit.title,
                              actionLabel: 'Hoàn tác',
                              onAction: () => restoreHabit(habit),
                            });
                          }}
                        >
                          <Trash2 size={15} />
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

      {/* Add Habit Modal */}
      <Modal
        open={habitModalOpen}
        onClose={onCloseHabitModal}
        title="Thêm Thói Quen & Nghi Thức Bền Vững"
        subtitle="Thiết kế nhịp độ vừa vặn để duy trì nhẹ nhàng quanh năm mà không áp lực."
        footer={
          <>
            <button type="button" className="btn" onClick={onCloseHabitModal}>
              Hủy
            </button>
            <button
              type="submit"
              form="add-habit-form"
              className="btn btn-primary"
              disabled={!habitTitle.trim()}
            >
              <Plus size={15} />
              Lưu thói quen
            </button>
          </>
        }
      >
        <form
          id="add-habit-form"
          onSubmit={handleCreateHabit}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <span className="os-field-label">Gợi ý chọn nhanh</span>
            <div className="os-chip-row">
              {HABIT_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  className="os-chip"
                  style={{ height: 'auto', padding: '5px 10px', textAlign: 'left' }}
                  onClick={() => {
                    setHabitTitle(preset.title);
                    setHabitCategory(preset.category);
                    setHabitTarget(preset.targetPerWeek);
                    setHabitUnit(preset.unitLabel);
                  }}
                >
                  + {preset.title}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="habit-title-input" className="os-field-label">
              Tên thói quen / nghi thức *
            </label>
            <input
              id="habit-title-input"
              type="text"
              required
              className="os-input"
              placeholder="VD: Chạy bộ 5km thư giãn buổi chiều..."
              value={habitTitle}
              onChange={(e) => setHabitTitle(e.target.value)}
            />
          </div>

          <div className="os-grid-2">
            <div>
              <label htmlFor="habit-category-select" className="os-field-label">
                Trụ cột rèn luyện
              </label>
              <select
                id="habit-category-select"
                className="os-select"
                value={habitCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as HabitRitual['category'];
                  setHabitCategory(nextCat);
                  setHabitUnit(HABIT_CATEGORY_META[nextCat].unitDefault);
                }}
              >
                {HABIT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {HABIT_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="habit-target-input" className="os-field-label">
                Nhịp mục tiêu mỗi tuần (1–7)
              </label>
              <input
                id="habit-target-input"
                type="number"
                min={1}
                max={7}
                className="os-input tabular"
                value={habitTarget}
                onChange={(e) => setHabitTarget(Number.parseInt(e.target.value, 10) || 1)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="habit-unit-input" className="os-field-label">
              Đơn vị nhịp (hiển thị)
            </label>
            <input
              id="habit-unit-input"
              type="text"
              className="os-input"
              placeholder="buổi/tuần, ngày/tuần, tối/tuần..."
              value={habitUnit}
              onChange={(e) => setHabitUnit(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
