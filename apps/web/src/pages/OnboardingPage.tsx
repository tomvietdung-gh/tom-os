import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Heart,
  Layers,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  currentQuarterLabel,
  todayIso,
  uid,
  useTomStore,
  type AccountType,
  type LifePillar,
} from '@tom-os/db';
import { THEME_OPTIONS, useTomUI } from '@tom-os/ui';

interface DraftAccount {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  balanceMillion: string;
  liquid: boolean;
}

const SUGGESTED_HABITS: {
  title: string;
  category: 'body' | 'mind' | 'wealth' | 'craft';
  targetPerWeek: number;
  unitLabel: string;
}[] = [
  { title: 'Vận động / Chạy bộ 30 phút', category: 'body', targetPerWeek: 4, unitLabel: 'buổi/tuần' },
  { title: '90 phút Deep Work không xao nhãng', category: 'craft', targetPerWeek: 5, unitLabel: 'phiên/tuần' },
  { title: 'Đọc sách hoặc học 1 bài MTT Poker', category: 'mind', targetPerWeek: 5, unitLabel: 'ngày/tuần' },
  { title: 'Ngủ đủ giấc trước 23:00', category: 'body', targetPerWeek: 6, unitLabel: 'đêm/tuần' },
  { title: 'Thời gian chất lượng bên gia đình', category: 'mind', targetPerWeek: 7, unitLabel: 'ngày/tuần' },
  { title: 'Ghi chép thu chi trên FamAgent', category: 'wealth', targetPerWeek: 7, unitLabel: 'ngày/tuần' },
];

const STEPS = [
  { id: 0, label: 'Cá nhân & Giao diện', icon: User },
  { id: 1, label: 'Mục tiêu & Việc chính', icon: Compass },
  { id: 2, label: 'Khung Tài chính', icon: Wallet },
  { id: 3, label: 'Thói quen & Ứng dụng', icon: Heart },
] as const;

export const OnboardingPage: React.FC = () => {
  const { data, updateProfile, addGoal, addTask, addAccount, addHabit } = useTomStore();
  const { theme, setTheme, pushToast } = useTomUI();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);

  // Step 1: Identity & Theme
  const [displayName, setDisplayName] = useState(data.profile.displayName || 'Tom');
  const [fullName, setFullName] = useState(data.profile.fullName || 'Nguyễn Việt Dũng');
  const [roleTitle, setRoleTitle] = useState(data.profile.title || '');
  const [northStar, setNorthStar] = useState(data.profile.northStar || '');

  // Step 2: Goal & Today's Priority Tasks
  const [goalTitle, setGoalTitle] = useState('');
  const [goalPillar, setGoalPillar] = useState<LifePillar>('career');
  const [goalKrTitle, setGoalKrTitle] = useState('');
  const [goalKrTarget, setGoalKrTarget] = useState('100');
  const [goalKrUnit, setGoalKrUnit] = useState('%');

  const [taskDraft, setTaskDraft] = useState('');
  const [draftTasks, setDraftTasks] = useState<string[]>([]);

  // Step 3: Wealth Baseline (optional — user also has FamAgent)
  const [freedomBillion, setFreedomBillion] = useState(
    data.profile.freedomTargetVnd > 0 ? String(data.profile.freedomTargetVnd / 1_000_000_000) : ''
  );
  const [burnMillion, setBurnMillion] = useState(
    data.profile.monthlySafeBurnVnd > 0 ? String(data.profile.monthlySafeBurnVnd / 1_000_000) : ''
  );
  const [draftAccounts, setDraftAccounts] = useState<DraftAccount[]>([]);
  const [accName, setAccName] = useState('');
  const [accInstitution, setAccInstitution] = useState('');
  const [accType, setAccType] = useState<AccountType>('cash');
  const [accBalanceMillion, setAccBalanceMillion] = useState('');

  // Step 4: Habits
  const [selectedHabits, setSelectedHabits] = useState<string[]>([]);
  const [customHabit, setCustomHabit] = useState('');

  const addDraftTask = () => {
    const clean = taskDraft.trim();
    if (!clean) return;
    setDraftTasks((prev) => [...prev, clean]);
    setTaskDraft('');
  };

  const addDraftAccount = () => {
    const name = accName.trim();
    const bal = Number(accBalanceMillion.replace(',', '.'));
    if (!name || !Number.isFinite(bal) || bal < 0) return;
    setDraftAccounts((prev) => [
      ...prev,
      {
        id: uid('draft-acc'),
        name,
        institution: accInstitution.trim() || 'Cá nhân',
        type: accType,
        balanceMillion: String(bal),
        liquid: accType === 'cash' || accType === 'savings' || accType === 'stocks',
      },
    ]);
    setAccName('');
    setAccInstitution('');
    setAccBalanceMillion('');
  };

  const toggleSuggestedHabit = (title: string) => {
    setSelectedHabits((prev) =>
      prev.includes(title) ? prev.filter((x) => x !== title) : [...prev, title]
    );
  };

  const addCustomHabitToSelection = () => {
    const clean = customHabit.trim();
    if (!clean) return;
    if (!selectedHabits.includes(clean)) {
      setSelectedHabits((prev) => [...prev, clean]);
    }
    setCustomHabit('');
  };

  const handleFinish = () => {
    const freedomNum = Number(freedomBillion.replace(',', '.'));
    const burnNum = Number(burnMillion.replace(',', '.'));
    const today = todayIso(0);

    updateProfile({
      displayName: displayName.trim() || 'Tom',
      fullName: fullName.trim() || displayName.trim() || 'Tom',
      title: roleTitle.trim(),
      northStar: northStar.trim(),
      freedomTargetVnd:
        Number.isFinite(freedomNum) && freedomNum > 0 ? Math.round(freedomNum * 1_000_000_000) : 0,
      monthlySafeBurnVnd:
        Number.isFinite(burnNum) && burnNum > 0 ? Math.round(burnNum * 1_000_000) : 0,
      onboardingCompleted: true,
    });

    if (goalTitle.trim()) {
      const targetNum = Math.max(1, Number(goalKrTarget) || 100);
      addGoal({
        period: currentQuarterLabel(),
        pillar: goalPillar,
        title: goalTitle.trim(),
        whyItMatters: northStar.trim() || 'Mục tiêu ưu tiên hàng đầu của tôi.',
        status: 'on_track',
        keyResults: goalKrTitle.trim()
          ? [
              {
                id: uid('kr'),
                title: goalKrTitle.trim(),
                current: 0,
                target: targetNum,
                unit: goalKrUnit.trim() || '%',
              },
            ]
          : [],
      });
    }

    for (const t of draftTasks) {
      addTask({
        title: t,
        leverageTier: 'high_leverage',
        domain: 'compass',
        status: 'todo',
        dueDate: today,
        estimatedMinutes: 60,
        pinnedToday: true,
      });
    }

    for (const acc of draftAccounts) {
      const balVnd = Math.round((Number(acc.balanceMillion) || 0) * 1_000_000);
      addAccount({
        name: acc.name,
        institution: acc.institution,
        type: acc.type,
        balanceVnd: balVnd,
        returnPct: 0,
        liquid: acc.liquid,
      });
    }

    const existingHabitTitles = new Set(data.habits.map((h) => h.title.toLowerCase()));
    for (const hTitle of selectedHabits) {
      if (existingHabitTitles.has(hTitle.toLowerCase())) continue;
      const preset = SUGGESTED_HABITS.find((s) => s.title === hTitle);
      addHabit({
        title: hTitle,
        category: preset?.category ?? 'mind',
        targetPerWeek: preset?.targetPerWeek ?? 5,
        unitLabel: preset?.unitLabel ?? 'ngày/tuần',
      });
    }

    pushToast({
      title: 'Thiết lập Tom’s OS hoàn tất!',
      description: 'Dữ liệu cá nhân của bạn đã sẵn sàng trên Tom Hub.',
      tone: 'ok',
    });
    navigate('/home');
  };

  const handleSkipAll = () => {
    updateProfile({ onboardingCompleted: true });
    navigate('/home');
  };

  return (
    <div className="os-container" style={{ maxWidth: 820 }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-text)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            Thiết lập nhanh · Bước {step + 1} / {STEPS.length}
          </div>
          <h1 style={{ margin: '4px 0 6px', fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Khởi tạo Tom’s OS theo cách của bạn
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
            Điền nhanh những gì bạn cần lúc này — mọi mục đều không bắt buộc và có thể sửa bất cứ lúc nào.
          </p>
        </div>

        <button type="button" className="btn btn-ghost btn-sm" onClick={handleSkipAll}>
          Để sau, vào thẳng Hub
        </button>
      </div>

      {/* Stepper */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {STEPS.map((s) => {
          const Icon = s.icon;
          const active = s.id === step;
          const passed = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              className="os-card interactive"
              onClick={() => setStep(s.id)}
              style={{
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                textAlign: 'left',
                borderColor: active ? 'var(--primary)' : undefined,
                background: active ? 'var(--primary-light)' : undefined,
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 999,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  background: passed || active ? 'var(--primary)' : 'var(--surface-2)',
                  color: passed || active ? 'var(--on-primary)' : 'var(--muted)',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {passed ? <Check size={13} /> : <Icon size={13} />}
              </span>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: active ? 700 : 500,
                  color: active ? 'var(--text)' : 'var(--muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {s.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* STEP 1: Identity & Theme */}
      {step === 0 && (
        <section className="os-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 className="os-card-title">1. Hồ sơ &amp; Không gian hiển thị</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Cá nhân hóa lời chào, định hướng cuộc sống và chọn chủ đề màu bạn dễ chịu nhất.
            </p>
          </div>

          <div className="os-grid-2">
            <div>
              <label className="os-field-label">Tên gọi trên OS</label>
              <input
                className="os-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="VD: Tom"
              />
            </div>
            <div>
              <label className="os-field-label">Họ và tên</label>
              <input
                className="os-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Nguyễn Việt Dũng"
              />
            </div>
          </div>

          <div>
            <label className="os-field-label">Vai trò hiện tại (tùy chọn)</label>
            <input
              className="os-input"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="VD: Product Builder · Nhà đầu tư cá nhân"
            />
          </div>

          <div>
            <label className="os-field-label">Kim chỉ nam / Mục tiêu lớn nhất năm nay (1 câu ngắn)</label>
            <input
              className="os-input"
              value={northStar}
              onChange={(e) => setNorthStar(e.target.value)}
              placeholder="VD: Xây sản phẩm giá trị, quản trị tài chính vững vàng và cân bằng cùng gia đình."
            />
          </div>

          <div>
            <label className="os-field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Palette size={14} /> Chọn giao diện bạn thích (đổi ngay lập tức)
            </label>
            <div className="os-grid-2" style={{ gap: 10 }}>
              {THEME_OPTIONS.map((t) => {
                const isSelected = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className="os-card interactive"
                    onClick={(e) => setTheme(t.id, { clientX: e.clientX, clientY: e.clientY })}
                    style={{
                      padding: '11px 13px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      borderColor: isSelected ? 'var(--primary)' : undefined,
                      background: isSelected ? 'var(--primary-light)' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          background: t.swatch,
                          border: '2px solid var(--border-strong)',
                          flexShrink: 0,
                        }}
                      />
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{t.label}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{t.desc}</div>
                      </div>
                    </div>
                    {isSelected && <span className="os-badge brand">Đang dùng</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* STEP 2: Goal & Top Tasks */}
      {step === 1 && (
        <section className="os-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 className="os-card-title">2. Mục tiêu chính &amp; Việc quan trọng hôm nay</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Chỉ cần 1 mục tiêu quan trọng nhất lúc này và vài đầu việc cần làm ngay để khởi động nhịp.
            </p>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface-2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700 }}>Mục tiêu Quý đầu tiên (tùy chọn)</div>
            <div className="os-grid-2">
              <div>
                <label className="os-field-label">Tên mục tiêu</label>
                <input
                  className="os-input"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="VD: Ra mắt sản phẩm AI hoặc hoàn thành lộ trình Poker"
                />
              </div>
              <div>
                <label className="os-field-label">Trụ cột</label>
                <select
                  className="os-select"
                  value={goalPillar}
                  onChange={(e) => setGoalPillar(e.target.value as LifePillar)}
                >
                  <option value="career">Sự nghiệp &amp; Sản phẩm</option>
                  <option value="wealth">Tài chính &amp; Đầu tư</option>
                  <option value="vitality">Sức khỏe &amp; Gia đình</option>
                  <option value="platform">Học tập &amp; Kỹ năng</option>
                </select>
              </div>
            </div>

            {goalTitle.trim() && (
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
                <div>
                  <label className="os-field-label">Chỉ số đo lường (KR)</label>
                  <input
                    className="os-input"
                    value={goalKrTitle}
                    onChange={(e) => setGoalKrTitle(e.target.value)}
                    placeholder="VD: Hoàn thành 27 bài học"
                  />
                </div>
                <div>
                  <label className="os-field-label">Mục tiêu</label>
                  <input
                    className="os-input tabular"
                    type="number"
                    value={goalKrTarget}
                    onChange={(e) => setGoalKrTarget(e.target.value)}
                  />
                </div>
                <div>
                  <label className="os-field-label">Đơn vị</label>
                  <input
                    className="os-input"
                    value={goalKrUnit}
                    onChange={(e) => setGoalKrUnit(e.target.value)}
                    placeholder="bài / %"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="os-field-label">1–3 Việc đòn bẩy cao cần làm hôm nay</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="os-input"
                value={taskDraft}
                onChange={(e) => setTaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDraftTask();
                  }
                }}
                placeholder="Gõ tên việc rồi nhấn Enter hoặc bấm Thêm..."
              />
              <button type="button" className="btn btn-primary" onClick={addDraftTask} disabled={!taskDraft.trim()}>
                <Plus size={15} /> Thêm
              </button>
            </div>

            {draftTasks.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                {draftTasks.map((t, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 13.5,
                    }}
                  >
                    <span>{t}</span>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 26, height: 26, color: 'var(--danger-fg)' }}
                      onClick={() => setDraftTasks((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={13.5} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* STEP 3: Wealth Baseline */}
      {step === 2 && (
        <section className="os-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 className="os-card-title">3. Mốc Tài chính Cá nhân (tùy chọn)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Bạn có thể bỏ qua bước này nếu chủ yếu theo dõi chi tiêu gia đình bên <strong>FamAgent</strong>. Hoặc nhập nhanh mốc tổng tài sản để theo dõi trên Tom Wealth.
            </p>
          </div>

          <div className="os-grid-2">
            <div>
              <label className="os-field-label">Mục tiêu Tự do Tài chính (tỷ ₫)</label>
              <input
                className="os-input tabular"
                type="number"
                step="0.5"
                min="0"
                value={freedomBillion}
                onChange={(e) => setFreedomBillion(e.target.value)}
                placeholder="VD: 15 (tức 15 tỷ ₫)"
              />
            </div>
            <div>
              <label className="os-field-label">Chi tiêu an toàn / tháng (triệu ₫)</label>
              <input
                className="os-input tabular"
                type="number"
                step="1"
                min="0"
                value={burnMillion}
                onChange={(e) => setBurnMillion(e.target.value)}
                placeholder="VD: 35 (tức 35 triệu ₫)"
              />
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface-2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700 }}>Thêm nhanh tài khoản / nguồn tài sản khởi điểm</div>
            <div className="os-grid-2" style={{ gap: 8 }}>
              <input
                className="os-input"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Tên (VD: Tiết kiệm, Danh mục ETF...)"
              />
              <input
                className="os-input"
                value={accInstitution}
                onChange={(e) => setAccInstitution(e.target.value)}
                placeholder="Nơi giữ (VD: Techcombank, TCBS...)"
              />
              <select
                className="os-select"
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
              >
                <option value="cash">Tiền mặt / Thanh khoản</option>
                <option value="savings">Tiết kiệm / Quỹ dự phòng</option>
                <option value="stocks">Cổ phiếu / ETF</option>
                <option value="gold">Vàng</option>
                <option value="crypto">Crypto</option>
                <option value="real_estate">Bất động sản</option>
                <option value="equity">Cổ phần / Kinh doanh</option>
              </select>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="os-input tabular"
                  type="number"
                  step="any"
                  min="0"
                  value={accBalanceMillion}
                  onChange={(e) => setAccBalanceMillion(e.target.value)}
                  placeholder="Số dư (triệu ₫)"
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={addDraftAccount}
                  disabled={!accName.trim() || !accBalanceMillion.trim()}
                >
                  <Plus size={14} /> Thêm
                </button>
              </div>
            </div>

            {draftAccounts.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                {draftAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 13,
                    }}
                  >
                    <div>
                      <strong>{acc.name}</strong> <span style={{ color: 'var(--muted)' }}>· {acc.institution}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong className="tabular">{acc.balanceMillion} tr ₫</strong>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 24, height: 24, color: 'var(--danger-fg)' }}
                        onClick={() => setDraftAccounts((prev) => prev.filter((x) => x.id !== acc.id))}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* STEP 4: Habits & Personal Apps */}
      {step === 3 && (
        <section className="os-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 className="os-card-title">4. Thói quen muốn duy trì &amp; Ứng dụng cá nhân</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Chọn nhanh các thói quen bạn muốn theo dõi (bỏ trống nếu chưa cần).
            </p>
          </div>

          <div className="os-grid-2" style={{ gap: 8 }}>
            {SUGGESTED_HABITS.map((h) => {
              const checked = selectedHabits.includes(h.title);
              return (
                <button
                  key={h.title}
                  type="button"
                  className="os-card interactive"
                  onClick={() => toggleSuggestedHabit(h.title)}
                  style={{
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    borderColor: checked ? 'var(--primary)' : undefined,
                    background: checked ? 'var(--primary-light)' : undefined,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{h.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      {h.targetPerWeek} {h.unitLabel}
                    </div>
                  </div>
                  <span className={`os-badge ${checked ? 'brand' : ''}`}>
                    {checked ? '✓ Chọn' : '+ Thêm'}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="os-input"
              value={customHabit}
              onChange={(e) => setCustomHabit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomHabitToSelection();
                }
              }}
              placeholder="Hoặc gõ thói quen riêng của bạn rồi nhấn Enter..."
            />
            <button
              type="button"
              className="btn"
              onClick={addCustomHabitToSelection}
              disabled={!customHabit.trim()}
            >
              <Plus size={14} /> Thêm
            </button>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface-2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700 }}>
              <Layers size={15} style={{ color: 'var(--primary)' }} /> Ứng dụng cá nhân đã sẵn sàng trên Topbar
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {data.customApps.map((app) => (
                <span key={app.id} className="os-badge ok">
                  ✓ {app.name}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Navigation Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <button
          type="button"
          className="btn"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          <ArrowLeft size={14} /> Quay lại
        </button>

        <div style={{ display: 'flex', gap: 8 }}>
          {step < STEPS.length - 1 ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setStep((s) => s + 1)}>
                Bỏ qua bước này
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep((s) => s + 1)}>
                Tiếp tục <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleFinish}>
              <Sparkles size={15} /> Hoàn tất &amp; Vào Tom Hub
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
