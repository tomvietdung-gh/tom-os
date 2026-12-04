import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Eye, FileText, Pin, Sparkles } from 'lucide-react';
import type { KnowledgeNote, KnowledgeSpace } from '@tom-os/db';
import { Modal, RichMarkdown } from '@tom-os/ui';
import {
  KNOWLEDGE_SPACES,
  SPACE_META_MAP,
  estimateReadMinutes,
} from './spaces';

export interface NoteDraftPayload {
  title: string;
  space: KnowledgeSpace;
  summary: string;
  content: string;
  tags: string[];
  pinned: boolean;
  readMinutes: number;
}

interface NoteEditorModalProps {
  open: boolean;
  initialNote: KnowledgeNote | null;
  defaultSpace?: KnowledgeSpace;
  onClose: () => void;
  onSubmit: (payload: NoteDraftPayload) => void;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  open,
  initialNote,
  defaultSpace = 'playbooks',
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [space, setSpace] = useState<KnowledgeSpace>(defaultSpace);
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [pinned, setPinned] = useState(false);
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');

  useEffect(() => {
    if (!open) return;
    setEditorMode('write');
    if (initialNote) {
      setTitle(initialNote.title);
      setSpace(initialNote.space);
      setSummary(initialNote.summary);
      setContent(initialNote.content);
      setTagsRaw(initialNote.tags.join(', '));
      setPinned(initialNote.pinned);
    } else {
      const targetSpace = defaultSpace;
      setTitle('');
      setSpace(targetSpace);
      setSummary('');
      setContent(SPACE_META_MAP[targetSpace].starterTemplate);
      setTagsRaw('');
      setPinned(false);
    }
  }, [open, initialNote, defaultSpace]);

  const parsedTags = useMemo(
    () =>
      tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    [tagsRaw]
  );

  const computedReadMinutes = useMemo(() => estimateReadMinutes(content), [content]);

  const handleSpaceChange = (nextSpace: KnowledgeSpace) => {
    const prevStarter = SPACE_META_MAP[space].starterTemplate;
    setSpace(nextSpace);
    if (!initialNote && (!content.trim() || content.trim() === prevStarter.trim())) {
      setContent(SPACE_META_MAP[nextSpace].starterTemplate);
    }
  };

  const appendMarkdownSnippet = (snippet: string) => {
    setEditorMode('write');
    setContent((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${snippet}` : snippet));
  };

  const canSave = title.trim().length > 0 && content.trim().length > 0;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    const cleanSummary =
      summary.trim() ||
      content
        .split('\n')
        .map((line) => line.replace(/^[#>*\-\d.`\s]+/, '').trim())
        .find((line) => line.length > 12)
        ?.slice(0, 180) ||
      'Đúc kết tri thức và quy trình hành động cá nhân trong Tom Brain.';

    onSubmit({
      title: title.trim(),
      space,
      summary: cleanSummary,
      content: content.trim(),
      tags: parsedTags.length > 0 ? parsedTags : [SPACE_META_MAP[space].shortLabel],
      pinned,
      readMinutes: computedReadMinutes,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialNote ? 'Chỉnh sửa đúc kết tri thức' : 'Viết đúc kết mới vào Tom Brain'}
      subtitle="Hỗ trợ Markdown chuẩn biên tập (## Mục lục, **In đậm**, danh sách, trích dẫn & khối Prompt)"
      maxWidth={780}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Hủy bỏ
          </button>
          <button
            type="submit"
            form="tom-brain-note-form"
            className="btn btn-primary"
            disabled={!canSave}
          >
            {initialNote ? 'Lưu cập nhật' : 'Lưu vào Tom Brain'}
          </button>
        </>
      }
    >
      <form id="tom-brain-note-form" onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="os-grid-2">
          <div>
            <label className="os-field-label" htmlFor="brain-note-space">
              Không gian Tri thức
            </label>
            <select
              id="brain-note-space"
              className="os-select"
              value={space}
              onChange={(e) => handleSpaceChange(e.target.value as KnowledgeSpace)}
            >
              {KNOWLEDGE_SPACES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <label className="os-field-label">Mức độ ưu tiên & Thời lượng</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 38 }}>
              <button
                type="button"
                className={`os-chip ${pinned ? 'active' : ''}`}
                aria-pressed={pinned}
                onClick={() => setPinned((prev) => !prev)}
                style={{ height: 36 }}
              >
                <Pin size={13} />
                <span>{pinned ? 'Đã ghim quan trọng' : 'Ghim vào tiêu điểm'}</span>
              </button>
              <span className="os-badge tabular" style={{ height: 30, padding: '0 10px' }}>
                <Clock size={12} /> ~{computedReadMinutes} phút đọc
              </span>
            </div>
          </div>
        </div>

        <div>
          <label className="os-field-label" htmlFor="brain-note-title">
            Tiêu đề bài đúc kết / Playbook / Prompt
          </label>
          <input
            id="brain-note-title"
            type="text"
            className="os-input"
            placeholder="VD: Playbook kiểm chứng sản phẩm Micro-SaaS trong 48 giờ..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="os-field-label" htmlFor="brain-note-summary">
            Tóm tắt cốt lõi (1–2 câu dẫn nhập biên tập)
          </label>
          <input
            id="brain-note-summary"
            type="text"
            className="os-input"
            placeholder="Tóm lược bài học đắt giá nhất để quét nhanh khi tra cứu..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>

        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${editorMode === 'write' ? 'btn-soft' : 'btn-ghost'}`}
                onClick={() => setEditorMode('write')}
              >
                <FileText size={13} /> Soạn thảo Markdown
              </button>
              <button
                type="button"
                className={`btn btn-sm ${editorMode === 'preview' ? 'btn-soft' : 'btn-ghost'}`}
                onClick={() => setEditorMode('preview')}
              >
                <Eye size={13} /> Xem trước 74ch
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => appendMarkdownSnippet('## Mục mới quan trọng\n- Ý chính thực thi 1\n- Ý chính thực thi 2')}
              >
                + Mục H2
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => appendMarkdownSnippet('> Nguyên tắc kim chỉ nam không thỏa hiệp.')}
              >
                + Trích dẫn
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() =>
                  appendMarkdownSnippet('```text\n[Nhập Master Prompt hoặc câu lệnh tại đây]\n```')
                }
              >
                + Khối Prompt
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  setEditorMode('write');
                  setContent(SPACE_META_MAP[space].starterTemplate);
                }}
                title="Áp dụng khung mẫu chuẩn của không gian này"
              >
                <Sparkles size={12} /> Khung mẫu
              </button>
            </div>
          </div>

          {editorMode === 'write' ? (
            <textarea
              className="os-textarea"
              rows={12}
              style={{
                fontFamily: 'var(--font-code)',
                fontSize: 13,
                lineHeight: 1.65,
                resize: 'vertical',
              }}
              placeholder="Viết nội dung đúc kết bằng Markdown..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
          ) : (
            <div
              style={{
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-card)',
                background: 'var(--page)',
                padding: '20px 24px',
                minHeight: 240,
              }}
            >
              {content.trim() ? (
                <RichMarkdown content={content} />
              ) : (
                <p style={{ margin: 0, color: 'var(--muted)' }}>Chưa có nội dung để xem trước.</p>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="os-field-label" htmlFor="brain-note-tags">
            Thẻ phân loại (ngăn cách bằng dấu phẩy)
          </label>
          <input
            id="brain-note-tags"
            type="text"
            className="os-input"
            placeholder="VD: Vibe Coding, Đòn bẩy cao, Tự do tài chính, Prompt Vault"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
          />
          {parsedTags.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {parsedTags.map((tag) => (
                <span key={tag} className="os-badge brand">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};
