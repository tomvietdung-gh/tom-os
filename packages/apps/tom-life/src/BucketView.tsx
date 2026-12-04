import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Flag,
  Plus,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useTomStore, type BucketItem } from '@tom-os/db';
import { EmptyState, Modal, useTomUI } from '@tom-os/ui';
import {
  BUCKET_CATEGORIES,
  BUCKET_CATEGORY_META,
  formatDateVi,
  pastelStyle,
} from './helpers';

export interface BucketViewProps {
  bucketModalOpen: boolean;
  onOpenBucketModal: () => void;
  onCloseBucketModal: () => void;
}

export const BucketView: React.FC<BucketViewProps> = ({
  bucketModalOpen,
  onOpenBucketModal,
  onCloseBucketModal,
}) => {
  const { data, addBucketItem, toggleBucketItem } = useTomStore();
  const { pushToast } = useTomUI();

  const currentYear = new Date().getFullYear();

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<'all' | BucketItem['category']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  // Add Bucket Modal state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BucketItem['category']>('Trải nghiệm & Du lịch');
  const [targetYear, setTargetYear] = useState<number>(currentYear + 1);
  const [notes, setNotes] = useState('');

  const totalCount = data.bucketList.length;
  const completedCount = useMemo(
    () => data.bucketList.filter((b) => b.completed).length,
    [data.bucketList]
  );
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredItems = useMemo(() => {
    return [...data.bucketList]
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (statusFilter === 'pending' && item.completed) return false;
        if (statusFilter === 'completed' && !item.completed) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.targetYear - b.targetYear;
      });
  }, [data.bucketList, categoryFilter, statusFilter]);

  const handleToggleItem = (item: BucketItem) => {
    const nextCompleted = !item.completed;
    toggleBucketItem(item.id);
    pushToast({
      title: nextCompleted
        ? 'Chúc mừng bạn đã chạm tới một ước mơ!'
        : 'Đã mở lại mục tiêu trải nghiệm',
      description: item.title,
      tone: nextCompleted ? 'ok' : 'info',
    });
  };

  const handleAddBucket = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const cleanYear = Math.max(currentYear, Math.min(2060, Math.round(targetYear || currentYear + 1)));
    addBucketItem({
      title: cleanTitle,
      category,
      targetYear: cleanYear,
      completed: false,
      notes: notes.trim() || undefined,
    });

    pushToast({
      title: 'Đã thêm vào Life Bucket List',
      description: `${cleanTitle} (Mục tiêu ${cleanYear})`,
      tone: 'ok',
    });

    setTitle('');
    setCategory('Trải nghiệm & Du lịch');
    setTargetYear(currentYear + 1);
    setNotes('');
    onCloseBucketModal();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Dreams Achieved Progress Banner */}
      <section className="os-card spotlight" aria-label="Tiến độ Life Bucket List">
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <h2 className="os-card-title">
              <Compass size={18} style={{ color: 'var(--primary)' }} />
              <span>Bản Đồ Những Ước Mơ & Trải Nghiệm Đáng Sống (Life Bucket List)</span>
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Tự do tài chính là phương tiện — sống một cuộc đời phong phú trải nghiệm, khỏe mạnh và cống hiến cho gia đình mới là đích đến.
            </p>
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenBucketModal}>
            <Plus size={15} />+ Thêm ước mơ / trải nghiệm
          </button>
        </div>

        {/* Overall Progress Bar */}
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-card)',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                fontSize: 13.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Trophy size={16} style={{ color: 'var(--primary)' }} />
              Hành trình hiện thực hóa ước mơ
            </span>
            <span className="tabular" style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary-text)' }}>
              {completedCount} / {totalCount} hoàn thành ({progressPct}%)
            </span>
          </div>

          <div className="os-progress-track" style={{ height: 9 }}>
            <div
              className="os-progress-fill"
              style={{
                width: `${progressPct}%`,
                background: progressPct === 100 && totalCount > 0 ? 'var(--ok-fg)' : 'var(--primary)',
              }}
            />
          </div>

          {/* Mini Category Breakdown */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              paddingTop: 4,
            }}
          >
            {BUCKET_CATEGORIES.map((cat) => {
              const catItems = data.bucketList.filter((b) => b.category === cat);
              const catDone = catItems.filter((b) => b.completed).length;
              const meta = BUCKET_CATEGORY_META[cat];
              return (
                <span
                  key={cat}
                  className="os-badge tabular"
                  style={pastelStyle(meta.catIndex)}
                >
                  {cat}: {catDone}/{catItems.length}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="os-card" style={{ padding: '14px 18px' }} aria-label="Bộ lọc Bucket List">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          {/* Category Filter */}
          <div className="os-chip-row" role="group" aria-label="Lọc theo danh mục ước mơ">
            <button
              type="button"
              className={`os-chip ${categoryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setCategoryFilter('all')}
            >
              Tất cả ({totalCount})
            </button>
            {BUCKET_CATEGORIES.map((cat) => {
              const count = data.bucketList.filter((b) => b.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`os-chip ${categoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          {/* Status Filter */}
          <div className="os-chip-row" role="group" aria-label="Lọc theo trạng thái">
            <button
              type="button"
              className={`os-chip ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              Mọi trạng thái
            </button>
            <button
              type="button"
              className={`os-chip ${statusFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setStatusFilter('pending')}
            >
              Đang ấp ủ ({totalCount - completedCount})
            </button>
            <button
              type="button"
              className={`os-chip ${statusFilter === 'completed' ? 'active' : ''}`}
              onClick={() => setStatusFilter('completed')}
            >
              Đã chạm đích ({completedCount})
            </button>
          </div>
        </div>
      </section>

      {/* Bucket List Grid */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<Flag size={28} />}
          title="Chưa có mục tiêu nào khớp bộ lọc"
          description="Hãy viết xuống những trải nghiệm du lịch, cột mốc sức khỏe, gia đình hoặc di sản bạn muốn chinh phục."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenBucketModal}>
              <Plus size={14} />+ Thêm ước mơ / trải nghiệm
            </button>
          }
        />
      ) : (
        <div className="os-grid-2">
          {filteredItems.map((item) => {
            const catMeta = BUCKET_CATEGORY_META[item.category];
            return (
              <article
                key={item.id}
                className="os-card"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 14,
                  borderColor: item.completed ? 'var(--ok-fg)' : undefined,
                  opacity: item.completed ? 0.94 : 1,
                }}
              >
                {/* Interactive Check Toggle */}
                <button
                  type="button"
                  aria-pressed={item.completed}
                  aria-label={
                    item.completed
                      ? `Bỏ đánh dấu hoàn thành: ${item.title}`
                      : `Đánh dấu hoàn thành: ${item.title}`
                  }
                  title={
                    item.completed
                      ? 'Đã chạm đích — bấm để chuyển lại về đang ấp ủ'
                      : 'Bấm để đánh dấu đã hoàn thành ước mơ này!'
                  }
                  onClick={() => handleToggleItem(item)}
                  style={{
                    width: 32,
                    height: 32,
                    marginTop: 2,
                    borderRadius: '50%',
                    border: item.completed
                      ? '2px solid var(--ok-fg)'
                      : '2px solid var(--border-strong)',
                    background: item.completed ? 'var(--ok-bg)' : 'var(--surface-2)',
                    color: item.completed ? 'var(--ok-fg)' : 'var(--muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    transition: 'all 0.15s ease',
                  }}
                >
                  {item.completed && <Check size={16} strokeWidth={2.8} />}
                </button>

                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span className="os-badge" style={pastelStyle(catMeta.catIndex)}>
                      {item.category}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="os-badge tabular">Mốc {item.targetYear}</span>
                      {item.completed && (
                        <span className="os-badge ok">
                          <Sparkles size={11} />
                          {item.completedAt
                            ? `Đạt ${formatDateVi(item.completedAt)}`
                            : 'Đã hoàn thành'}
                        </span>
                      )}
                    </div>
                  </div>

                  <h3
                    style={{
                      margin: 0,
                      fontSize: 15.5,
                      fontWeight: 600,
                      lineHeight: 1.42,
                      color: 'var(--text)',
                      textDecoration: item.completed ? 'line-through' : 'none',
                      textDecorationColor: 'var(--muted)',
                    }}
                  >
                    {item.title}
                  </h3>

                  {item.notes && (
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', lineHeight: 1.55 }}>
                      {item.notes}
                    </p>
                  )}

                  <div style={{ paddingTop: 4 }}>
                    <button
                      type="button"
                      className={item.completed ? 'btn btn-ghost btn-sm' : 'btn btn-soft btn-sm'}
                      onClick={() => handleToggleItem(item)}
                    >
                      <Check size={13} />
                      {item.completed ? 'Hoàn tác trạng thái' : 'Đánh dấu đã chạm đích'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Bucket Item Modal */}
      <Modal
        open={bucketModalOpen}
        onClose={onCloseBucketModal}
        title="Thêm Ước Mơ / Trải Nghiệm Vào Bucket List"
        subtitle="Đặt cột mốc năm cụ thể để biến ước mơ thành kế hoạch có thật trong đời."
        footer={
          <>
            <button type="button" className="btn" onClick={onCloseBucketModal}>
              Hủy
            </button>
            <button
              type="submit"
              form="add-bucket-form"
              className="btn btn-primary"
              disabled={!title.trim()}
            >
              <Plus size={15} />
              Lưu vào Bucket List
            </button>
          </>
        }
      >
        <form
          id="add-bucket-form"
          onSubmit={handleAddBucket}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label htmlFor="bucket-title" className="os-field-label">
              Tên ước mơ / trải nghiệm muốn chinh phục *
            </label>
            <input
              id="bucket-title"
              type="text"
              required
              className="os-input"
              placeholder="VD: Đưa bố mẹ và gia đình du lịch châu Âu mùa thu..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="os-grid-2">
            <div>
              <label htmlFor="bucket-category" className="os-field-label">
                Lĩnh vực cuộc sống
              </label>
              <select
                id="bucket-category"
                className="os-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as BucketItem['category'])}
              >
                {BUCKET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bucket-year" className="os-field-label">
                Năm mục tiêu thực hiện
              </label>
              <input
                id="bucket-year"
                type="number"
                min={currentYear}
                max={2060}
                className="os-input tabular"
                value={targetYear}
                onChange={(e) =>
                  setTargetYear(Number.parseInt(e.target.value, 10) || currentYear + 1)
                }
              />
            </div>
          </div>

          <div>
            <label htmlFor="bucket-notes" className="os-field-label">
              Ghi chú chuẩn bị / Hình dung cảm xúc khi hoàn thành (tùy chọn)
            </label>
            <textarea
              id="bucket-notes"
              rows={3}
              className="os-textarea"
              placeholder="Kế hoạch tích lũy thời gian, sức khỏe hoặc người đồng hành..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
