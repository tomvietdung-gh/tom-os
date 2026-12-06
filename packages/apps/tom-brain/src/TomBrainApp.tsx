import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Clock,
  Compass,
  Pin,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useTomShell } from '@tom-os/app-kit';
import {
  useTomStore,
  type KnowledgeNote,
  type KnowledgeSpace,
} from '@tom-os/db';
import { EmptyState, KpiStrip, PageHeader, useTomUI } from '@tom-os/ui';
import { NoteEditorModal, type NoteDraftPayload } from './NoteEditorModal';
import { NoteReaderView } from './NoteReaderView';
import {
  KNOWLEDGE_SPACES,
  SPACE_META_MAP,
  isKnowledgeSpace,
} from './spaces';

type BrainFilterMode = 'all' | 'pinned' | KnowledgeSpace;

export const TomBrainApp: React.FC = () => {
  const { data, addNote, updateNote, togglePinNote, deleteNote, restoreNote } = useTomStore();
  const { openAiSpotlight } = useTomShell();
  const { pushToast } = useTomUI();
  const location = useLocation();
  const navigate = useNavigate();

  const isBrainRoute = location.pathname.startsWith('/brain');

  const routeDerivedFilter = useMemo<BrainFilterMode>(() => {
    const spaceMatch = location.pathname.match(/^\/brain\/space\/([^/]+)/);
    if (spaceMatch && isKnowledgeSpace(spaceMatch[1])) {
      return spaceMatch[1];
    }
    const params = new URLSearchParams(location.search);
    if (params.get('pinned') === '1') {
      return 'pinned';
    }
    return 'all';
  }, [location.pathname, location.search]);

  const [localFilter, setLocalFilter] = useState<BrainFilterMode>('all');
  const activeFilter: BrainFilterMode = isBrainRoute ? routeDerivedFilter : localFilter;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => {
    const params = new URLSearchParams(location.search);
    return params.get('note');
  });

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<KnowledgeNote | null>(null);

  // Sync reader view & Cmd+K `?new=1` trigger with sidebar navigation
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const noteParam = params.get('note');
    setSelectedNoteId(noteParam);

    if (params.get('new') === '1') {
      setEditingNote(null);
      setEditorOpen(true);
      if (isBrainRoute) {
        navigate('/brain', { replace: true });
      }
    }
  }, [location.pathname, location.search, isBrainRoute, navigate]);

  const handleSelectFilter = (next: BrainFilterMode) => {
    setSelectedNoteId(null);
    if (!isBrainRoute) {
      setLocalFilter(next);
      return;
    }
    if (next === 'all') {
      navigate('/brain');
    } else if (next === 'pinned') {
      navigate('/brain?pinned=1');
    } else {
      navigate(`/brain/space/${next}`);
    }
  };

  const notes = data.notes;
  const pinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes]);
  const playbooksAndPromptsCount = useMemo(
    () => notes.filter((n) => n.space === 'playbooks' || n.space === 'prompts').length,
    [notes]
  );
  const totalReadMinutes = useMemo(
    () => notes.reduce((sum, n) => sum + (n.readMinutes || 1), 0),
    [notes]
  );

  const spaceCounts = useMemo(() => {
    const map: Record<KnowledgeSpace, number> = {
      playbooks: 0,
      'product-ai': 0,
      'wealth-biz': 0,
      books: 0,
      prompts: 0,
    };
    for (const n of notes) {
      map[n.space] = (map[n.space] ?? 0) + 1;
    }
    return map;
  }, [notes]);

  const popularTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      for (const tag of n.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (activeFilter === 'pinned' && !n.pinned) return false;
      if (activeFilter !== 'all' && activeFilter !== 'pinned' && n.space !== activeFilter) {
        return false;
      }
      if (selectedTag && !n.tags.includes(selectedTag)) {
        return false;
      }
      if (!q) return true;
      const inTitle = n.title.toLowerCase().includes(q);
      const inSummary = n.summary.toLowerCase().includes(q);
      const inContent = n.content.toLowerCase().includes(q);
      const inTags = n.tags.some((t) => t.toLowerCase().includes(q));
      return inTitle || inSummary || inContent || inTags;
    });
  }, [notes, activeFilter, selectedTag, searchQuery]);

  const spotlightPinnedNotes = useMemo(
    () => notes.filter((n) => n.pinned),
    [notes]
  );

  const showPinnedSpotlight =
    activeFilter === 'all' &&
    !searchQuery.trim() &&
    !selectedTag &&
    spotlightPinnedNotes.length > 0;

  const activeNote = useMemo(
    () => (selectedNoteId ? notes.find((n) => n.id === selectedNoteId) ?? null : null),
    [notes, selectedNoteId]
  );

  const currentSpaceMeta =
    activeFilter !== 'all' && activeFilter !== 'pinned' ? SPACE_META_MAP[activeFilter] : null;

  const headerTitle =
    activeFilter === 'pinned'
      ? 'Đã ghim quan trọng'
      : currentSpaceMeta
        ? currentSpaceMeta.label
        : 'Tom Brain · Bộ não thứ hai';

  const headerSubtitle =
    activeFilter === 'pinned'
      ? 'Những nguyên lý cốt lõi, Playbooks thực chiến và kim chỉ nam hành động được ưu tiên cao nhất.'
      : currentSpaceMeta
        ? currentSpaceMeta.description
        : 'Không gian tri thức chuẩn biên tập (74ch + Mục lục nổi) lưu trữ Playbooks cá nhân, Đúc kết Sách và Kho Prompt AI.';

  const headerCrumb =
    activeFilter === 'pinned'
      ? 'Đã ghim quan trọng'
      : currentSpaceMeta
        ? currentSpaceMeta.label
        : 'Khám phá tất cả';

  const handleOpenCreateModal = () => {
    setEditingNote(null);
    setEditorOpen(true);
  };

  const handleOpenEditModal = (note: KnowledgeNote) => {
    setEditingNote(note);
    setEditorOpen(true);
  };

  const handleSaveDraft = (payload: NoteDraftPayload) => {
    if (editingNote) {
      updateNote(editingNote.id, payload);
      pushToast({
        title: 'Đã cập nhật đúc kết tri thức',
        description: payload.title,
        tone: 'ok',
      });
    } else {
      addNote(payload);
      pushToast({
        title: 'Đã lưu đúc kết mới vào Tom Brain',
        description: `Đã thêm vào không gian ${SPACE_META_MAP[payload.space].label}.`,
        tone: 'ok',
      });
    }
    setEditorOpen(false);
    setEditingNote(null);
  };

  const handleDeleteNote = (id: string) => {
    const target = notes.find((n) => n.id === id);
    deleteNote(id);
    setSelectedNoteId(null);
    pushToast({
      title: 'Đã xóa ghi chú khỏi Tom Brain',
      description: target?.title ?? 'Ghi chú đã được gỡ bỏ.',
      tone: 'warn',
      actionLabel: target ? 'Hoàn tác' : undefined,
      onAction: target ? () => restoreNote(target) : undefined,
    });
  };

  const renderNoteCard = (note: KnowledgeNote, isSpotlight = false) => {
    const meta = SPACE_META_MAP[note.space];
    const SpaceIcon = meta.icon;

    return (
      <article
        key={note.id}
        className={`os-card interactive ${isSpotlight ? 'spotlight' : ''}`}
        onClick={() => setSelectedNoteId(note.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedNoteId(note.id);
          }
        }}
        style={{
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
              gap: 8,
              marginBottom: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                className="os-badge"
                style={{
                  background: `var(--cat-${meta.catIndex}-bg)`,
                  color: `var(--cat-${meta.catIndex}-fg)`,
                }}
              >
                <SpaceIcon size={11} /> {meta.shortLabel}
              </span>
              {note.pinned && (
                <span className="os-badge brand">
                  <Pin size={10} /> Ghim
                </span>
              )}
            </div>

            <button
              type="button"
              className="btn-icon"
              style={{
                width: 28,
                height: 28,
                color: note.pinned ? 'var(--primary)' : 'var(--muted)',
              }}
              title={note.pinned ? 'Bỏ ghim' : 'Ghim quan trọng'}
              aria-label={note.pinned ? 'Bỏ ghim ghi chú' : 'Ghim ghi chú'}
              onClick={(e) => {
                e.stopPropagation();
                togglePinNote(note.id);
              }}
            >
              <Pin size={14} />
            </button>
          </div>

          <h3
            style={{
              margin: '0 0 6px',
              fontSize: 16,
              lineHeight: 1.38,
              fontWeight: 600,
              color: 'var(--text)',
            }}
          >
            {note.title}
          </h3>

          <p
            style={{
              margin: 0,
              fontSize: 13.5,
              lineHeight: 1.55,
              color: 'var(--muted)',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {note.summary}
          </p>
        </div>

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
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
            {note.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="os-badge" style={{ fontSize: 11 }}>
                #{tag}
              </span>
            ))}
          </div>

          <div
            className="tabular"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: 'var(--muted)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={12} /> {note.readMinutes}p đọc
            </span>
            <span>·</span>
            <span>{note.updatedAt}</span>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="os-container">
      {activeNote ? (
        <NoteReaderView
          note={activeNote}
          siblingNotes={filteredNotes.length > 0 ? filteredNotes : notes}
          onBack={() => setSelectedNoteId(null)}
          onSelectNote={(id) => setSelectedNoteId(id)}
          onTogglePin={togglePinNote}
          onEdit={handleOpenEditModal}
          onDelete={handleDeleteNote}
          onSelectTag={(tag) => {
            setSelectedTag(tag);
            setSelectedNoteId(null);
          }}
        />
      ) : (
        <>
          <PageHeader
            breadcrumbs={['Tom’s OS', 'Tom Brain', headerCrumb]}
            title={headerTitle}
            subtitle={headerSubtitle}
            actions={
              <>
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() =>
                    openAiSpotlight(
                      'Hãy tổng hợp những nguyên lý quan trọng nhất trong Tom Brain của tôi và gợi ý cách áp dụng vào các mục tiêu đòn bẩy cao trong tuần này.'
                    )
                  }
                >
                  <Sparkles size={15} />
                  <span>Hỏi AI Quân sư</span>
                </button>
                <button type="button" className="btn btn-primary" onClick={handleOpenCreateModal}>
                  <Plus size={16} />
                  <span>+ Viết đúc kết mới</span>
                </button>
              </>
            }
          />

          <KpiStrip
            items={[
              {
                label: 'Kho tri thức tích lũy',
                value: `${notes.length} đúc kết`,
                sub: 'Trải đều 5 không gian chiến lược',
                badge: <span className="os-badge brand">74ch</span>,
              },
              {
                label: 'Đã ghim quan trọng',
                value: `${pinnedCount} kim chỉ nam`,
                sub: 'Ưu tiên đọc lại trước quyết định lớn',
                badge: <span className="os-badge ok">Cốt lõi</span>,
              },
              {
                label: 'Playbooks & Master Prompts',
                value: `${playbooksAndPromptsCount} quy trình`,
                sub: 'Tài sản trí tuệ tái sử dụng ngay',
                badge: <span className="os-badge info">Đòn bẩy</span>,
              },
              {
                label: 'Tổng thời lượng tinh hoa',
                value: `${totalReadMinutes} phút`,
                sub: notes[0] ? `Mới nhất: ${notes[0].updatedAt}` : 'Sẵn sàng ghi chép',
              },
            ]}
          />

          {/* Search Bar + Space Filter Chips + Tag Filter */}
          <section className="os-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="search"
                className="os-input"
                style={{ paddingLeft: 36, paddingRight: searchQuery ? 36 : 12 }}
                placeholder="Tìm nhanh theo tiêu đề, nội dung Markdown, quy trình hoặc thẻ #tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Tìm kiếm trong Tom Brain"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn-icon"
                  style={{
                    position: 'absolute',
                    right: 4,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 28,
                    height: 28,
                  }}
                  aria-label="Xóa từ khóa"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="os-chip-row" role="group" aria-label="Lọc theo Không gian Tri thức">
              <button
                type="button"
                className={`os-chip ${activeFilter === 'all' ? 'active' : ''}`}
                aria-pressed={activeFilter === 'all'}
                onClick={() => handleSelectFilter('all')}
              >
                <Compass size={13} />
                <span>Khám phá tất cả</span>
                <span className="tabular" style={{ opacity: 0.75 }}>
                  ({notes.length})
                </span>
              </button>

              <button
                type="button"
                className={`os-chip ${activeFilter === 'pinned' ? 'active' : ''}`}
                aria-pressed={activeFilter === 'pinned'}
                onClick={() => handleSelectFilter('pinned')}
              >
                <Pin size={13} />
                <span>Đã ghim quan trọng</span>
                <span className="tabular" style={{ opacity: 0.75 }}>
                  ({pinnedCount})
                </span>
              </button>

              {KNOWLEDGE_SPACES.map((s) => {
                const Icon = s.icon;
                const isSelected = activeFilter === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`os-chip ${isSelected ? 'active' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectFilter(s.id)}
                  >
                    <Icon size={13} />
                    <span>{s.label}</span>
                    <span className="tabular" style={{ opacity: 0.75 }}>
                      ({spaceCounts[s.id]})
                    </span>
                  </button>
                );
              })}
            </div>

            {popularTags.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                  paddingTop: 4,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: 'var(--muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    marginRight: 4,
                  }}
                >
                  <Tag size={12} /> Chủ đề nổi bật:
                </span>
                {popularTags.map((tag) => {
                  const active = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(active ? null : tag)}
                      className={`os-badge ${active ? 'brand' : ''}`}
                      style={{
                        border: active ? '1px solid var(--primary-border)' : '1px solid transparent',
                        cursor: 'pointer',
                      }}
                    >
                      #{tag}
                    </button>
                  );
                })}
                {selectedTag && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    style={{ height: 24, padding: '0 8px', fontSize: 11.5 }}
                    onClick={() => setSelectedTag(null)}
                  >
                    Bỏ lọc thẻ
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Pinned Spotlight Section */}
          {showPinnedSpotlight && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <h2 className="os-card-title" style={{ fontSize: 16 }}>
                  <Pin size={15} style={{ color: 'var(--primary)' }} />
                  <span>Tiêu điểm đã ghim ({spotlightPinnedNotes.length})</span>
                </h2>
                <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  Bấm vào bất kỳ thẻ nào để mở trình đọc sâu 74ch
                </span>
              </div>
              <div className="os-grid-2">
                {spotlightPinnedNotes.map((note) => renderNoteCard(note, true))}
              </div>
            </section>
          )}

          {/* Main Filtered Notes Grid */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <h2 className="os-card-title" style={{ fontSize: 16 }}>
                <BookOpen size={15} style={{ color: 'var(--primary)' }} />
                <span>
                  {activeFilter === 'all' && !searchQuery && !selectedTag
                    ? 'Tất cả bài đúc kết & kho lưu trữ'
                    : `Kết quả hiển thị (${filteredNotes.length})`}
                </span>
              </h2>
              {(searchQuery || selectedTag || activeFilter !== 'all') && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedTag(null);
                    handleSelectFilter('all');
                  }}
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>

            {filteredNotes.length > 0 ? (
              <div className="os-grid-2">
                {filteredNotes.map((note) => renderNoteCard(note, false))}
              </div>
            ) : (
              <EmptyState
                icon={<BookOpen size={28} />}
                title="Chưa tìm thấy bài đúc kết phù hợp"
                description="Hãy thử đổi từ khóa tìm kiếm, chọn không gian tri thức khác hoặc ghi lại ngay bài học mới của bạn."
                action={
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                    {(searchQuery || selectedTag) && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedTag(null);
                        }}
                      >
                        Xóa từ khóa lọc
                      </button>
                    )}
                    <button type="button" className="btn btn-primary" onClick={handleOpenCreateModal}>
                      <Plus size={15} /> + Viết đúc kết mới
                    </button>
                  </div>
                }
              />
            )}
          </section>
        </>
      )}

      <NoteEditorModal
        open={editorOpen}
        initialNote={editingNote}
        defaultSpace={currentSpaceMeta ? currentSpaceMeta.id : 'playbooks'}
        onClose={() => {
          setEditorOpen(false);
          setEditingNote(null);
        }}
        onSubmit={handleSaveDraft}
      />
    </div>
  );
};
