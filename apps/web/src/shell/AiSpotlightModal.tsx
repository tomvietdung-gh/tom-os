import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  CheckCheck,
  Maximize2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useTomStore } from '@tom-os/db';
import { RichMarkdown, TomBrandMark, useTomUI } from '@tom-os/ui';
import { generateCopilotResponse } from '../engines/aiCopilotEngine';

export const AiConversationFeed: React.FC<{
  compact?: boolean;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}> = ({ compact = false, initialPrompt, onConsumeInitialPrompt }) => {
  const {
    data,
    signals,
    wealthMetrics,
    appendAiMessage,
    applyAiProposal,
    dismissAiProposal,
    resetAiConversation,
  } = useTomStore();
  const { pushToast } = useTomUI();
  const location = useLocation();
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeNote = useMemo(() => {
    if (!location.pathname.startsWith('/brain')) return undefined;
    const noteId = new URLSearchParams(location.search).get('note');
    if (!noteId) return undefined;
    return data.notes.find((n) => n.id === noteId);
  }, [data.notes, location.pathname, location.search]);

  const contextualPrompts = useMemo<string[]>(() => {
    const p = location.pathname;
    if (activeNote) {
      return [
        `Tóm tắt 3 ý cốt lõi từ ghi chú "${activeNote.title}"`,
        `Thêm việc áp dụng ý tưởng từ "${activeNote.title}" hôm nay`,
      ];
    }
    if (p.startsWith('/wealth/investments')) {
      return [
        'Phân tích bức tranh tài sản & danh mục đầu tư hiện tại',
        'Đầu tư 10 triệu mua ETF định kỳ hôm nay',
      ];
    }
    if (p.startsWith('/wealth')) {
      return [
        'Phân tích bức tranh tài sản & dòng tiền tháng này',
        'Chi 150k ăn trưa cùng đối tác',
      ];
    }
    if (p.startsWith('/compass')) {
      return [
        'Mục tiêu OKR Quý này tiến độ thế nào?',
        'Xếp lịch 09:00-10:30 Deep Work cho việc quan trọng nhất',
      ];
    }
    if (p.startsWith('/life')) {
      return [
        'Ai trong mạng lưới quan hệ tôi nên kết nối tuần này?',
        'Hôm nay tôi nên ưu tiên 3 việc gì nhất?',
      ];
    }
    return [];
  }, [activeNote, location.pathname]);

  const submitPrompt = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || thinking) return;
    const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    appendAiMessage({
      id: `user-${Date.now()}`,
      role: 'user',
      timestamp: nowStr,
      text: clean,
    });
    setDraft('');
    setThinking(true);
    try {
      const reply = await generateCopilotResponse({
        prompt: clean,
        data,
        signals,
        wealthMetrics,
        activeRoute: location.pathname,
        activeNoteTitle: activeNote?.title,
        activeNoteSummary: activeNote?.summary,
      });
      appendAiMessage(reply);
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      const p = initialPrompt;
      onConsumeInitialPrompt?.();
      void submitPrompt(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [data.aiMessages.length, thinking]);

  const lastAssistant = [...data.aiMessages].reverse().find((m) => m.role === 'assistant');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: compact ? '16px 18px' : '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {data.aiMessages.map((msg) => {
          const isUser = msg.role === 'user';
          const pendingProps = msg.proposals?.filter((p) => p.status === 'pending') ?? [];

          return (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: isUser ? 'flex-end' : 'flex-start',
                gap: 8,
              }}
            >
              <div
                style={{
                  maxWidth: isUser ? '82%' : '94%',
                  padding: isUser ? '10px 14px' : '14px 16px',
                  borderRadius: isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                  background: isUser ? 'var(--primary-cta)' : 'var(--surface-2)',
                  color: isUser ? 'var(--on-primary)' : 'var(--text)',
                  border: isUser ? 'none' : '1px solid var(--border)',
                }}
              >
                {!isUser && msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                  <div
                    style={{
                      marginBottom: 10,
                      paddingBottom: 8,
                      borderBottom: '1px solid var(--border)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    {msg.thinkingSteps.map((st, idx) => (
                      <span key={idx} className="os-badge info" style={{ fontSize: 11 }}>
                        <Sparkles size={10} /> {st.source}: {st.label}
                      </span>
                    ))}
                  </div>
                )}

                {isUser ? (
                  <div style={{ fontSize: 14 }}>{msg.text}</div>
                ) : (
                  <RichMarkdown content={msg.text} />
                )}

                {!isUser && msg.proposals && msg.proposals.length > 0 && (
                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {pendingProps.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ alignSelf: 'flex-start' }}
                        onClick={() => {
                          pendingProps.forEach((p) => applyAiProposal(msg.id, p.id));
                          pushToast({
                            title: `Đã thực thi trọn bộ ${pendingProps.length} hành động!`,
                            description: 'Dữ liệu đã được đồng bộ vào các phân hệ tương ứng.',
                          });
                        }}
                      >
                        <CheckCheck size={14} /> Thực thi tất cả ({pendingProps.length} hành động)
                      </button>
                    )}

                    {msg.proposals.map((prop) => (
                      <div
                        key={prop.id}
                        style={{
                          padding: '11px 13px',
                          borderRadius: 10,
                          background: 'var(--surface)',
                          border: '1px solid var(--primary-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="os-badge brand">{prop.targetApp}</span>
                            <span style={{ fontSize: 13, fontWeight: 600 }}>{prop.label}</span>
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginTop: 4 }}>
                            {prop.summary}
                          </div>
                        </div>

                        {prop.status === 'pending' ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => dismissAiProposal(msg.id, prop.id)}
                            >
                              Bỏ qua
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                const fb = applyAiProposal(msg.id, prop.id);
                                pushToast({ title: 'Đã thực thi thành công', description: fb });
                              }}
                            >
                              <Check size={13} /> Xác nhận
                            </button>
                          </div>
                        ) : (
                          <span className={`os-badge ${prop.status === 'applied' ? 'ok' : ''}`}>
                            {prop.status === 'applied' ? '✓ Đã ghi vào OS' : 'Đã bỏ qua'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {thinking && (
          <div className="os-badge brand" style={{ alignSelf: 'flex-start', padding: '6px 12px' }}>
            <Sparkles size={13} /> Quân sư AI đang đọc dữ liệu hệ thống…
          </div>
        )}
      </div>

      {/* Route-Aware + Follow-Up Quick Chips */}
      {(contextualPrompts.length > 0 || (lastAssistant?.followUps && lastAssistant.followUps.length > 0)) && (
        <div
          style={{
            padding: '8px 18px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            gap: 6,
            overflowX: 'auto',
          }}
        >
          {Array.from(new Set([...contextualPrompts, ...(lastAssistant?.followUps ?? [])])).map((f) => (
            <button
              key={f}
              type="button"
              className="os-chip"
              style={{ height: 28, fontSize: 12, flexShrink: 0 }}
              onClick={() => void submitPrompt(f)}
            >
              <Sparkles size={11} /> {f}
            </button>
          ))}
        </div>
      )}

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitPrompt(draft);
        }}
        style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--border)',
          background: 'var(--surface)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <input
          ref={inputRef}
          className="os-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Nhập tự nhiên: 'Chi 85k cà phê với đối tác và nhắc mai gửi proposal' hoặc hỏi chiến lược..."
        />
        <button type="submit" className="btn btn-primary" disabled={!draft.trim() || thinking}>
          <Send size={14} /> Gửi
        </button>
        {data.aiMessages.length > 1 && (
          <button
            type="button"
            className="btn btn-ghost"
            title="Làm mới hội thoại"
            onClick={resetAiConversation}
          >
            <RotateCcw size={14} />
          </button>
        )}
      </form>
    </div>
  );
};

export const AiSpotlightModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}> = ({ open, onClose, initialPrompt, onConsumeInitialPrompt }) => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="os-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quân sư AI Tom's OS"
      onClick={onClose}
    >
      <div
        className="os-modal"
        style={{ maxWidth: 740, height: 'min(640px, 86vh)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="os-modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TomBrandMark size={26} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 15.5, fontWeight: 700 }}>Quân sư AI · Tom Copilot</span>
                <span className="os-badge brand">Cmd+J · MCP Connected</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                Ngữ cảnh hiện tại: <code>{location.pathname}</code> · Đọc/Ghi toàn hệ thống có bước xác nhận
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                onClose();
                navigate('/assistant');
              }}
            >
              <Maximize2 size={13.5} /> Toàn màn hình
            </button>
            <button type="button" className="btn-icon" onClick={onClose} aria-label="Đóng">
              <X size={18} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0 }}>
          <AiConversationFeed
            compact
            initialPrompt={initialPrompt}
            onConsumeInitialPrompt={onConsumeInitialPrompt}
          />
        </div>
      </div>
    </div>
  );
};
