import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Play,
  RotateCcw,
  Save,
  Spade,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { KpiStrip, PageHeader, useTomUI, type TabDefinition } from '@tom-os/ui';
import {
  Academy,
  POKER_BASE_PATH,
  Poker,
  Spots,
  getCompletedLessonCount,
  getDueReviewLessons,
  loadPokerState,
  savePokerState,
  type JournalItem,
  type LessonProgress,
  type PokerGameInstance,
  type PokerLesson,
  type PokerSeat,
  type PokerUserState,
} from './pokerData';
import './poker.css';

export { POKER_BASE_PATH };

const MARKS: Record<string, string> = { c: '♣', d: '♦', h: '♥', s: '♠' };
const SUIT_CODES: Record<string, string> = { '♣': 'c', '♦': 'd', '♥': 'h', '♠': 's' };
const INTERVALS = [1, 3, 7, 14, 30, 60];
const SOURCE_NOTE =
  'Ngày 1–17 dùng bản tái biên soạn trong tệp Word. Ngày 18–19 dùng bản tái cấu trúc trong tệp Word. Ngày 20–27 dùng phần văn bản gốc kèm bài tập và checklist bổ sung.';

type PokerTabId = 'home' | 'learn' | 'table' | 'spots' | 'journal' | 'calc' | 'review';
type JournalKey = 'leaks' | 'hands' | 'notes';

const JOURNAL_LABELS: Record<JournalKey, string> = {
  leaks: 'Lỗi cần sửa',
  hands: 'Hand review',
  notes: 'Ghi chú đối thủ',
};

const NUMBER_FORMATTERS = new Map<number, Intl.NumberFormat>();
const DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' });

function fmtNum(n: number, decimals = 2): string {
  let formatter = NUMBER_FORMATTERS.get(decimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: decimals });
    NUMBER_FORMATTERS.set(decimals, formatter);
  }
  return formatter.format(n);
}

function fmtDate(ts: number): string {
  return DATE_FORMATTER.format(ts);
}

function dayTag(day: number): string {
  return `Ngày ${String(day).padStart(2, '0')}`;
}

function uid(): string {
  return globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function parseInputCards(raw: string): string[] {
  return raw
    .split(' ')
    .filter(Boolean)
    .map((c) => c[0] + (SUIT_CODES[c[1]] || c[1]));
}

function ensureLesson(state: PokerUserState, day: number): LessonProgress {
  return (
    state.lessons[day] ?? {
      done: false,
      checks: {},
      answers: {},
      quiz: {},
      stage: 0,
      due: 0,
    }
  );
}

function scheduleNext(progress: LessonProgress, advance: boolean): LessonProgress {
  const stage = advance ? Math.min(INTERVALS.length - 1, progress.stage + 1) : 0;
  const next = new Date();
  next.setDate(next.getDate() + INTERVALS[stage]);
  return { ...progress, stage, due: next.getTime() };
}

function resolveRoute(pathname: string): { page: PokerTabId; section: string } {
  const rel = pathname.startsWith(POKER_BASE_PATH)
    ? pathname.slice(POKER_BASE_PATH.length).replace(/^\/+/, '')
    : '';
  const [first, second] = rel.split('/').filter(Boolean);
  const valid: PokerTabId[] = ['home', 'learn', 'review', 'table', 'spots', 'journal', 'calc'];
  const page: PokerTabId = first && valid.includes(first as PokerTabId) ? (first as PokerTabId) : 'home';
  return { page, section: second || '' };
}

/* ---------- Card & Rich Text Helpers ---------- */

const PlayingCard: React.FC<{ code: string; small?: boolean }> = ({ code, small }) => {
  if (code === '_') {
    return (
      <span className={`pk-card empty ${small ? 'sm' : ''}`} aria-label="Chưa lật">
        ·
      </span>
    );
  }
  if (code === '?') {
    return (
      <span className={`pk-card back ${small ? 'sm' : ''}`} aria-label="Bài úp">
        ♠
      </span>
    );
  }
  const rank = code[0] === 'T' ? '10' : code[0];
  const suit = MARKS[code[1]] || code[1];
  const isRed = code[1] === 'd' || code[1] === 'h';
  return (
    <span className={`pk-card ${isRed ? 'red' : ''} ${small ? 'sm' : ''}`} aria-label={`${rank}${suit}`}>
      <span>{rank}</span>
      <span>{suit}</span>
    </span>
  );
};

const CardRow: React.FC<{ cards: string[]; small?: boolean }> = ({ cards, small }) => (
  <div className="pk-cards">
    {cards.map((c, idx) => (
      <PlayingCard key={`${c}-${idx}`} code={c} small={small} />
    ))}
  </div>
);

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#124;': '|',
  '&#39;': "'",
};

function cleanSourceInline(line: string): string {
  return line
    .replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]_`{|}~])/g, '$1')
    .replace(/&(amp|lt|gt|quot|#124|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\ue200cite\ue202[^\ue201]*\ue201/g, '');
}

const InlineFormatted: React.FC<{ text: string }> = ({ text }) => {
  const cleaned = cleanSourceInline(text);
  const urlTokens = cleaned.split(/(\ue200url\ue202[^\ue201]+\ue201)/);

  return (
    <>
      {urlTokens.map((tok, i) => {
        const urlMatch = tok.match(/^\ue200url\ue202([^\ue202]+)\ue202(https:\/\/[^\ue201\s]+)\ue201$/);
        if (urlMatch) {
          return (
            <a key={i} href={urlMatch[2]} target="_blank" rel="noopener noreferrer">
              {urlMatch[1]}
            </a>
          );
        }
        const parts = tok.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
        return (
          <React.Fragment key={i}>
            {parts.map((part, j) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={j}>{part.slice(2, -2)}</strong>;
              }
              if (part.startsWith('*') && part.endsWith('*')) {
                return <em key={j}>{part.slice(1, -1)}</em>;
              }
              return <React.Fragment key={j}>{part}</React.Fragment>;
            })}
          </React.Fragment>
        );
      })}
    </>
  );
};

const SourceMarkdownBlock: React.FC<{ text: string }> = ({ text }) => {
  const elements = useMemo(() => {
    const lines = text.split('\n');
    const nodes: React.ReactNode[] = [];
    for (let i = 2; i < lines.length; i++) {
      const line = lines[i].trim();
      const group = line.match(/^## \d+\\?\. (.*)$/);
      if (group && /Năm bài Drill|Năm câu ôn tập/i.test(group[1])) {
        while (i + 1 < lines.length && !/^## \d+\\?\. |^## Tổng kết/.test(lines[i + 1])) i++;
        continue;
      }
      if (!line || /^\[.+\]$/.test(line) || /^(?:\*\*)?[A-Z -]+CHECK.*\/\d+/.test(line)) continue;
      if (line.startsWith('|') && lines[i + 1]?.startsWith('|')) {
        const rows: string[][] = [];
        while (lines[i]?.startsWith('|')) {
          const row = lines[i]
            .trim()
            .replace(/^\||\|$/g, '')
            .split('|')
            .map((c) => c.trim());
          if (!row.every((c) => /^:?-+:?$/.test(c))) rows.push(row);
          i++;
        }
        i--;
        if (rows.length) {
          nodes.push(
            <div key={`tbl-${i}`} className="pk-table-wrap">
              <table>
                <thead>
                  <tr>
                    {rows[0].map((c, idx) => (
                      <th key={idx}>
                        <InlineFormatted text={c} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(1).map((r, rIdx) => (
                    <tr key={rIdx}>
                      {r.map((c, cIdx) => (
                        <td key={cIdx}>
                          <InlineFormatted text={c} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
      } else if (/^#{1,6}\s/.test(line)) {
        const content = line.replace(/^#+\s+/, '');
        nodes.push(
          line.startsWith('###') ? (
            <h4 key={`h-${i}`}>
              <InlineFormatted text={content} />
            </h4>
          ) : (
            <h3 key={`h-${i}`}>
              <InlineFormatted text={content} />
            </h3>
          )
        );
      } else if (/^---+$/.test(line)) {
        nodes.push(<hr key={`hr-${i}`} />);
      } else if (/^[-*] /.test(line)) {
        const items: string[] = [];
        while (/^[-*] /.test(lines[i]?.trim() || '')) {
          items.push(lines[i].trim().slice(2));
          i++;
        }
        i--;
        nodes.push(
          <ul key={`ul-${i}`}>
            {items.map((it, idx) => (
              <li key={idx}>
                <InlineFormatted text={it} />
              </li>
            ))}
          </ul>
        );
      } else if (line.startsWith('> ')) {
        nodes.push(
          <blockquote key={`bq-${i}`}>
            <InlineFormatted text={line.slice(2)} />
          </blockquote>
        );
      } else {
        nodes.push(
          <p key={`p-${i}`}>
            <InlineFormatted text={line} />
          </p>
        );
      }
    }
    return nodes;
  }, [text]);

  return <>{elements}</>;
};

/* ---------- Quiz Section ---------- */

const QuizSection: React.FC<{
  lesson: PokerLesson;
  start: number;
  review?: boolean;
  progress: LessonProgress;
  onReveal: (day: number, qIndex: number) => void;
  onGrade: (day: number, qIndex: number, score: number) => void;
  onRedo: (day: number, start: number) => void;
  onSpace?: (day: number, advance: boolean) => void;
}> = ({ lesson, start, review, progress, onReveal, onGrade, onRedo, onSpace }) => {
  const key = start === 0 ? 'drill' : 'review';
  const saved = progress.quiz[key];
  const slice = lesson.questions.slice(start, start + 5);
  const count = slice.filter((_, idx) => progress.answers[start + idx] != null).length;
  const score = slice.filter((_, idx) => progress.answers[start + idx] === 1).length;

  return (
    <section className="os-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <h3 className="os-card-title">{key === 'drill' ? '5 bài drill' : '5 câu ôn tập'}</h3>
        <span className="os-badge ok tabular">{count}/5 đã chấm</span>
      </div>
      <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--muted)' }}>
        {lesson.sections
          ? 'Tự trả lời trước, rồi xem đáp án của giáo trình và tự chấm.'
          : 'Chọn đáp án để xem giải thích.'}{' '}
        {saved ? `Lần gần nhất ${saved.latest}/5 · Cao nhất ${saved.best}/5.` : ''}
      </p>

      {slice.map((q, j) => {
        const qIndex = start + j;
        const val = progress.answers[qIndex];
        const isOpen = q.length === 2;
        const options = isOpen ? [q[1]] : [q[1], q[2]];
        if (!isOpen && (qIndex * 13 + lesson.day * 7) % 5 < 2) {
          options.reverse();
        }

        return (
          <div key={qIndex} className="pk-question">
            <h4>
              {j + 1}. {q[0]}
            </h4>

            {isOpen ? (
              val === undefined ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onReveal(lesson.day, qIndex)}
                >
                  Xem đáp án
                </button>
              ) : (
                <div>
                  <div className="pk-feedback">{q[1]}</div>
                  {val === null ? (
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onGrade(lesson.day, qIndex, 1)}
                      >
                        Mình trả lời đúng
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onGrade(lesson.day, qIndex, 0)}
                      >
                        Mình cần luyện lại
                      </button>
                    </div>
                  ) : (
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: val ? 'var(--ok-fg)' : 'var(--danger-fg)',
                      }}
                    >
                      {val ? '✓ Đã tự chấm đúng' : '✗ Đã đánh dấu cần luyện lại (đã đưa vào Lỗi cần sửa)'}
                    </div>
                  )}
                </div>
              )
            ) : (
              <div>
                <div className="pk-choices">
                  {options.map((opt) => {
                    const isCorrectOpt = opt === q[1];
                    const chosen =
                      val != null && ((isCorrectOpt && val === 1) || (!isCorrectOpt && val === 0));
                    return (
                      <button
                        key={opt}
                        type="button"
                        className={`pk-choice-btn ${chosen ? 'chosen' : ''}`}
                        disabled={val != null}
                        onClick={() => onGrade(lesson.day, qIndex, isCorrectOpt ? 1 : 0)}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {val != null && (
                  <div className={`pk-feedback ${val === 1 ? 'ok' : 'bad'}`}>
                    <strong style={{ color: val === 1 ? 'var(--ok-fg)' : 'var(--danger-fg)' }}>
                      {val === 1 ? 'Đúng' : 'Chưa đúng'} · {q[1]}
                    </strong>
                    <p style={{ margin: '4px 0 0', color: 'var(--text)' }}>{q[3]}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {count === 5 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
          <span className="os-badge brand tabular">{score}/5 đúng</span>
          <button type="button" className="btn btn-sm" onClick={() => onRedo(lesson.day, start)}>
            <RotateCcw size={13.5} /> Làm lại bộ câu hỏi
          </button>
        </div>
      )}

      {review && onSpace && (
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <h4 style={{ margin: '0 0 4px', fontSize: 14 }}>Đặt lịch ôn tiếp</h4>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--muted)' }}>
            Ôn lại rồi tự đánh giá mức độ nhớ để chọn khoảng cách đến lần tiếp theo.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => onSpace(lesson.day, false)}>
              Cần ôn lại ngày mai
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSpace(lesson.day, true)}
            >
              Đã nhớ tốt
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

/* ---------- Poker Table Simulator ---------- */

interface TableSettings {
  bots: number;
  styles: [string, string, string];
  stack: string;
  ante: number;
}

const PokerTableView: React.FC<{
  onHandFinished: () => void;
  onSaveHandReview: (item: Omit<JournalItem, 'id'>) => void;
}> = ({ onHandFinished, onSaveHandReview }) => {
  const { pushToast } = useTomUI();
  const [settings, setSettings] = useState<TableSettings>({
    bots: 3,
    styles: ['TAG', 'LAG', 'Nit'],
    stack: 'mixed',
    ante: 10,
  });
  const [draft, setDraft] = useState<TableSettings>(settings);
  const [handNo, setHandNo] = useState(0);
  const [handSaved, setHandSaved] = useState(false);
  const [gameError, setGameError] = useState('');
  const [raiseInput, setRaiseInput] = useState('');
  const [, forceRender] = useState(0);

  const gameRef = useRef<PokerGameInstance | null>(null);
  const handRecordedRef = useRef(false);
  const botTimerRef = useRef<number | null>(null);

  const game = gameRef.current;

  const tallyIfDone = useCallback(
    (g: PokerGameInstance) => {
      if (g.done && !handRecordedRef.current) {
        handRecordedRef.current = true;
        onHandFinished();
      }
    },
    [onHandFinished]
  );

  const startHand = useCallback(
    (cfg: TableSettings, reset: boolean) => {
      if (botTimerRef.current) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
      const prev = gameRef.current;
      const startStacks =
        cfg.stack === 'mixed'
          ? cfg.bots === 1
            ? [3000, 1200]
            : [3000, 3000, 2000, 1200]
          : Array(cfg.bots + 1).fill(Number(cfg.stack) * 100);
      const stacks = reset || !prev ? startStacks.slice(0, cfg.bots + 1) : prev.seats.map((s) => s.stack);
      const nextGame = new Poker.Game({
        stacks,
        styles: cfg.styles,
        ante: cfg.ante,
        button: reset || !prev ? -1 : prev.button,
        previousBig: reset || !prev ? -1 : prev.big,
      });
      gameRef.current = nextGame;
      handRecordedRef.current = false;
      setHandNo((n) => (reset ? 1 : n + 1));
      setHandSaved(false);
      setGameError('');
      tallyIfDone(nextGame);
      const legal = nextGame.turn === 0 ? nextGame.legal() : null;
      if (legal?.raise) setRaiseInput(String(legal.min));
      forceRender((v) => v + 1);
    },
    [tallyIfDone]
  );

  // Schedule bot decision when it's a bot's turn
  useEffect(() => {
    const g = gameRef.current;
    if (!g || g.done || g.turn === 0 || g.turn < 0) return;
    botTimerRef.current = window.setTimeout(() => {
      const current = gameRef.current;
      if (!current || current.done || current.turn === 0) return;
      const move = Poker.chooseBot(current.botView());
      current.act(move[0], move[1]);
      tallyIfDone(current);
      const nextLegal = current.turn === 0 ? current.legal() : null;
      if (nextLegal?.raise) setRaiseInput(String(nextLegal.min));
      forceRender((v) => v + 1);
    }, 400);

    return () => {
      if (botTimerRef.current) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  });

  const seatName = (p: PokerSeat) => (p.id === 0 ? 'Bạn' : `Bot ${p.id} · ${p.style}`);
  const seatLabel = (id: number) => (id === 0 ? 'Bạn' : `Bot ${id}`);

  const handleHumanAction = (type: string, value?: number) => {
    const g = gameRef.current;
    if (!g || g.done || g.turn !== 0) return;
    try {
      g.act(type, value);
      setGameError('');
      tallyIfDone(g);
      const nextLegal = g.turn === 0 ? g.legal() : null;
      if (nextLegal?.raise) setRaiseInput(String(nextLegal.min));
    } catch (err) {
      setGameError(err instanceof Error ? err.message : 'Hành động không hợp lệ.');
    }
    forceRender((v) => v + 1);
  };

  const getPayoutLines = (g: PokerGameInstance): string[] => {
    let idx = 0;
    return g.payouts.map((p) => {
      const label = p.refund ? 'Hoàn cược chưa khớp' : idx++ === 0 ? 'Main pot' : `Side pot ${idx - 1}`;
      return `${label} ${fmtNum(p.amount, 0)} → ${p.winners.map(seatLabel).join(', ')}`;
    });
  };

  const handleSaveCurrentHand = () => {
    const g = gameRef.current;
    if (!g?.done || handSaved) return;
    const action = g.log
      .map((e) => `${e.street} · ${seatLabel(e.id)} ${Poker.actions[e.type]}${e.paid ? ` ${fmtNum(e.paid, 0)}` : ''}`)
      .join('\n');
    const positions = g.seats
      .filter((p) => p.hole.length)
      .map((p) => `${seatName(p)} bắt đầu ${fmtNum(p.startingStack, 0)}`)
      .join(' · ');
    const showdown = g.showdown
      ? g
          .live()
          .map((p) => `${seatName(p)} ${p.hole.join(' ')} · ${Poker.categories[g.handRanks[p.id][0]]}`)
          .join('\n')
      : '';
    onSaveHandReview({
      title: `Ván ${handNo} với bot · ${fmtDate(Date.now())}`,
      position: g.button === 0 ? 'BTN' : g.small === 0 ? 'SB' : g.big === 0 ? 'BB' : 'Ngoài blind',
      stack: `Blinds 50/100, ante ${g.ante}`,
      board: `Bài bạn ${g.seats[0].hole.join(' ')} · Board ${g.board.join(' ') || '—'}`,
      text: [positions, action, showdown, getPayoutLines(g).join('\n')].filter(Boolean).join('\n'),
    });
    setHandSaved(true);
    pushToast({ title: 'Đã lưu Hand Review vào Nhật ký!', description: `Ván ${handNo} đã được ghi lại.` });
  };

  const renderSeat = (p: PokerSeat, g: PokerGameInstance) => {
    const roles = [
      p.id === g.button ? 'BTN' : '',
      p.id === g.small ? 'SB' : '',
      p.id === g.big ? 'BB' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const show = p.id === 0 || (g.showdown && !p.folded);
    const status = !p.hole.length
      ? 'Hết chip'
      : p.folded
        ? 'Fold'
        : !g.done && p.stack === 0
          ? 'All-in'
          : !g.done && p.street
            ? `Đã cược ${fmtNum(p.street, 0)}`
            : '\u00a0';

    return (
      <div
        key={p.id}
        className={`pk-seat ${p.id === 0 ? 'hero' : ''} ${g.turn === p.id ? 'turn' : ''} ${p.folded ? 'out' : ''}`}
      >
        <div className="pk-seat-name">{seatName(p)}</div>
        <div className="pk-seat-meta">
          {roles || '—'} · {fmtNum(p.stack, 0)} chip
        </div>
        {p.hole.length > 0 && (
          <div style={{ margin: '6px 0' }}>
            <CardRow cards={show ? p.hole : ['?', '?']} small={p.id !== 0} />
          </div>
        )}
        <div className="pk-seat-meta">{status}</div>
      </div>
    );
  };

  const botProfiles = Object.keys(Poker.profiles);
  const legal = game && game.turn === 0 ? game.legal() : null;
  const bustOut = game ? game.seats[0].stack === 0 || game.seats.filter((s) => s.stack > 0).length < 2 : false;

  const setupPanel = (
    <details className="os-card" open={!game}>
      <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14.5 }}>
        Thiết lập bàn luyện (Blinds 50/100 · Chip ảo)
      </summary>
      <form
        style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (game && !game.done && !window.confirm('Kết thúc ván đang chơi và bắt đầu bàn mới?')) {
            return;
          }
          setSettings(draft);
          startHand(draft, true);
        }}
      >
        <div className="pk-form-grid">
          <label className="pk-field">
            Số bot
            <select
              className="pk-select"
              value={draft.bots}
              onChange={(e) => setDraft((d) => ({ ...d, bots: Number(e.target.value) }))}
            >
              <option value={3}>3 bot · Có side pot</option>
              <option value={1}>1 bot · Heads-up</option>
            </select>
          </label>
          <label className="pk-field">
            Stack bắt đầu
            <select
              className="pk-select"
              value={draft.stack}
              onChange={(e) => setDraft((d) => ({ ...d, stack: e.target.value }))}
            >
              <option value="mixed">Không đều · 12–30BB</option>
              <option value="10">10BB</option>
              <option value="20">20BB</option>
              <option value="30">30BB</option>
              <option value="50">50BB</option>
            </select>
          </label>
          <label className="pk-field">
            Ante mỗi người
            <select
              className="pk-select"
              value={draft.ante}
              onChange={(e) => setDraft((d) => ({ ...d, ante: Number(e.target.value) }))}
            >
              <option value={10}>10 chip</option>
              <option value={0}>Không ante</option>
              <option value={25}>25 chip</option>
            </select>
          </label>
          {draft.styles.map((st, idx) => (
            <label key={idx} className="pk-field">
              Phong cách Bot {idx + 1}
              <select
                className="pk-select"
                value={st}
                onChange={(e) => {
                  const nextStyles = [...draft.styles] as [string, string, string];
                  nextStyles[idx] = e.target.value;
                  setDraft((d) => ({ ...d, styles: nextStyles }));
                }}
              >
                {botProfiles.map((prof) => (
                  <option key={prof} value={prof}>
                    {prof}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)' }}>
          Stack chuyển tiếp qua các ván. Bot dùng quy tắc mô phỏng theo phong cách, không phải solver GTO.
        </p>
        <div>
          <button type="submit" className="btn btn-primary">
            <Play size={14} /> {game ? 'Đổi cấu hình & chia bàn mới' : 'Chia bài ngay'}
          </button>
        </div>
      </form>
    </details>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {!game ? (
        setupPanel
      ) : (
        <>
          <div className="pk-table-grid">
            <div className="pk-felt" aria-label="Bàn poker">
              <div className={`pk-seats ${game.seats.length === 2 ? 'heads-up' : ''}`}>
                {game.seats.slice(1).map((p) => renderSeat(p, game))}
              </div>
              <div className="pk-felt-center">
                <span className="os-badge ok">
                  {game.done ? (game.showdown ? 'Showdown' : 'Kết thúc') : Poker.streets[game.street]}
                </span>
                <div className="pk-pot">
                  {game.done ? 'Pot đã chia' : 'Pot'} {fmtNum(game.pot, 0)} chip
                </div>
                <CardRow cards={[...game.board, ...Array(5 - game.board.length).fill('_')]} />
              </div>
              {renderSeat(game.seats[0], game)}
            </div>

            <section className="os-card" aria-label="Hành động bàn poker">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h3 className="os-card-title tabular">Ván {handNo}</h3>
                <span className="os-badge neutral tabular">50/100 · Ante {game.ante}</span>
              </div>

              {game.done ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {game.showdown ? 'Kết quả showdown' : 'Ván kết thúc do fold'}
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                    {getPayoutLines(game).map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                  {game.showdown && (
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--muted)' }}>
                      {game.live().map((p) => (
                        <li key={p.id}>
                          {seatName(p)} — {Poker.categories[game.handRanks[p.id][0]]}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => startHand(settings, bustOut)}
                    >
                      {bustOut ? 'Bắt đầu bàn mới' : 'Chia ván tiếp'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={handSaved}
                      onClick={handleSaveCurrentHand}
                    >
                      <Save size={14} /> {handSaved ? 'Đã lưu review' : 'Lưu hand review'}
                    </button>
                  </div>
                </div>
              ) : legal ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Đến lượt bạn</div>
                    <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                      Bet/Raise nhập tổng mức cược của bạn ở vòng hiện tại (tính bằng chip).
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {legal.fold && (
                      <button
                        type="button"
                        className="btn"
                        style={{ color: 'var(--danger-fg)', borderColor: 'var(--danger-fg)' }}
                        onClick={() => handleHumanAction('fold')}
                      >
                        Fold
                      </button>
                    )}
                    {legal.check && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleHumanAction('check')}
                      >
                        Check
                      </button>
                    )}
                    {legal.call > 0 && (
                      <button
                        type="button"
                        className="btn btn-primary tabular"
                        onClick={() => handleHumanAction('call')}
                      >
                        Call {fmtNum(legal.call, 0)}
                      </button>
                    )}
                    {legal.shove && (
                      <button
                        type="button"
                        className="btn btn-soft"
                        onClick={() => handleHumanAction('shove')}
                      >
                        All-in
                      </button>
                    )}
                  </div>
                  {legal.raise && (
                    <form
                      style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleHumanAction(legal.kind, Number(raiseInput));
                      }}
                    >
                      <label className="pk-field">
                        {Poker.actions[legal.kind]} đến mức (từ {fmtNum(legal.min, 0)} đến{' '}
                        {fmtNum(legal.max, 0)} chip)
                        <input
                          className="pk-input tabular"
                          type="number"
                          inputMode="numeric"
                          min={legal.min}
                          max={legal.max}
                          step={1}
                          value={raiseInput}
                          onChange={(e) => setRaiseInput(e.target.value)}
                          required
                        />
                      </label>
                      <div>
                        <button type="submit" className="btn btn-sm">
                          {Poker.actions[legal.kind]}
                        </button>
                      </div>
                    </form>
                  )}
                  {gameError && <div className="pk-feedback bad">{gameError}</div>}
                </div>
              ) : (
                <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>
                  {game.turn >= 0 ? `${seatName(game.seats[game.turn])} đang quyết định…` : 'Đang chia bài…'}
                </div>
              )}
            </section>
          </div>

          <details className="os-card">
            <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>
              Diễn biến ván bài · {game.log.length} hành động
            </summary>
            <ol className="pk-run-log">
              {game.log.map((e, i) => (
                <li key={i}>
                  {e.street} · {seatLabel(e.id)} <strong>{Poker.actions[e.type]}</strong>
                  {e.paid ? ` ${fmtNum(e.paid, 0)}` : ''}
                </li>
              ))}
            </ol>
          </details>

          {setupPanel}
        </>
      )}
    </div>
  );
};

/* ---------- Poker Calculator View ---------- */

const PokerCalcView: React.FC = () => {
  const [odds, setOdds] = useState({ pot: '18', call: '6' });
  const [spr, setSpr] = useState({ pot: '14.5', stack: '24' });
  const [ev, setEv] = useState({ pot: '5', risk: '12', opp: '10', fold: '45', equity: '38' });

  const oddsResult = useMemo(() => {
    const pot = Number(odds.pot);
    const call = Number(odds.call);
    if (!Number.isFinite(pot) || !Number.isFinite(call) || pot < 0 || call < 0) return 'Hãy nhập số hợp lệ.';
    return pot + call > 0 ? `${fmtNum((100 * call) / (pot + call))}% equity để hòa vốn` : 'Pot cuối cần lớn hơn 0.';
  }, [odds]);

  const sprResult = useMemo(() => {
    const pot = Number(spr.pot);
    const stack = Number(spr.stack);
    if (!Number.isFinite(pot) || !Number.isFinite(stack) || pot <= 0 || stack < 0) return 'Pot phải lớn hơn 0.';
    return `${fmtNum(stack / pot)} SPR`;
  }, [spr]);

  const evResult = useMemo(() => {
    const pot = Number(ev.pot);
    const risk = Number(ev.risk);
    const opp = Number(ev.opp);
    const fold = Number(ev.fold);
    const equity = Number(ev.equity);
    if ([pot, risk, opp, fold, equity].some((n) => !Number.isFinite(n) || n < 0)) return 'Hãy nhập số hợp lệ.';
    const f = fold / 100;
    const e = equity / 100;
    const called = e * (pot + opp) - (1 - e) * risk;
    const expected = f * pot + (1 - f) * called;
    const threshold = called >= 0 ? 0 : pot - called > 0 ? -called / (pot - called) : null;
    return `${expected > 0 ? '+' : ''}${fmtNum(expected)} EV · Khi bị call: ${fmtNum(called)} · ${
      threshold === null
        ? 'Không có ngưỡng fold hòa vốn.'
        : `Cần tối thiểu ${fmtNum(threshold * 100)}% fold để hòa vốn.`
    }`;
  }, [ev]);

  return (
    <div className="os-grid-3">
      <section className="os-card">
        <h3 className="os-card-title">Pot Odds</h3>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '6px 0 12px' }}>
          Ngưỡng equity khi call = call ÷ (pot hiện tại + call).
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label className="pk-field">
            Pot trước call (đã gồm bet đối thủ)
            <input
              className="pk-input tabular"
              type="number"
              step="any"
              min={0}
              value={odds.pot}
              onChange={(e) => setOdds((s) => ({ ...s, pot: e.target.value }))}
            />
          </label>
          <label className="pk-field">
            Chip cần call
            <input
              className="pk-input tabular"
              type="number"
              step="any"
              min={0}
              value={odds.call}
              onChange={(e) => setOdds((s) => ({ ...s, call: e.target.value }))}
            />
          </label>
        </div>
        <div className="pk-result-box">{oddsResult}</div>
      </section>

      <section className="os-card">
        <h3 className="os-card-title">SPR (Stack-to-Pot Ratio)</h3>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '6px 0 12px' }}>
          SPR = stack hữu hiệu còn lại ÷ pot hiện tại.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label className="pk-field">
            Pot hiện tại
            <input
              className="pk-input tabular"
              type="number"
              step="any"
              min={0.0001}
              value={spr.pot}
              onChange={(e) => setSpr((s) => ({ ...s, pot: e.target.value }))}
            />
          </label>
          <label className="pk-field">
            Stack hữu hiệu còn lại
            <input
              className="pk-input tabular"
              type="number"
              step="any"
              min={0}
              value={spr.stack}
              onChange={(e) => setSpr((s) => ({ ...s, stack: e.target.value }))}
            />
          </label>
        </div>
        <div className="pk-result-box">{sprResult}</div>
      </section>

      <section className="os-card">
        <h3 className="os-card-title">Shove EV</h3>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '6px 0 12px' }}>
          EV theo chip với 1 đối thủ, giả định không có cược tiếp.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label className="pk-field">
            Pot trước khi shove
            <input
              className="pk-input tabular"
              type="number"
              step="any"
              min={0}
              value={ev.pot}
              onChange={(e) => setEv((s) => ({ ...s, pot: e.target.value }))}
            />
          </label>
          <div className="pk-form-grid">
            <label className="pk-field">
              Bạn shove thêm
              <input
                className="pk-input tabular"
                type="number"
                step="any"
                min={0}
                value={ev.risk}
                onChange={(e) => setEv((s) => ({ ...s, risk: e.target.value }))}
              />
            </label>
            <label className="pk-field">
              Đối thủ call thêm
              <input
                className="pk-input tabular"
                type="number"
                step="any"
                min={0}
                value={ev.opp}
                onChange={(e) => setEv((s) => ({ ...s, opp: e.target.value }))}
              />
            </label>
            <label className="pk-field">
              Tỷ lệ fold (%)
              <input
                className="pk-input tabular"
                type="number"
                step="any"
                min={0}
                max={100}
                value={ev.fold}
                onChange={(e) => setEv((s) => ({ ...s, fold: e.target.value }))}
              />
            </label>
            <label className="pk-field">
              Equity khi call (%)
              <input
                className="pk-input tabular"
                type="number"
                step="any"
                min={0}
                max={100}
                value={ev.equity}
                onChange={(e) => setEv((s) => ({ ...s, equity: e.target.value }))}
              />
            </label>
          </div>
        </div>
        <div className="pk-result-box">{evResult}</div>
      </section>
    </div>
  );
};

/* ---------- Main Native App Root ---------- */

export const MttPokerAcademyApp: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useTomUI();

  const [state, setState] = useState<PokerUserState>(loadPokerState);
  const [storageWarning, setStorageWarning] = useState(false);

  const spotTypes = useMemo(() => [...new Set(Spots.map((s) => s[0]))], []);
  const [spotTab, setSpotTab] = useState(spotTypes[0] || 'Push/Fold');
  const [spotId, setSpotId] = useState(0);

  // Journal form state
  const [editId, setEditId] = useState<string | null>(null);
  const [jTitle, setJTitle] = useState('');
  const [jText, setJText] = useState('');
  const [jPos, setJPos] = useState('');
  const [jStack, setJStack] = useState('');
  const [jBoard, setJBoard] = useState('');
  const [jProfile, setJProfile] = useState('');

  const { page, section } = resolveRoute(location.pathname);

  const updateState = useCallback((updater: (prev: PokerUserState) => PokerUserState) => {
    setState((prev) => {
      const next = updater(prev);
      const ok = savePokerState(next);
      setStorageWarning(!ok);
      return next;
    });
  }, []);

  const addLeakToState = (prev: PokerUserState, id: string, title: string, explanation: string): PokerUserState => {
    const existing = prev.leaks.find((x) => x.id === id);
    if (existing) {
      return {
        ...prev,
        leaks: prev.leaks.map((x) =>
          x.id === id ? { ...x, count: (x.count ?? 1) + 1, resolved: false } : x
        ),
      };
    }
    return {
      ...prev,
      leaks: [{ id, title, text: explanation, resolved: false, count: 1 }, ...prev.leaks],
    };
  };

  const handleCompleteLesson = (day: number) => {
    updateState((prev) => {
      const cur = ensureLesson(prev, day);
      if (cur.done) return prev;
      const nextProg = scheduleNext({ ...cur, done: true }, false);
      return { ...prev, lessons: { ...prev.lessons, [day]: nextProg } };
    });
    pushToast({
      title: `Đã hoàn thành ${dayTag(day)}!`,
      description: 'Bài học đã được đưa vào lịch ôn tập cách quãng.',
      tone: 'ok',
    });
  };

  const handleRevealQuestion = (day: number, qIndex: number) => {
    updateState((prev) => {
      const cur = ensureLesson(prev, day);
      return {
        ...prev,
        lessons: {
          ...prev.lessons,
          [day]: { ...cur, answers: { ...cur.answers, [qIndex]: null } },
        },
      };
    });
  };

  const handleGradeQuestion = (day: number, qIndex: number, score: number) => {
    updateState((prev) => {
      const cur = ensureLesson(prev, day);
      if (cur.answers[qIndex] != null) return prev;
      const lesson = Academy.lessons[day - 1];
      const q = lesson.questions[qIndex];
      const answers = { ...cur.answers, [qIndex]: score };
      const start = qIndex < 5 ? 0 : 5;
      const key = start ? 'review' : 'drill';
      const group = lesson.questions.slice(start, start + 5).map((_, j) => answers[start + j]);
      const quiz = { ...cur.quiz };
      if (group.every((v) => v != null)) {
        const latest = group.reduce<number>((sum, v) => sum + (v ?? 0), 0);
        quiz[key] = { latest, best: Math.max(latest, quiz[key]?.best ?? 0) };
      }
      let nextState: PokerUserState = {
        ...prev,
        lessons: { ...prev.lessons, [day]: { ...cur, answers, quiz } },
      };
      if (!score) {
        nextState = addLeakToState(
          nextState,
          `lesson-${day}-${qIndex}`,
          `${dayTag(day)} · ${q[0]}`,
          q.length === 2 ? q[1] : q[3]
        );
      }
      return nextState;
    });
  };

  const handleRedoQuiz = (day: number, start: number) => {
    updateState((prev) => {
      const cur = ensureLesson(prev, day);
      const answers = { ...cur.answers };
      for (let j = start; j < start + 5; j++) delete answers[j];
      return { ...prev, lessons: { ...prev.lessons, [day]: { ...cur, answers } } };
    });
  };

  const handleSpaceReview = (day: number, advance: boolean) => {
    updateState((prev) => {
      const cur = ensureLesson(prev, day);
      const nextProg = scheduleNext(cur, advance);
      return { ...prev, lessons: { ...prev.lessons, [day]: nextProg } };
    });
    pushToast({
      title: advance ? 'Đã đẩy lịch ôn tập xa hơn' : 'Đã đặt lịch ôn lại vào ngày mai',
      tone: 'ok',
    });
    navigate(`${POKER_BASE_PATH}/review`);
  };

  const handleToggleChecklist = (day: number, idx: number, checked: boolean) => {
    updateState((prev) => {
      const cur = ensureLesson(prev, day);
      return {
        ...prev,
        lessons: {
          ...prev.lessons,
          [day]: { ...cur, checks: { ...cur.checks, [idx]: checked } },
        },
      };
    });
  };

  const completedCount = getCompletedLessonCount(state);
  const dueLessons = getDueReviewLessons(state);
  const unresolvedLeaks = state.leaks.filter((l) => !l.resolved).length;
  const nextLesson = Academy.lessons.find((l) => !state.lessons[l.day]?.done) || Academy.lessons[26];
  const quizzes = Object.values(state.lessons).flatMap((d) => Object.values(d.quiz));
  const avgQuizPct = quizzes.length
    ? `${fmtNum((100 * quizzes.reduce((s, q) => s + q.latest, 0)) / (quizzes.length * 5), 0)}%`
    : '—';

  const tabs: TabDefinition[] = [
    { id: POKER_BASE_PATH, label: 'Tổng quan' },
    { id: `${POKER_BASE_PATH}/learn`, label: '27 Bài học', count: completedCount },
    { id: `${POKER_BASE_PATH}/table`, label: 'Bàn Poker Bot' },
    { id: `${POKER_BASE_PATH}/spots`, label: 'Tình huống MTT', count: Spots.length },
    { id: `${POKER_BASE_PATH}/journal/leaks`, label: 'Nhật ký & Leaks', count: unresolvedLeaks || undefined },
    { id: `${POKER_BASE_PATH}/calc`, label: 'Máy tính' },
  ];

  const activeTabId =
    page === 'learn'
      ? `${POKER_BASE_PATH}/learn`
      : page === 'table'
        ? `${POKER_BASE_PATH}/table`
        : page === 'spots'
          ? `${POKER_BASE_PATH}/spots`
          : page === 'journal'
            ? `${POKER_BASE_PATH}/journal/leaks`
            : page === 'calc'
              ? `${POKER_BASE_PATH}/calc`
              : POKER_BASE_PATH;

  const activeJournalTab: JournalKey =
    section === 'hands' || section === 'notes' || section === 'leaks' ? section : 'leaks';

  const clearJournalForm = () => {
    setEditId(null);
    setJTitle('');
    setJText('');
    setJPos('');
    setJStack('');
    setJBoard('');
    setJProfile('');
  };

  const startEditJournal = (item: JournalItem) => {
    setEditId(item.id);
    setJTitle(item.title);
    setJText(item.text);
    setJPos(item.position || '');
    setJStack(item.stack || '');
    setJBoard(item.board || '');
    setJProfile(item.profile || '');
  };

  const lessonNumber = page === 'learn' ? Number(section) : 0;
  const activeLessonObj =
    lessonNumber >= 1 && lessonNumber <= Academy.lessons.length
      ? Academy.lessons[lessonNumber - 1]
      : null;

  const reviewDay = page === 'review' ? Number(section) : 0;
  const activeReviewLesson =
    reviewDay >= 1 && reviewDay <= Academy.lessons.length && state.lessons[reviewDay]?.done
      ? Academy.lessons[reviewDay - 1]
      : null;

  return (
    <div className="os-container pk-root">
      <PageHeader
        breadcrumbs={['Tom’s OS', 'Native App', 'MTT Poker Academy']}
        title="MTT Poker Academy — Học No-Limit Hold’em MTT"
        subtitle="27 bài học tiếng Việt, ôn tập cách quãng, luyện tình huống MTT và bàn chơi với bot bằng chip ảo (lưu trực tiếp trên trình duyệt)."
        tabs={tabs}
        activeTab={activeTabId}
        onTabChange={(to) => navigate(to)}
        actions={
          <>
            <span className="os-badge ok">
              <Spade size={12} /> Chip ảo · Native 0ms
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate(`${POKER_BASE_PATH}/learn/${nextLesson.day}`)}
            >
              <BookOpen size={14} /> {completedCount > 0 ? `Học tiếp (${dayTag(nextLesson.day)})` : 'Bắt đầu Ngày 01'}
            </button>
          </>
        }
      />

      {storageWarning && (
        <div className="pk-feedback bad">
          Trình duyệt đang chặn lưu dữ liệu. Tiến độ hiện tại chỉ giữ trong phiên này.
        </div>
      )}

      {/* 1. HOME / OVERVIEW */}
      {page === 'home' && (
        <>
          <section className="pk-hero">
            <div>
              <div className="pk-hero-eyebrow">No-Limit Hold’em MTT · 27-Day Curriculum</div>
              <h2>Học poker qua từng quyết định thực chiến</h2>
              <p>
                Lộ trình 27 ngày từ nền tảng Stack Depth, Toán Poker, Postflop đến ICM, Bàn cuối và
                3-bet Pot — đi kèm bàn mô phỏng bot và hệ thống theo dõi leak cá nhân.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate(`${POKER_BASE_PATH}/learn/${nextLesson.day}`)}
                >
                  {completedCount > 0 ? 'Học tiếp bài kế tiếp' : 'Bắt đầu học Ngày 01'} <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => navigate(`${POKER_BASE_PATH}/table`)}
                >
                  <Play size={14} /> Chơi bàn tập với Bot
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => navigate(`${POKER_BASE_PATH}/review`)}
                >
                  Lịch ôn tập ({dueLessons.length} đến hạn)
                </button>
              </div>
            </div>
            <div className="pk-hero-art" aria-hidden="true">
              <span className="pk-hero-card">
                <small>A</small>♠
              </span>
              <span className="pk-hero-card">
                <small>K</small>♦
              </span>
            </div>
          </section>

          <KpiStrip
            items={[
              { label: 'Tiến độ giáo trình', value: `${completedCount}/27`, sub: `${Math.round((completedCount / 27) * 100)}% hoàn thành` },
              { label: 'Điểm Quiz trung bình', value: avgQuizPct, sub: `${quizzes.length} bộ câu hỏi đã chấm` },
              { label: 'Ván chơi với Bot', value: state.played, sub: 'Tích lũy chip ảo' },
              { label: 'Lỗi đang theo dõi', value: unresolvedLeaks, sub: `${state.hands.length} hand reviews đã lưu` },
            ]}
          />

          <div className="os-grid-2">
            <section className="os-card">
              <h3 className="os-card-title">Tiến độ học 27 ngày</h3>
              <div className="pk-progress">
                <span style={{ width: `${Math.round((completedCount / 27) * 100)}%` }} />
              </div>
              <button
                type="button"
                className="pk-lesson-item"
                onClick={() => navigate(`${POKER_BASE_PATH}/learn/${nextLesson.day}`)}
              >
                <span className="pk-day-chip">{dayTag(nextLesson.day)}</span>
                <span>{nextLesson.title}</span>
                <span className="os-badge brand">Học ngay</span>
              </button>
            </section>

            <section className="os-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h3 className="os-card-title">Ôn tập cách quãng</h3>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => navigate(`${POKER_BASE_PATH}/review`)}
                >
                  Mở lịch ôn
                </button>
              </div>
              {dueLessons.length > 0 ? (
                <div className="pk-lesson-list">
                  {dueLessons.slice(0, 3).map((l) => (
                    <button
                      key={l.day}
                      type="button"
                      className="pk-lesson-item"
                      onClick={() => navigate(`${POKER_BASE_PATH}/review/${l.day}`)}
                    >
                      <span className="pk-day-chip">{dayTag(l.day)}</span>
                      <span>{l.title}</span>
                      <span className="os-badge ok">Ôn ngay</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
                  {completedCount > 0
                    ? 'Hiện chưa có bài nào đến hạn ôn tập. Hãy học bài mới hoặc luyện thêm tình huống!'
                    : 'Đánh dấu hoàn thành bài học đầu tiên để kích hoạt lịch ôn 1 · 3 · 7 · 14 · 30 · 60 ngày.'}
                </p>
              )}
            </section>

            <section className="os-card">
              <h3 className="os-card-title">Tình huống MTT</h3>
              <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '6px 0 12px' }}>
                {Spots.length} tình huống thực chiến: Push/Fold, Rejam, C-bet, Bluff-catcher, ICM và PKO/Bounty.
              </p>
              <button type="button" className="btn btn-sm" onClick={() => navigate(`${POKER_BASE_PATH}/spots`)}>
                <Target size={14} /> Luyện tình huống
              </button>
            </section>

            <section className="os-card">
              <h3 className="os-card-title">Lỗi cần sửa & Hand Review</h3>
              <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '6px 0 12px' }}>
                {unresolvedLeaks} lỗi đang theo dõi · {state.hands.length} hand review · {state.notes.length} ghi chú đối thủ.
              </p>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => navigate(`${POKER_BASE_PATH}/journal/leaks`)}
              >
                <ClipboardList size={14} /> Mở Nhật ký luyện tập
              </button>
            </section>
          </div>
        </>
      )}

      {/* 2. COURSE MAP (27 DAYS) */}
      {page === 'learn' && !activeLessonObj && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{SOURCE_NOTE}</p>
          <div className="os-grid-2">
            {Academy.modules.map((mod) => {
              const group = Academy.lessons.slice(mod.range[0] - 1, mod.range[1]);
              const modDone = group.filter((l) => state.lessons[l.day]?.done).length;
              return (
                <section key={mod.title} className="os-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <h3 className="os-card-title">{mod.title}</h3>
                    <span className="os-badge neutral tabular">
                      {modDone}/{group.length}
                    </span>
                  </div>
                  <div className="pk-lesson-list">
                    {group.map((l) => {
                      const done = Boolean(state.lessons[l.day]?.done);
                      return (
                        <button
                          key={l.day}
                          type="button"
                          className="pk-lesson-item"
                          onClick={() => navigate(`${POKER_BASE_PATH}/learn/${l.day}`)}
                        >
                          <span className="pk-day-chip">{dayTag(l.day)}</span>
                          <span>{l.title}</span>
                          <span className={`os-badge ${done ? 'ok' : 'neutral'}`}>
                            {done ? 'Đã học' : 'Mở'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. SINGLE LESSON DETAIL */}
      {page === 'learn' && activeLessonObj && (() => {
        const day = activeLessonObj.day;
        const prog = ensureLesson(state, day);
        const hasWord = Boolean(activeLessonObj.sections);
        const sourceLabel = hasWord
          ? day <= 17
            ? 'Giáo trình Word · Bản tái biên soạn'
            : 'Giáo trình Word · Bản tái cấu trúc'
          : 'Văn bản bài gốc · Bài tập & checklist bổ sung';

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => navigate(`${POKER_BASE_PATH}/learn`)}
                >
                  <ArrowLeft size={14} /> Tất cả 27 bài
                </button>
                <span className="os-badge brand">{dayTag(day)}</span>
                <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{sourceLabel}</span>
              </div>

              <button
                type="button"
                className={prog.done ? 'btn btn-soft btn-sm' : 'btn btn-primary btn-sm'}
                onClick={() => handleCompleteLesson(day)}
              >
                <CheckCircle2 size={14} /> {prog.done ? 'Đã học xong ✓' : 'Đánh dấu đã học'}
              </button>
            </div>

            <section className="os-card pk-reading">
              <h2 style={{ margin: '0 0 12px', fontSize: 21, color: 'var(--text)' }}>
                {activeLessonObj.title}
              </h2>
              {hasWord && activeLessonObj.sections ? (
                activeLessonObj.sections.slice(0, 4).map((sec, sIdx) => (
                  <div key={sIdx}>
                    <h3>{sec.title}</h3>
                    {sec.blocks.map(([style, content], bIdx) =>
                      style === 'table' && Array.isArray(content) ? (
                        <div key={bIdx} className="pk-table-wrap">
                          <table>
                            <thead>
                              <tr>
                                {content[0]?.map((c, ci) => (
                                  <th key={ci}>{c}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {content.slice(1).map((row, ri) => (
                                <tr key={ri}>
                                  {row.map((c, ci) => (
                                    <td key={ci}>{c}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p key={bIdx}>{String(content)}</p>
                      )
                    )}
                  </div>
                ))
              ) : (
                <>
                  <h3>Lý thuyết cốt lõi</h3>
                  {activeLessonObj.theory?.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                  <h3>Ví dụ theo stack và vị trí</h3>
                  <p>{activeLessonObj.example}</p>
                  <h3>Ba lỗi phổ biến</h3>
                  <ul>
                    {activeLessonObj.errors?.map((e, idx) => (
                      <li key={idx}>{e}</li>
                    ))}
                  </ul>
                  {activeLessonObj.source && (
                    <details style={{ marginTop: 14 }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--primary-text)' }}>
                        Đọc toàn bộ phần văn bản bài gốc
                      </summary>
                      <div style={{ marginTop: 10 }}>
                        <SourceMarkdownBlock text={activeLessonObj.source} />
                      </div>
                    </details>
                  )}
                </>
              )}
            </section>

            <QuizSection
              lesson={activeLessonObj}
              start={0}
              progress={prog}
              onReveal={handleRevealQuestion}
              onGrade={handleGradeQuestion}
              onRedo={handleRedoQuiz}
            />

            <QuizSection
              lesson={activeLessonObj}
              start={5}
              progress={prog}
              onReveal={handleRevealQuestion}
              onGrade={handleGradeQuestion}
              onRedo={handleRedoQuiz}
            />

            <section className="os-card">
              <h3 className="os-card-title" style={{ marginBottom: 8 }}>
                Checklist áp dụng vào bàn chơi
              </h3>
              {activeLessonObj.checks.map((chk, idx) => (
                <label key={idx} className="pk-checklist-item">
                  <input
                    type="checkbox"
                    checked={Boolean(prog.checks[idx])}
                    onChange={(e) => handleToggleChecklist(day, idx, e.target.checked)}
                  />
                  <span>{chk}</span>
                </label>
              ))}
              {hasWord &&
                activeLessonObj.sections?.[6]?.blocks
                  .filter(([s]) => s === 'Normal')
                  .map(([, content], idx) => (
                    <p key={idx} style={{ marginTop: 10, fontSize: 13.5, color: 'var(--muted)' }}>
                      {String(content)}
                    </p>
                  ))}
            </section>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              {day > 1 ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => navigate(`${POKER_BASE_PATH}/learn/${day - 1}`)}
                >
                  <ArrowLeft size={14} /> Bài trước ({dayTag(day - 1)})
                </button>
              ) : (
                <div />
              )}
              {day < 27 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate(`${POKER_BASE_PATH}/learn/${day + 1}`)}
                >
                  Bài tiếp theo ({dayTag(day + 1)}) <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* 4. SPACED REPETITION REVIEW */}
      {page === 'review' && (
        activeReviewLesson ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => navigate(`${POKER_BASE_PATH}/review`)}
              >
                <ArrowLeft size={14} /> Lịch ôn tập
              </button>
              <span className="os-badge brand">{dayTag(activeReviewLesson.day)}</span>
              <strong>{activeReviewLesson.title}</strong>
            </div>
            <QuizSection
              lesson={activeReviewLesson}
              start={5}
              review
              progress={ensureLesson(state, activeReviewLesson.day)}
              onReveal={handleRevealQuestion}
              onGrade={handleGradeQuestion}
              onRedo={handleRedoQuiz}
              onSpace={handleSpaceReview}
            />
          </div>
        ) : (
          <section className="os-card">
            <h3 className="os-card-title" style={{ marginBottom: 4 }}>
              Lịch ôn tập cách quãng (1 · 3 · 7 · 14 · 30 · 60 ngày)
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--muted)' }}>
              Chọn bài đến hạn để làm lại bộ 5 câu ôn tập và cập nhật mốc nhớ.
            </p>
            {(() => {
              const items = Academy.lessons
                .filter((l) => state.lessons[l.day]?.done)
                .sort((a, b) => (state.lessons[a.day]?.due ?? 0) - (state.lessons[b.day]?.due ?? 0));
              if (!items.length) {
                return (
                  <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
                    Chưa có bài nào trong lịch ôn. Hãy hoàn thành ít nhất 1 bài trong mục 27 Bài học!
                  </p>
                );
              }
              const now = Date.now();
              return (
                <div className="pk-lesson-list">
                  {items.map((l) => {
                    const isDue = (state.lessons[l.day]?.due ?? 0) <= now;
                    return (
                      <button
                        key={l.day}
                        type="button"
                        className="pk-lesson-item"
                        onClick={() => navigate(`${POKER_BASE_PATH}/review/${l.day}`)}
                      >
                        <span className="pk-day-chip">{dayTag(l.day)}</span>
                        <span>{l.title}</span>
                        <span className={`os-badge ${isDue ? 'ok' : 'neutral'}`}>
                          {isDue ? 'Đến hạn' : fmtDate(state.lessons[l.day].due)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </section>
        )
      )}

      {/* 5. BOT TABLE SIMULATOR */}
      {page === 'table' && (
        <PokerTableView
          onHandFinished={() =>
            updateState((prev) => ({
              ...prev,
              played: prev.played + 1,
            }))
          }
          onSaveHandReview={(item) =>
            updateState((prev) => ({
              ...prev,
              hands: [{ id: uid(), ...item }, ...prev.hands],
            }))
          }
        />
      )}

      {/* 6. MTT SPOTS TRAINER */}
      {page === 'spots' && (() => {
        const [type, title, context, hole, board, question, choices] = Spots[spotId];
        const selected = state.spots[spotId]?.choice;
        const order = spotId % 3 === 0 ? [1, 0, 2] : spotId % 3 === 1 ? [2, 1, 0] : [0, 2, 1];

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="pk-pills">
              {spotTypes.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={t === spotTab ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  onClick={() => {
                    setSpotTab(t);
                    const firstIdx = Spots.findIndex((s) => s[0] === t);
                    if (firstIdx >= 0) setSpotId(firstIdx);
                  }}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="os-grid-2">
              <section className="os-card">
                <h3 className="os-card-title" style={{ marginBottom: 10 }}>
                  {type}
                </h3>
                <div className="pk-lesson-list">
                  {Spots.map((s, idx) =>
                    s[0] === type ? (
                      <button
                        key={idx}
                        type="button"
                        className={`pk-lesson-item ${idx === spotId ? 'active' : ''}`}
                        style={{ gridTemplateColumns: '1fr auto' }}
                        onClick={() => setSpotId(idx)}
                      >
                        <span>{s[1]}</span>
                        <span className={`os-badge ${state.spots[idx]?.choice === 0 ? 'ok' : 'neutral'}`}>
                          {state.spots[idx]?.choice === 0
                            ? 'Đã chuẩn'
                            : state.spots[idx]?.choice != null
                              ? 'Cần xem lại'
                              : 'Luyện'}
                        </span>
                      </button>
                    ) : null
                  )}
                </div>
              </section>

              <section className="os-card">
                <span className="os-badge brand">{context}</span>
                <h3 style={{ margin: '10px 0 6px', fontSize: 18 }}>{title}</h3>

                <div className="pk-spot-cards">
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 5 }}>Bài của bạn</div>
                    <CardRow cards={parseInputCards(hole)} />
                  </div>
                  {board && (
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 5 }}>Board</div>
                      <CardRow cards={parseInputCards(board)} />
                    </div>
                  )}
                </div>

                <p style={{ margin: '10px 0 12px', fontSize: 14, color: 'var(--text-2)' }}>{question}</p>

                <div className="pk-choices">
                  {order.map((choiceIdx) => (
                    <button
                      key={choiceIdx}
                      type="button"
                      className={`pk-choice-btn ${selected === choiceIdx ? 'chosen' : ''}`}
                      disabled={selected != null}
                      onClick={() => {
                        updateState((prev) => {
                          let next: PokerUserState = {
                            ...prev,
                            spots: {
                              ...prev.spots,
                              [spotId]: {
                                choice: choiceIdx,
                                attempts: (prev.spots[spotId]?.attempts ?? 0) + 1,
                              },
                            },
                          };
                          if (choiceIdx !== 0) {
                            next = addLeakToState(
                              next,
                              `spot-${spotId}`,
                              `${type} · ${title}`,
                              choices[choiceIdx][1]
                            );
                          }
                          return next;
                        });
                      }}
                    >
                      {choices[choiceIdx][0]}
                    </button>
                  ))}
                </div>

                {selected != null && (
                  <div className={`pk-feedback ${selected === 0 ? 'ok' : 'bad'}`}>
                    <strong style={{ color: selected === 0 ? 'var(--ok-fg)' : 'var(--danger-fg)' }}>
                      {selected === 0 ? 'Phù hợp với giả định' : 'Có phương án tốt hơn'}
                    </strong>
                    <p style={{ margin: '6px 0 0' }}>{choices[selected][1]}</p>
                    {selected !== 0 && (
                      <p style={{ margin: '6px 0 0' }}>
                        <strong>{choices[0][0]}</strong> · {choices[0][1]}
                      </p>
                    )}
                    <div style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            spots: {
                              ...prev.spots,
                              [spotId]: { ...prev.spots[spotId], choice: undefined },
                            },
                          }))
                        }
                      >
                        <RotateCcw size={13.5} /> Thử lại
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        );
      })()}

      {/* 7. JOURNAL (LEAKS / HAND REVIEWS / OPPONENT NOTES) */}
      {page === 'journal' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="pk-pills">
            {(['leaks', 'hands', 'notes'] as JournalKey[]).map((k) => (
              <button
                key={k}
                type="button"
                className={activeJournalTab === k ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                onClick={() => {
                  clearJournalForm();
                  navigate(`${POKER_BASE_PATH}/journal/${k}`);
                }}
              >
                {JOURNAL_LABELS[k]} ({state[k].length})
              </button>
            ))}
          </div>

          <div className="os-grid-2">
            <section className="os-card">
              <h3 className="os-card-title" style={{ marginBottom: 12 }}>
                {editId ? 'Sửa mục đã lưu' : `Thêm ${JOURNAL_LABELS[activeJournalTab]}`}
              </h3>
              <form
                style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = jTitle.trim();
                  const text = jText.trim();
                  if (!title || !text) return;
                  updateState((prev) => {
                    const list = prev[activeJournalTab];
                    if (editId) {
                      return {
                        ...prev,
                        [activeJournalTab]: list.map((item) =>
                          item.id === editId
                            ? {
                                ...item,
                                title,
                                text,
                                position: jPos.trim() || undefined,
                                stack: jStack.trim() || undefined,
                                board: jBoard.trim() || undefined,
                                profile: jProfile.trim() || undefined,
                              }
                            : item
                        ),
                      };
                    }
                    const fresh: JournalItem = {
                      id: uid(),
                      title,
                      text,
                      position: jPos.trim() || undefined,
                      stack: jStack.trim() || undefined,
                      board: jBoard.trim() || undefined,
                      profile: jProfile.trim() || undefined,
                      resolved: false,
                      count: 1,
                    };
                    return { ...prev, [activeJournalTab]: [fresh, ...list] };
                  });
                  pushToast({ title: editId ? 'Đã cập nhật mục nhật ký' : 'Đã lưu vào Nhật ký Poker' });
                  clearJournalForm();
                }}
              >
                <label className="pk-field">
                  {activeJournalTab === 'notes'
                    ? 'Tên đối thủ'
                    : activeJournalTab === 'leaks'
                      ? 'Lỗi cần sửa'
                      : 'Tên hand'}
                  <input
                    className="pk-input"
                    maxLength={160}
                    value={jTitle}
                    onChange={(e) => setJTitle(e.target.value)}
                    required
                  />
                </label>

                {activeJournalTab === 'hands' && (
                  <div className="pk-form-grid">
                    <label className="pk-field">
                      Vị trí
                      <input className="pk-input" value={jPos} onChange={(e) => setJPos(e.target.value)} />
                    </label>
                    <label className="pk-field">
                      Stack và blind
                      <input className="pk-input" value={jStack} onChange={(e) => setJStack(e.target.value)} />
                    </label>
                    <label className="pk-field" style={{ gridColumn: '1 / -1' }}>
                      Bài riêng và board
                      <input className="pk-input" value={jBoard} onChange={(e) => setJBoard(e.target.value)} />
                    </label>
                  </div>
                )}

                {activeJournalTab === 'notes' && (
                  <label className="pk-field">
                    Phong cách hoặc bối cảnh
                    <input className="pk-input" value={jProfile} onChange={(e) => setJProfile(e.target.value)} />
                  </label>
                )}

                <label className="pk-field">
                  {activeJournalTab === 'leaks'
                    ? 'Tình huống và cách sửa'
                    : activeJournalTab === 'hands'
                      ? 'Diễn biến, quyết định và kết quả'
                      : 'Hành động và bằng chứng'}
                  <textarea
                    className="pk-textarea"
                    rows={5}
                    maxLength={10000}
                    value={jText}
                    onChange={(e) => setJText(e.target.value)}
                    required
                  />
                </label>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Save size={14} /> Lưu mục
                  </button>
                  {editId && (
                    <button type="button" className="btn btn-sm" onClick={clearJournalForm}>
                      Hủy sửa
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="os-card">
              <h3 className="os-card-title" style={{ marginBottom: 12 }}>
                {JOURNAL_LABELS[activeJournalTab]}
              </h3>
              {state[activeJournalTab].length === 0 ? (
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
                  Chưa có mục nào được lưu.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {state[activeJournalTab].map((item) => (
                    <article
                      key={item.id}
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: 14 }}>{item.title}</strong>
                        {activeJournalTab === 'leaks' && (
                          <span className={`os-badge ${item.resolved ? 'ok' : 'warn'}`}>
                            {item.resolved ? 'Đã xử lý' : `Đang theo dõi${(item.count ?? 1) > 1 ? ` · ${item.count} lần` : ''}`}
                          </span>
                        )}
                      </div>
                      {[item.position, item.stack, item.board, item.profile].filter(Boolean).map((meta, i) => (
                        <div key={i} style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                          {meta}
                        </div>
                      ))}
                      <p style={{ margin: '8px 0 10px', fontSize: 13, whiteSpace: 'pre-wrap' }}>{item.text}</p>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-sm" onClick={() => startEditJournal(item)}>
                          Sửa
                        </button>
                        {activeJournalTab === 'leaks' && (
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() =>
                              updateState((prev) => ({
                                ...prev,
                                leaks: prev.leaks.map((l) =>
                                  l.id === item.id ? { ...l, resolved: !l.resolved } : l
                                ),
                              }))
                            }
                          >
                            {item.resolved ? 'Theo dõi lại' : 'Đánh dấu đã xử lý'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger-fg)' }}
                          onClick={() => {
                            const removedItem = item;
                            const targetTab = activeJournalTab;
                            updateState((prev) => ({
                              ...prev,
                              [targetTab]: prev[targetTab].filter((x) => x.id !== removedItem.id),
                            }));
                            if (editId === removedItem.id) clearJournalForm();
                            pushToast({
                              title: 'Đã xóa mục khỏi nhật ký Poker',
                              description: removedItem.title,
                              actionLabel: 'Hoàn tác',
                              onAction: () =>
                                updateState((prev) => ({
                                  ...prev,
                                  [targetTab]: [removedItem, ...prev[targetTab]],
                                })),
                            });
                          }}
                        >
                          <Trash2 size={13} /> Xóa
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 8. CALCULATOR */}
      {page === 'calc' && <PokerCalcView />}
    </div>
  );
};
