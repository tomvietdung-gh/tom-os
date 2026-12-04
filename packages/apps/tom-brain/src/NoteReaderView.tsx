import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Copy,
  List,
  Pencil,
  Pin,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useTomShell } from '@tom-os/app-kit';
import type { KnowledgeNote } from '@tom-os/db';
import { RichMarkdown, useTomUI } from '@tom-os/ui';
import {
  SPACE_META_MAP,
  extractCodeBlocks,
  extractMarkdownHeadings,
} from './spaces';

interface NoteReaderViewProps {
  note: KnowledgeNote;
  siblingNotes: KnowledgeNote[];
  onBack: () => void;
  onSelectNote: (noteId: string) => void;
  onTogglePin: (noteId: string) => void;
  onEdit: (note: KnowledgeNote) => void;
  onDelete: (noteId: string) => void;
  onSelectTag: (tag: string) => void;
}

export const NoteReaderView: React.FC<NoteReaderViewProps> = ({
  note,
  siblingNotes,
  onBack,
  onSelectNote,
  onTogglePin,
  onEdit,
  onDelete,
  onSelectTag,
}) => {
  const { openAiSpotlight } = useTomShell();
  const { pushToast } = useTomUI();
  const articleRef = useRef<HTMLDivElement | null>(null);

  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedPromptIdx, setCopiedPromptIdx] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeHeadingIdx, setActiveHeadingIdx] = useState<number>(0);

  useEffect(() => {
    setConfirmDelete(false);
    setCopiedMd(false);
    setCopiedPromptIdx(null);
    setActiveHeadingIdx(0);
  }, [note.id]);

  const spaceMeta = SPACE_META_MAP[note.space];
  const SpaceIcon = spaceMeta.icon;
  const headings = useMemo(() => extractMarkdownHeadings(note.content), [note.content]);
  const codeBlocks = useMemo(() => extractCodeBlocks(note.content), [note.content]);

  const currentIdx = siblingNotes.findIndex((n) => n.id === note.id);
  const prevNote = currentIdx > 0 ? siblingNotes[currentIdx - 1] : null;
  const nextNote =
    currentIdx >= 0 && currentIdx < siblingNotes.length - 1 ? siblingNotes[currentIdx + 1] : null;

  const copyTextSafe = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback textarea copy below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyMarkdown = async () => {
    const fullMarkdown = `# ${note.title}\n\n> ${note.summary}\n\n${note.content}`;
    const ok = await copyTextSafe(fullMarkdown);
    if (ok) {
      setCopiedMd(true);
      pushToast({
        title: 'Đã sao chép toàn bộ Markdown',
        description: `Sẵn sàng dán nội dung "${note.title}" sang tài liệu hoặc AI.`,
        tone: 'ok',
      });
      window.setTimeout(() => setCopiedMd(false), 2200);
    }
  };

  const handleCopyCodeBlock = async (block: string, idx: number) => {
    const ok = await copyTextSafe(block);
    if (ok) {
      setCopiedPromptIdx(idx);
      pushToast({
        title: 'Đã sao chép khối Prompt / Code',
        description: 'Bạn có thể dán trực tiếp vào AI Quân sư hoặc trình soạn thảo.',
        tone: 'ok',
      });
      window.setTimeout(() => setCopiedPromptIdx(null), 2200);
    }
  };

  const handleJumpToHeading = (headingIndex: number) => {
    setActiveHeadingIdx(headingIndex);
    if (!articleRef.current) return;
    const nodes = articleRef.current.querySelectorAll('h2, h3');
    const target = nodes[headingIndex];
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAskAiAdvisor = () => {
    const prompt = `Hãy phân tích sâu ghi chú "${note.title}" trong không gian ${spaceMeta.label} của Tom Brain (Tóm tắt: ${note.summary}). Hãy giúp tôi đúc kết 3 hành động đòn bẩy cao nhất có thể áp dụng ngay trong tuần này và liên hệ trực tiếp với các mục tiêu hiện tại của tôi.`;
    openAiSpotlight(prompt);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Reader Navigation Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          paddingBottom: 12,
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Quay lại danh sách
          </button>
          <span
            className="os-badge"
            style={{
              background: `var(--cat-${spaceMeta.catIndex}-bg)`,
              color: `var(--cat-${spaceMeta.catIndex}-fg)`,
            }}
          >
            <SpaceIcon size={12} /> {spaceMeta.label}
          </span>
          {note.pinned && (
            <span className="os-badge brand">
              <Pin size={11} /> Đã ghim quan trọng
            </span>
          )}
        </div>

        <span style={{ fontSize: 12, color: 'var(--muted)' }}>
          Chế độ đọc sâu chuẩn biên tập · 74ch
        </span>
      </div>

      {/* Editorial 74ch Column + Sticky Right Metadata/Actions Rail */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: 22,
          alignItems: 'start',
        }}
        className="tom-brain-reader-layout"
      >
        <style>{`
          @media (min-width: 980px) {
            .tom-brain-reader-layout {
              grid-template-columns: minmax(0, 1fr) 316px !important;
            }
          }
        `}</style>

        {/* Left Main Editorial Sheet */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <article
            ref={articleRef}
            className="os-card"
            style={{ padding: '28px clamp(20px, 4vw, 38px)' }}
          >
            <div style={{ maxWidth: '74ch' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  fontSize: 12.5,
                  color: 'var(--muted)',
                  marginBottom: 10,
                }}
              >
                <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={13} /> {note.readMinutes} phút đọc sâu
                </span>
                <span>·</span>
                <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Calendar size={13} /> Cập nhật {note.updatedAt}
                </span>
              </div>

              <h1
                style={{
                  margin: '0 0 14px',
                  fontSize: 'clamp(22px, 2.6vw, 28px)',
                  lineHeight: 1.28,
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: 'var(--text)',
                  textWrap: 'balance',
                }}
              >
                {note.title}
              </h1>

              {note.summary && (
                <div
                  style={{
                    padding: '12px 16px',
                    marginBottom: 22,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-2)',
                    borderLeft: '3px solid var(--primary)',
                    color: 'var(--text-2)',
                    fontSize: 14.5,
                    lineHeight: 1.6,
                  }}
                >
                  {note.summary}
                </div>
              )}

              <RichMarkdown content={note.content} />

              {/* Quick Prompt / Code Block Copy Strip when note contains fenced blocks */}
              {codeBlocks.length > 0 && (
                <div
                  style={{
                    marginTop: 24,
                    paddingTop: 16,
                    borderTop: '1px dashed var(--border-strong)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Terminal size={14} style={{ color: 'var(--primary)' }} />
                    Phát hiện {codeBlocks.length} khối câu lệnh / Master Prompt sẵn sàng tái sử dụng
                  </span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {codeBlocks.map((block, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="btn btn-sm btn-soft"
                        onClick={() => void handleCopyCodeBlock(block, idx)}
                      >
                        {copiedPromptIdx === idx ? <Check size={13} /> : <Copy size={13} />}
                        <span>
                          {copiedPromptIdx === idx
                            ? 'Đã sao chép Prompt'
                            : codeBlocks.length > 1
                              ? `Sao chép Prompt #${idx + 1}`
                              : 'Sao chép nhanh Prompt'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </article>

          {/* Editorial Prev / Next Note Switcher */}
          {(prevNote || nextNote) && (
            <div className="os-grid-2">
              {prevNote ? (
                <div
                  className="os-card interactive"
                  onClick={() => onSelectNote(prevNote.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNote(prevNote.id);
                    }
                  }}
                >
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 4 }}>
                    ← Bài đúc kết trước
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
                    {prevNote.title}
                  </div>
                </div>
              ) : (
                <div />
              )}

              {nextNote ? (
                <div
                  className="os-card interactive"
                  style={{ textAlign: 'right' }}
                  onClick={() => onSelectNote(nextNote.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNote(nextNote.id);
                    }
                  }}
                >
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 4 }}>
                    Bài đúc kết tiếp theo →
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
                    {nextNote.title}
                  </div>
                </div>
              ) : (
                <div />
              )}
            </div>
          )}
        </div>

        {/* Sticky Right Metadata, Table of Contents & Actions Rail */}
        <aside
          style={{
            position: 'sticky',
            top: 'calc(var(--nav-height) + 20px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {/* AI Advisor + Core Note Actions Card */}
          <div className="os-card spotlight" style={{ padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-text)', marginBottom: 6 }}>
              KẾT NỐI QUÂN SƯ CHIẾN LƯỢC
            </div>
            <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--text-2)', lineHeight: 1.5 }}>
              Chuyển hóa bài đúc kết này thành đầu việc đòn bẩy cao hoặc góc nhìn phản biện thực tế.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={handleAskAiAdvisor}
            >
              <Sparkles size={15} />
              <span>Phân tích sâu cùng AI Quân sư</span>
            </button>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                marginTop: 12,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
              }}
            >
              <button
                type="button"
                className={`btn btn-sm ${note.pinned ? 'btn-soft' : ''}`}
                onClick={() => {
                  const nextPinned = !note.pinned;
                  onTogglePin(note.id);
                  pushToast({
                    title: nextPinned ? 'Đã ghim vào tiêu điểm' : 'Đã bỏ ghim ghi chú',
                    description: note.title,
                  });
                }}
              >
                <Pin size={13} />
                <span>{note.pinned ? 'Bỏ ghim' : 'Ghim bài'}</span>
              </button>

              <button type="button" className="btn btn-sm" onClick={() => onEdit(note)}>
                <Pencil size={13} />
                <span>Chỉnh sửa</span>
              </button>

              <button
                type="button"
                className="btn btn-sm"
                style={{ gridColumn: '1 / -1' }}
                onClick={() => void handleCopyMarkdown()}
              >
                {copiedMd ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedMd ? 'Đã sao chép Markdown!' : 'Sao chép Markdown'}</span>
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ gridColumn: '1 / -1', color: 'var(--danger-fg)' }}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={13} />
                  <span>Xóa đúc kết này</span>
                </button>
              ) : (
                <div
                  style={{
                    gridColumn: '1 / -1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    padding: '6px 8px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--danger-bg)',
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--danger-fg)' }}>
                    Xác nhận xóa?
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{
                        background: 'var(--danger-fg)',
                        borderColor: 'var(--danger-fg)',
                        color: '#FFFFFF',
                      }}
                      onClick={() => onDelete(note.id)}
                    >
                      Xóa vĩnh viễn
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Metadata & Tags Card */}
          <div className="os-card" style={{ padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', marginBottom: 10 }}>
              THÔNG TIN BIÊN TẬP
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--muted)' }}>Không gian</span>
                <span style={{ fontWeight: 600, color: 'var(--text)' }}>{spaceMeta.shortLabel}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--muted)' }}>Thời lượng đọc</span>
                <span className="tabular" style={{ fontWeight: 600, color: 'var(--text)' }}>
                  {note.readMinutes} phút
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--muted)' }}>Cập nhật</span>
                <span className="tabular" style={{ fontWeight: 600, color: 'var(--text)' }}>
                  {note.updatedAt}
                </span>
              </div>
            </div>

            {note.tags.length > 0 && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
                  Từ khóa liên kết ({note.tags.length})
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {note.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="os-badge brand"
                      style={{ border: '0', cursor: 'pointer' }}
                      title={`Lọc theo thẻ #${tag}`}
                      onClick={() => onSelectTag(tag)}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Floating Table of Contents Card */}
          {headings.length > 0 && (
            <div className="os-card" style={{ padding: 16 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--muted)',
                  marginBottom: 10,
                }}
              >
                <List size={13} />
                <span>MỤC LỤC NỔI ({headings.length})</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {headings.map((h) => {
                  const isActive = activeHeadingIdx === h.index;
                  return (
                    <button
                      key={h.index}
                      type="button"
                      onClick={() => handleJumpToHeading(h.index)}
                      style={{
                        textAlign: 'left',
                        background: isActive ? 'var(--primary-light)' : 'transparent',
                        color: isActive ? 'var(--primary-text)' : 'var(--text-2)',
                        border: '0',
                        borderLeft: `2px solid ${isActive ? 'var(--primary)' : 'var(--border)'}`,
                        padding: `5px 8px 5px ${h.level === 3 ? 18 : 10}px`,
                        borderRadius: '0 6px 6px 0',
                        fontSize: 12.5,
                        fontWeight: isActive ? 600 : 500,
                        lineHeight: 1.4,
                        transition: 'background 0.15s ease, color 0.15s ease',
                      }}
                    >
                      {h.text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
