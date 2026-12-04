import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Heart,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { todayIso, useTomStore, type MemoryMoment } from '@tom-os/db';
import { EmptyState, Modal, useTomUI } from '@tom-os/ui';
import { EMOTION_META, EMOTION_TAGS, formatDateVi, pastelStyle } from './helpers';

const TONE_INDICES = [0, 1, 2, 3, 4, 5, 6, 7];

export interface MemoriesViewProps {
  memoryModalOpen: boolean;
  onOpenMemoryModal: () => void;
  onCloseMemoryModal: () => void;
}

export const MemoriesView: React.FC<MemoriesViewProps> = ({
  memoryModalOpen,
  onOpenMemoryModal,
  onCloseMemoryModal,
}) => {
  const { data, addMemory, deleteMemory } = useTomStore();
  const { pushToast } = useTomUI();

  const today = todayIso(0);

  // Filters & Spotlight Recall
  const [emotionFilter, setEmotionFilter] = useState<'all' | MemoryMoment['emotionTag']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [recalledId, setRecalledId] = useState<string | null>(null);

  // Add Memory Modal Form
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [emotionTag, setEmotionTag] = useState<MemoryMoment['emotionTag']>('Biết ơn');
  const [highlightMetric, setHighlightMetric] = useState('');
  const [story, setStory] = useState('');
  const [toneIndex, setToneIndex] = useState<number>(0);

  const filteredMemories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...data.memories]
      .filter((m) => {
        if (emotionFilter !== 'all' && m.emotionTag !== emotionFilter) return false;
        if (q) {
          const hay = `${m.title} ${m.story} ${m.highlightMetric ?? ''} ${m.emotionTag}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.memories, emotionFilter, searchQuery]);

  const recalledMoment = useMemo(
    () => (recalledId ? data.memories.find((m) => m.id === recalledId) ?? null : null),
    [data.memories, recalledId]
  );

  const handleRandomRecall = () => {
    if (data.memories.length === 0) return;
    const candidates =
      data.memories.length > 1
        ? data.memories.filter((m) => m.id !== recalledId)
        : data.memories;
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? data.memories[0];
    if (pick) {
      setRecalledId(pick.id);
    }
  };

  const handleSaveMemory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanStory = story.trim();
    if (!cleanTitle || !cleanStory) return;

    addMemory({
      title: cleanTitle,
      date: date || today,
      emotionTag,
      highlightMetric: highlightMetric.trim() || undefined,
      story: cleanStory,
      toneIndex,
    });

    pushToast({
      title: 'Đã lưu giữ khoảnh khắc đáng nhớ',
      description: `"${cleanTitle}" (${emotionTag})`,
      tone: 'ok',
    });

    setTitle('');
    setDate(today);
    setEmotionTag('Biết ơn');
    setHighlightMetric('');
    setStory('');
    setToneIndex((prev) => (prev + 1) % 8);
    onCloseMemoryModal();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Editorial Header & Emotion Filter Bar */}
      <section className="os-card" aria-label="Bộ lọc Nhật ký Hạnh phúc">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <h2 className="os-card-title">
              <Sparkles size={18} style={{ color: 'var(--primary)' }} />
              <span>Nhật Ký Hạnh Phúc & Khoảnh Khắc Đáng Sống (Memory Lane)</span>
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Tài sản quý giá nhất của một đời người là những ký ức rực rỡ, bình yên và đong đầy ý nghĩa bên những người thương yêu.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {data.memories.length > 0 && (
              <button type="button" className="btn btn-soft btn-sm" onClick={handleRandomRecall}>
                <Shuffle size={14} />
                Ôn lại 1 kỷ niệm đẹp
              </button>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenMemoryModal}>
              <Plus size={15} />+ Lưu khoảnh khắc đáng nhớ
            </button>
          </div>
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
          <div className="os-chip-row" role="group" aria-label="Lọc theo cung bậc cảm xúc">
            <button
              type="button"
              className={`os-chip ${emotionFilter === 'all' ? 'active' : ''}`}
              onClick={() => setEmotionFilter('all')}
            >
              Tất cả ({data.memories.length})
            </button>
            {EMOTION_TAGS.map((tag) => {
              const count = data.memories.filter((m) => m.emotionTag === tag).length;
              return (
                <button
                  key={tag}
                  type="button"
                  className={`os-chip ${emotionFilter === tag ? 'active' : ''}`}
                  onClick={() => setEmotionFilter(tag)}
                >
                  {tag} ({count})
                </button>
              );
            })}
          </div>

          <div style={{ position: 'relative', minWidth: 220 }}>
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
              placeholder="Tìm kỷ niệm, cột mốc..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Optional Serendipity Recall Spotlight */}
      {recalledMoment && (
        <section
          className="os-card spotlight"
          aria-label="Kỷ niệm được gợi nhắc"
          style={{ position: 'relative' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 8,
            }}
          >
            <span className="os-badge brand">
              <Heart size={12} /> Góc Hồi Tưởng Hạnh Phúc · {formatDateVi(recalledMoment.date)}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setRecalledId(null)}
            >
              Ẩn gợi nhắc
            </button>
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 600 }}>
            {recalledMoment.title}
          </h3>
          <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.68, color: 'var(--text-2)' }}>
            {recalledMoment.story}
          </p>
        </section>
      )}

      {/* Warm Editorial Memory Cards */}
      {filteredMemories.length === 0 ? (
        <EmptyState
          icon={<Heart size={28} />}
          title="Chưa có khoảnh khắc nào trong mục này"
          description="Hãy lưu lại một cột mốc tự hào, một buổi tối ấm cúng bên gia đình hoặc một khoảnh khắc bình yên đáng nhớ."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenMemoryModal}>
              <Plus size={14} />+ Lưu khoảnh khắc đáng nhớ
            </button>
          }
        />
      ) : (
        <div className="os-grid-2">
          {filteredMemories.map((mem) => {
            const emotionInfo = EMOTION_META[mem.emotionTag];
            const cardToneIdx = Math.abs(mem.toneIndex ?? emotionInfo.catIndex) % 8;

            return (
              <article
                key={mem.id}
                className="os-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  borderTop: `3px solid var(--cat-${cardToneIdx}-fg)`,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  {/* Meta Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span
                        className="os-badge"
                        style={pastelStyle(emotionInfo.catIndex)}
                      >
                        {mem.emotionTag}
                      </span>
                      <span
                        className="tabular"
                        style={{
                          fontSize: 12.5,
                          color: 'var(--muted)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Calendar size={13} />
                        {formatDateVi(mem.date)}
                      </span>
                    </div>

                    {mem.highlightMetric && (
                      <span className="os-badge brand">
                        <Award size={12} />
                        {mem.highlightMetric}
                      </span>
                    )}
                  </div>

                  {/* Editorial Title & Story */}
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 17.5,
                      lineHeight: 1.38,
                      fontWeight: 600,
                      letterSpacing: '-0.01em',
                      color: 'var(--text)',
                    }}
                  >
                    {mem.title}
                  </h3>

                  <p
                    style={{
                      margin: 0,
                      fontSize: 14,
                      lineHeight: 1.68,
                      color: 'var(--text-2)',
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {mem.story}
                  </p>
                </div>

                {/* Card Footer */}
                <div
                  style={{
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {emotionInfo.subtitle}
                  </span>
                  <button
                    type="button"
                    className="btn-icon"
                    title="Xóa kỷ niệm này"
                    aria-label={`Xóa kỷ niệm ${mem.title}`}
                    onClick={() => {
                      deleteMemory(mem.id);
                      if (recalledId === mem.id) setRecalledId(null);
                      pushToast({
                        title: 'Đã xóa kỷ niệm khỏi nhật ký',
                        description: mem.title,
                      });
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Memory Modal */}
      <Modal
        open={memoryModalOpen}
        onClose={onCloseMemoryModal}
        maxWidth={580}
        title="Lưu Khoảnh Khắc Đáng Nhớ"
        subtitle="Đóng băng lại cảm xúc, cột mốc và câu chuyện đẹp để nuôi dưỡng niềm vui dài hạn."
        footer={
          <>
            <button type="button" className="btn" onClick={onCloseMemoryModal}>
              Hủy
            </button>
            <button
              type="submit"
              form="add-memory-form"
              className="btn btn-primary"
              disabled={!title.trim() || !story.trim()}
            >
              <Heart size={15} />
              Lưu vào Nhật ký Hạnh phúc
            </button>
          </>
        }
      >
        <form
          id="add-memory-form"
          onSubmit={handleSaveMemory}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div>
            <label htmlFor="mem-title" className="os-field-label">
              Tiêu đề khoảnh khắc *
            </label>
            <input
              id="mem-title"
              type="text"
              required
              className="os-input"
              placeholder="VD: Buổi tối ấm áp kỷ niệm cùng gia đình sau khi ra mắt sản phẩm..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="os-grid-2">
            <div>
              <label htmlFor="mem-date" className="os-field-label">
                Ngày diễn ra
              </label>
              <input
                id="mem-date"
                type="date"
                className="os-input tabular"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="mem-metric" className="os-field-label">
                Dấu ấn / Con số nổi bật (tùy chọn)
              </label>
              <input
                id="mem-metric"
                type="text"
                className="os-input"
                placeholder="VD: 100% Hiện diện · Cột mốc đầu tiên"
                value={highlightMetric}
                onChange={(e) => setHighlightMetric(e.target.value)}
              />
            </div>
          </div>

          <div>
            <span className="os-field-label">Cung bậc cảm xúc chủ đạo</span>
            <div className="os-chip-row">
              {EMOTION_TAGS.map((tag) => {
                const active = emotionTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    className={`os-chip ${active ? 'active' : ''}`}
                    onClick={() => {
                      setEmotionTag(tag);
                      setToneIndex(EMOTION_META[tag].catIndex);
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="os-field-label">Sắc màu thẻ kỷ niệm</span>
            <div style={{ display: 'flex', gap: 7 }}>
              {TONE_INDICES.map((idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Sắc thái màu ${idx + 1}`}
                  onClick={() => setToneIndex(idx)}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    border:
                      toneIndex === idx
                        ? '2px solid var(--text)'
                        : '1px solid var(--border-strong)',
                    background: `var(--cat-${idx}-bg)`,
                    color: `var(--cat-${idx}-fg)`,
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {toneIndex === idx ? '✓' : ''}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="mem-story" className="os-field-label">
              Câu chuyện & Cảm nhận trọn vẹn *
            </label>
            <textarea
              id="mem-story"
              rows={4}
              required
              className="os-textarea"
              placeholder="Ghi lại điều bạn nhìn thấy, cảm nhận và bài học hạnh phúc từ khoảnh khắc này..."
              value={story}
              onChange={(e) => setStory(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
