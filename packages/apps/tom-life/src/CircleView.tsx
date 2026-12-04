import React, { useMemo, useState } from 'react';
import {
  Cake,
  CalendarClock,
  Check,
  Gift,
  HeartHandshake,
  MessageCircleHeart,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  todayIso,
  useTomStore,
  type CircleContact,
  type RelationshipRing,
} from '@tom-os/db';
import { AvatarTone, EmptyState, Modal, useTomUI } from '@tom-os/ui';
import {
  daysUntilBirthday,
  deriveInitials,
  formatBirthdayVi,
  formatDateVi,
  getContactGapDays,
  isContactOverdue,
  pastelStyle,
  RING_META,
} from './helpers';

const RING_KEYS: RelationshipRing[] = ['inner_family', 'close_friends', 'mentors', 'partners'];
const CADENCE_PRESETS = [3, 7, 10, 14, 30, 60];
const AVATAR_TONES = [0, 1, 2, 3, 4, 5, 6, 7];

const QUICK_TOUCH_NOTES = [
  'Gọi điện hỏi thăm sức khỏe & trò chuyện ấm cúng',
  'Cà phê trao đổi sâu về công việc, sản phẩm & cuộc sống',
  'Nhắn tin chia sẻ tài liệu giá trị & hẹn lịch gặp sắp tới',
  'Dành trọn buổi tối sum vầy chất lượng không nhìn điện thoại',
];

export interface CircleViewProps {
  createModalOpen: boolean;
  onOpenCreateModal: () => void;
  onCloseCreateModal: () => void;
}

interface ContactFormState {
  name: string;
  initials: string;
  ring: RelationshipRing;
  roleTitle: string;
  birthday: string;
  cadenceDays: number;
  lastConnectedDate: string;
  favoritesAndNotes: string;
  openPromise: string;
  avatarTone: number;
}

function createEmptyFormState(today: string): ContactFormState {
  return {
    name: '',
    initials: '',
    ring: 'mentors',
    roleTitle: '',
    birthday: '',
    cadenceDays: 14,
    lastConnectedDate: today,
    favoritesAndNotes: '',
    openPromise: '',
    avatarTone: 1,
  };
}

function contactToFormState(c: CircleContact): ContactFormState {
  return {
    name: c.name,
    initials: c.initials,
    ring: c.ring,
    roleTitle: c.roleTitle,
    birthday: c.birthday ?? '',
    cadenceDays: c.cadenceDays,
    lastConnectedDate: c.lastConnectedDate,
    favoritesAndNotes: c.favoritesAndNotes,
    openPromise: c.openPromise ?? '',
    avatarTone: c.avatarTone,
  };
}

export const CircleView: React.FC<CircleViewProps> = ({
  createModalOpen,
  onOpenCreateModal,
  onCloseCreateModal,
}) => {
  const { data, addContact, updateContact, touchContactToday, deleteContact } = useTomStore();
  const { pushToast } = useTomUI();

  const today = todayIso(0);

  // Filters
  const [ringFilter, setRingFilter] = useState<'all' | RelationshipRing>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'overdue' | 'promise'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Edit / Create Modal state
  const [editingContact, setEditingContact] = useState<CircleContact | null>(null);
  const [formState, setFormState] = useState<ContactFormState>(() => createEmptyFormState(today));

  // Quick Connection Log Modal state
  const [touchModalContact, setTouchModalContact] = useState<CircleContact | null>(null);
  const [touchNote, setTouchNote] = useState('');
  const [clearPromiseOnTouch, setClearPromiseOnTouch] = useState(false);

  const isEditorOpen = createModalOpen || editingContact !== null;

  const openNewContactModal = () => {
    setEditingContact(null);
    setFormState(createEmptyFormState(today));
    onOpenCreateModal();
  };

  const openEditContactModal = (c: CircleContact) => {
    setEditingContact(c);
    setFormState(contactToFormState(c));
  };

  const closeEditorModal = () => {
    setEditingContact(null);
    onCloseCreateModal();
  };

  const sortedAndFilteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...data.contacts]
      .filter((c) => {
        if (ringFilter !== 'all' && c.ring !== ringFilter) return false;
        if (statusFilter === 'overdue' && !isContactOverdue(c, today)) return false;
        if (statusFilter === 'promise' && !c.openPromise?.trim()) return false;
        if (q) {
          const hay = `${c.name} ${c.roleTitle} ${c.favoritesAndNotes} ${c.openPromise ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aOver = isContactOverdue(a, today) ? 1 : 0;
        const bOver = isContactOverdue(b, today) ? 1 : 0;
        if (aOver !== bOver) return bOver - aOver;
        const aRatio = getContactGapDays(a, today) / Math.max(1, a.cadenceDays);
        const bRatio = getContactGapDays(b, today) / Math.max(1, b.cadenceDays);
        return bRatio - aRatio;
      });
  }, [data.contacts, ringFilter, statusFilter, searchQuery, today]);

  const overdueTotal = useMemo(
    () => data.contacts.filter((c) => isContactOverdue(c, today)).length,
    [data.contacts, today]
  );

  const openPromiseTotal = useMemo(
    () => data.contacts.filter((c) => Boolean(c.openPromise?.trim())).length,
    [data.contacts]
  );

  const handleQuickOneClickTouch = (c: CircleContact) => {
    touchContactToday(c.id);
    pushToast({
      title: `Đã ghi nhận kết nối với ${c.name}`,
      description: `Nhịp quan hệ đã chuyển sang trạng thái Ấm áp (${c.cadenceDays} ngày/lần).`,
      tone: 'ok',
    });
  };

  const handleConfirmTouchModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!touchModalContact) return;
    const trimmedNote = touchNote.trim();
    touchContactToday(touchModalContact.id, trimmedNote || undefined);
    if (clearPromiseOnTouch && touchModalContact.openPromise) {
      updateContact(touchModalContact.id, { openPromise: undefined });
    }
    pushToast({
      title: `Đã lưu nhật ký kết nối cùng ${touchModalContact.name}`,
      description: trimmedNote || 'Đã cập nhật ngày trò chuyện gần nhất là hôm nay.',
      tone: 'ok',
    });
    setTouchModalContact(null);
    setTouchNote('');
    setClearPromiseOnTouch(false);
  };

  const handleSubmitContactForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formState.name.trim();
    if (!cleanName) return;

    const payload: Omit<CircleContact, 'id'> = {
      name: cleanName,
      initials: (formState.initials.trim() || deriveInitials(cleanName)).slice(0, 2).toUpperCase(),
      ring: formState.ring,
      roleTitle: formState.roleTitle.trim() || RING_META[formState.ring].desc,
      birthday: formState.birthday.trim() || undefined,
      cadenceDays: Math.max(1, Math.round(formState.cadenceDays || 14)),
      lastConnectedDate: formState.lastConnectedDate || today,
      favoritesAndNotes: formState.favoritesAndNotes.trim(),
      openPromise: formState.openPromise.trim() || undefined,
      avatarTone: formState.avatarTone,
    };

    if (editingContact) {
      updateContact(editingContact.id, payload);
      pushToast({
        title: `Đã cập nhật thông tin ${cleanName}`,
        description: `${RING_META[payload.ring].label} · Nhịp ${payload.cadenceDays} ngày/lần`,
        tone: 'ok',
      });
    } else {
      addContact(payload);
      pushToast({
        title: `Đã thêm ${cleanName} vào Tom Circle`,
        description: `Vòng tròn ${RING_META[payload.ring].label} · Nhịp ${payload.cadenceDays} ngày/lần`,
        tone: 'ok',
      });
    }
    closeEditorModal();
  };

  const handleDeleteContact = (c: CircleContact) => {
    deleteContact(c.id);
    pushToast({
      title: `Đã xóa ${c.name} khỏi Tom Circle`,
      description: 'Bạn luôn có thể thêm lại bất cứ lúc nào.',
    });
    if (editingContact?.id === c.id) {
      closeEditorModal();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Filter & Search Toolbar Card */}
      <section className="os-card" aria-label="Bộ lọc vòng tròn mối quan hệ">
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
          <div>
            <h2 className="os-card-title">
              <HeartHandshake size={18} style={{ color: 'var(--primary)' }} />
              <span>Vòng Tròn Quan Hệ Sâu Sắc (Personal CRM)</span>
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Chủ động chăm sóc gia đình, tri kỷ, mentor và đối tác bằng sự chân thành — không để công việc cuốn trôi những kết nối quý giá.
            </p>
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={openNewContactModal}>
            <Plus size={15} />+ Thêm người quan trọng
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          {/* Relationship Ring Filter Chips */}
          <div className="os-chip-row" role="group" aria-label="Lọc theo vòng tròn mối quan hệ">
            <button
              type="button"
              className={`os-chip ${ringFilter === 'all' ? 'active' : ''}`}
              onClick={() => setRingFilter('all')}
            >
              Tất cả ({data.contacts.length})
            </button>
            {RING_KEYS.map((rk) => {
              const count = data.contacts.filter((c) => c.ring === rk).length;
              return (
                <button
                  key={rk}
                  type="button"
                  className={`os-chip ${ringFilter === rk ? 'active' : ''}`}
                  onClick={() => setRingFilter(rk)}
                >
                  {RING_META[rk].label} ({count})
                </button>
              );
            })}
          </div>

          {/* Status Filter & Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`os-chip ${statusFilter === 'overdue' ? 'active' : ''}`}
              onClick={() => setStatusFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))}
            >
              Đến nhịp hỏi thăm ({overdueTotal})
            </button>
            <button
              type="button"
              className={`os-chip ${statusFilter === 'promise' ? 'active' : ''}`}
              onClick={() => setStatusFilter((prev) => (prev === 'promise' ? 'all' : 'promise'))}
            >
              Lời hứa đang mở ({openPromiseTotal})
            </button>
            <div style={{ position: 'relative', minWidth: 210 }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="search"
                className="os-input"
                style={{ height: 32, paddingLeft: 30, fontSize: 12.5 }}
                placeholder="Tìm tên, sở thích, lời hứa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Rich Contact Cards Grid */}
      {sortedAndFilteredContacts.length === 0 ? (
        <EmptyState
          icon={<Users size={28} />}
          title="Không tìm thấy người phù hợp bộ lọc"
          description="Thử chuyển về Tất cả vòng tròn hoặc thêm những người thân, mentor, đối tác quan trọng nhất vào Tom Circle."
          action={
            <div style={{ display: 'flex', gap: 8 }}>
              {(ringFilter !== 'all' || statusFilter !== 'all' || searchQuery) && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setRingFilter('all');
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                >
                  Đặt lại bộ lọc
                </button>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={openNewContactModal}>
                <Plus size={14} />+ Thêm người quan trọng
              </button>
            </div>
          }
        />
      ) : (
        <div className="os-grid-2">
          {sortedAndFilteredContacts.map((c) => {
            const gapDays = getContactGapDays(c, today);
            const overdue = isContactOverdue(c, today);
            const ringInfo = RING_META[c.ring];
            const formattedBday = formatBirthdayVi(c.birthday);
            const bdayCountdown = daysUntilBirthday(c.birthday);
            const freshnessPct = Math.max(
              8,
              Math.min(100, Math.round(((c.cadenceDays - gapDays) / Math.max(1, c.cadenceDays)) * 100))
            );
            const connectedToday = gapDays === 0;

            return (
              <article
                key={c.id}
                className="os-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  borderColor: overdue ? 'var(--primary-border)' : undefined,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {/* Card Top Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <AvatarTone initials={c.initials} tone={c.avatarTone} size={46} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            flexWrap: 'wrap',
                          }}
                        >
                          <h3
                            style={{
                              margin: 0,
                              fontSize: 16,
                              fontWeight: 600,
                              color: 'var(--text)',
                            }}
                          >
                            {c.name}
                          </h3>
                          <span
                            className="os-badge"
                            style={pastelStyle(ringInfo.catIndex)}
                          >
                            {ringInfo.label}
                          </span>
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                          {c.roleTitle}
                        </div>
                      </div>
                    </div>

                    {/* Semantic Cadence Status Badge */}
                    <span className={`os-badge ${overdue ? 'warn' : 'ok'}`}>
                      {overdue ? 'Đến nhịp hỏi thăm' : 'Ấm áp'}
                    </span>
                  </div>

                  {/* Cadence Rhythm & Birthday Meta Strip */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface-2)',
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
                        flexWrap: 'wrap',
                        fontSize: 12.5,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          color: 'var(--text-2)',
                        }}
                      >
                        <CalendarClock size={14} style={{ color: 'var(--muted)' }} />
                        <span>
                          Trò chuyện gần nhất:{' '}
                          <strong className="tabular">
                            {gapDays === 0 ? 'Hôm nay' : `${gapDays} ngày trước`}
                          </strong>{' '}
                          ({formatDateVi(c.lastConnectedDate)})
                        </span>
                      </span>
                      <span className="tabular" style={{ color: 'var(--muted)', fontWeight: 600 }}>
                        Nhịp {c.cadenceDays} ngày/lần
                      </span>
                    </div>

                    <div className="os-progress-track" style={{ height: 5 }}>
                      <div
                        className="os-progress-fill"
                        style={{
                          width: overdue ? '100%' : `${freshnessPct}%`,
                          background: overdue ? 'var(--warn-fg)' : 'var(--ok-fg)',
                        }}
                      />
                    </div>

                    {formattedBday && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 12,
                          color:
                            bdayCountdown !== null && bdayCountdown <= 21
                              ? 'var(--primary-text)'
                              : 'var(--muted)',
                          fontWeight: bdayCountdown !== null && bdayCountdown <= 21 ? 600 : 400,
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Cake size={13} />
                          Sinh nhật: <span className="tabular">{formattedBday}</span>
                        </span>
                        {bdayCountdown !== null && bdayCountdown <= 30 && (
                          <span className="os-badge brand tabular">
                            {bdayCountdown === 0
                              ? 'Sinh nhật hôm nay!'
                              : `Còn ${bdayCountdown} ngày`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Highlighted Open Promise */}
                  {c.openPromise && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--primary-light)',
                        border: '1px solid var(--primary-border)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: 'var(--primary-text)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            marginBottom: 2,
                          }}
                        >
                          <Gift size={13} />
                          LỜI HỨA / VIỆC MUỐN LÀM CÙNG NHAU
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>
                          {c.openPromise}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 26, padding: '0 8px', fontSize: 11.5, flexShrink: 0 }}
                        title="Đánh dấu đã hoàn thành lời hứa này"
                        onClick={() => {
                          updateContact(c.id, { openPromise: undefined });
                          pushToast({
                            title: 'Đã hoàn thành lời hứa trọn vẹn!',
                            description: `${c.name}: "${c.openPromise}"`,
                            tone: 'ok',
                          });
                        }}
                      >
                        <Check size={12} />
                        Đã giữ lời
                      </button>
                    </div>
                  )}

                  {/* Favorites & Notes */}
                  {c.favoritesAndNotes && (
                    <div
                      style={{
                        fontSize: 13,
                        color: 'var(--text-2)',
                        lineHeight: 1.55,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {c.favoritesAndNotes}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div
                  style={{
                    paddingTop: 12,
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={overdue ? 'btn btn-primary btn-sm' : 'btn btn-soft btn-sm'}
                      onClick={() => handleQuickOneClickTouch(c)}
                    >
                      <Check size={14} />
                      {connectedToday ? 'Đã kết nối hôm nay' : 'Ghi nhận kết nối hôm nay'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setTouchModalContact(c);
                        setTouchNote('');
                        setClearPromiseOnTouch(false);
                      }}
                    >
                      <MessageCircleHeart size={14} />+ Ghi chú trò chuyện
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      className="btn-icon"
                      title="Chỉnh sửa thông tin"
                      aria-label={`Chỉnh sửa ${c.name}`}
                      onClick={() => openEditContactModal(c)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      title="Xóa liên hệ"
                      aria-label={`Xóa ${c.name}`}
                      onClick={() => handleDeleteContact(c)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Touch Contact With Note Modal */}
      <Modal
        open={touchModalContact !== null}
        onClose={() => setTouchModalContact(null)}
        title={
          touchModalContact
            ? `Ghi nhận kết nối hôm nay · ${touchModalContact.name}`
            : 'Ghi nhận kết nối hôm nay'
        }
        subtitle="Lưu lại đôi dòng đáng nhớ để lần trò chuyện tiếp theo thêm sâu sắc và tinh tế."
        footer={
          <>
            <button type="button" className="btn" onClick={() => setTouchModalContact(null)}>
              Đóng
            </button>
            <button type="submit" form="touch-contact-form" className="btn btn-primary">
              <Check size={15} />
              Xác nhận kết nối hôm nay
            </button>
          </>
        }
      >
        {touchModalContact && (
          <form
            id="touch-contact-form"
            onSubmit={handleConfirmTouchModal}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div>
              <span className="os-field-label">Chọn nhanh bối cảnh kết nối</span>
              <div className="os-chip-row">
                {QUICK_TOUCH_NOTES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="os-chip"
                    style={{ height: 'auto', padding: '5px 10px', textAlign: 'left' }}
                    onClick={() => setTouchNote(sample)}
                  >
                    + {sample}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="touch-note-textarea" className="os-field-label">
                Điều đáng nhớ trong cuộc trò chuyện hôm nay (tùy chọn)
              </label>
              <textarea
                id="touch-note-textarea"
                rows={3}
                className="os-textarea"
                placeholder="VD: Hỏi thăm dự án mới, chia sẻ góc nhìn chiến lược 2027..."
                value={touchNote}
                onChange={(e) => setTouchNote(e.target.value)}
              />
            </div>

            {touchModalContact.openPromise && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface-2)',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <input
                  type="checkbox"
                  checked={clearPromiseOnTouch}
                  onChange={(e) => setClearPromiseOnTouch(e.target.checked)}
                />
                <span>
                  Đồng thời đánh dấu đã hoàn thành lời hứa:{' '}
                  <strong>"{touchModalContact.openPromise}"</strong>
                </span>
              </label>
            )}
          </form>
        )}
      </Modal>

      {/* Add / Edit Contact Modal */}
      <Modal
        open={isEditorOpen}
        onClose={closeEditorModal}
        maxWidth={600}
        title={
          editingContact
            ? `Chỉnh sửa · ${editingContact.name}`
            : 'Thêm Người Quan Trọng Vào Tom Circle'
        }
        subtitle="Thiết lập nhịp hỏi thăm chủ động, sở thích tinh tế và những lời hứa cần trân trọng."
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
              {editingContact && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ color: 'var(--danger-fg)' }}
                  onClick={() => handleDeleteContact(editingContact)}
                >
                  <Trash2 size={14} />
                  Xóa liên hệ
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={closeEditorModal}>
                Hủy
              </button>
              <button
                type="submit"
                form="circle-contact-form"
                className="btn btn-primary"
                disabled={!formState.name.trim()}
              >
                <Sparkles size={15} />
                {editingContact ? 'Lưu cập nhật' : 'Thêm vào Tom Circle'}
              </button>
            </div>
          </div>
        }
      >
        <form
          id="circle-contact-form"
          onSubmit={handleSubmitContactForm}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          {/* Avatar Preview + Tone Picker */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '10px 14px',
              borderRadius: 'var(--radius-card)',
              background: 'var(--surface-2)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AvatarTone
                initials={formState.initials.trim() || deriveInitials(formState.name)}
                tone={formState.avatarTone}
                size={42}
              />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {formState.name.trim() || 'Tên người thân / Mentor / Đối tác'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Chọn sắc thái Avatar bên phải
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {AVATAR_TONES.map((toneIdx) => (
                <button
                  key={toneIdx}
                  type="button"
                  aria-label={`Màu đại diện ${toneIdx + 1}`}
                  onClick={() => setFormState((prev) => ({ ...prev, avatarTone: toneIdx }))}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    border:
                      formState.avatarTone === toneIdx
                        ? '2px solid var(--text)'
                        : '1px solid var(--border-strong)',
                    background: `var(--cat-${toneIdx}-bg)`,
                    color: `var(--cat-${toneIdx}-fg)`,
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                >
                  {formState.avatarTone === toneIdx ? '✓' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="os-grid-2">
            <div>
              <label htmlFor="contact-name" className="os-field-label">
                Họ tên / Cách gọi thân thương *
              </label>
              <input
                id="contact-name"
                type="text"
                required
                className="os-input"
                placeholder="VD: Anh Minh Tuấn · Product Mentor"
                value={formState.name}
                onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
              />
            </div>

            <div>
              <label htmlFor="contact-ring" className="os-field-label">
                Vòng tròn mối quan hệ
              </label>
              <select
                id="contact-ring"
                className="os-select"
                value={formState.ring}
                onChange={(e) => {
                  const nextRing = e.target.value as RelationshipRing;
                  setFormState((prev) => ({
                    ...prev,
                    ring: nextRing,
                    cadenceDays: editingContact
                      ? prev.cadenceDays
                      : RING_META[nextRing].defaultCadence,
                  }));
                }}
              >
                {RING_KEYS.map((rk) => (
                  <option key={rk} value={rk}>
                    {RING_META[rk].label} — {RING_META[rk].desc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="os-grid-2">
            <div>
              <label htmlFor="contact-role" className="os-field-label">
                Vai trò / Mối gắn kết
              </label>
              <input
                id="contact-role"
                type="text"
                className="os-input"
                placeholder="VD: Mentor chiến lược · Bạn đồng hành"
                value={formState.roleTitle}
                onChange={(e) => setFormState((prev) => ({ ...prev, roleTitle: e.target.value }))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 10 }}>
              <div>
                <label htmlFor="contact-initials" className="os-field-label">
                  Viết tắt
                </label>
                <input
                  id="contact-initials"
                  type="text"
                  maxLength={2}
                  className="os-input"
                  placeholder={deriveInitials(formState.name)}
                  value={formState.initials}
                  onChange={(e) => setFormState((prev) => ({ ...prev, initials: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="contact-bday" className="os-field-label">
                  Sinh nhật (MM-DD)
                </label>
                <input
                  id="contact-bday"
                  type="text"
                  className="os-input tabular"
                  placeholder="VD: 12-18"
                  value={formState.birthday}
                  onChange={(e) => setFormState((prev) => ({ ...prev, birthday: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="os-grid-2">
            <div>
              <label htmlFor="contact-cadence" className="os-field-label">
                Nhịp kết nối mong muốn (số ngày/lần)
              </label>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  id="contact-cadence"
                  type="number"
                  min={1}
                  max={365}
                  className="os-input tabular"
                  style={{ width: 84 }}
                  value={formState.cadenceDays}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      cadenceDays: Number.parseInt(e.target.value, 10) || 7,
                    }))
                  }
                />
                {CADENCE_PRESETS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`os-chip tabular ${formState.cadenceDays === d ? 'active' : ''}`}
                    style={{ height: 30, padding: '0 8px', fontSize: 11.5 }}
                    onClick={() => setFormState((prev) => ({ ...prev, cadenceDays: d }))}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="contact-last-date" className="os-field-label">
                Lần kết nối gần nhất
              </label>
              <input
                id="contact-last-date"
                type="date"
                className="os-input tabular"
                value={formState.lastConnectedDate}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, lastConnectedDate: e.target.value }))
                }
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-promise" className="os-field-label">
              Lời hứa đang mở / Điều muốn chủ động trao giá trị (Open Promise)
            </label>
            <input
              id="contact-promise"
              type="text"
              className="os-input"
              placeholder="VD: Gửi tặng cuốn sách hay / Đặt lịch ăn tối cùng gia đình..."
              value={formState.openPromise}
              onChange={(e) => setFormState((prev) => ({ ...prev, openPromise: e.target.value }))}
            />
          </div>

          <div>
            <label htmlFor="contact-notes" className="os-field-label">
              Sở thích tinh tế & Ghi chú gắn kết dài hạn
            </label>
            <textarea
              id="contact-notes"
              rows={3}
              className="os-textarea"
              placeholder="Gu cà phê, mối quan tâm lớn hiện tại, câu chuyện gia đình cần nhớ..."
              value={formState.favoritesAndNotes}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, favoritesAndNotes: e.target.value }))
              }
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
