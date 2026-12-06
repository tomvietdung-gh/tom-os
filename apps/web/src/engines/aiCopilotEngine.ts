import {
  formatVnd,
  todayIso,
  uid,
  type AiChatMessage,
  type AiProposalItem,
  type ComputedWealthMetrics,
  type TodaySignalItem,
  type TomOSDataSnapshot,
} from '@tom-os/db';

function parseVietnameseAmount(rawNum: string, unit: string): number {
  const normalized = Number(rawNum.replace(',', '.'));
  if (!Number.isFinite(normalized) || normalized <= 0) return 0;
  const u = unit.toLowerCase().trim();
  if (u === 'tỷ' || u === 'ty') return Math.round(normalized * 1_000_000_000);
  if (u === 'triệu' || u === 'trieu' || u === 'tr' || u === 'củ' || u === 'm') {
    return Math.round(normalized * 1_000_000);
  }
  if (u === 'k' || u === 'nghìn' || u === 'ngàn') return Math.round(normalized * 1_000);
  return Math.round(normalized);
}

function detectTargetDate(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('ngày mai') || /\bmai\b/.test(lower)) return todayIso(1);
  if (lower.includes('ngày kia') || lower.includes('ngày mốt')) return todayIso(2);
  if (lower.includes('tuần sau')) return todayIso(7);
  return todayIso(0);
}

export function extractNaturalLanguageProposals(prompt: string): AiProposalItem[] {
  const proposals: AiProposalItem[] = [];
  const clauses = prompt
    .split(/(?:\s+và\s+|\s*;\s*|\s*,\s*(?=(?:nhắc|thêm|tạo|lịch|ghi chú|chi|tiêu|thu|nhận|đầu tư)))/i)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    const lower = clause.toLowerCase();

    // 1. Financial Transaction Detection (Income / Expense / Invest)
    const txMatch = clause.match(
      /\b(chi|tiêu|mua|trả|mời|thu|nhận|lương|thưởng|đầu tư|tích sản)\s+(\d+(?:[.,]\d+)?)\s*(tỷ|ty|triệu|trieu|tr|củ|m|k|nghìn|ngàn|đ|vnd)?\s*(.*)/i
    );
    if (txMatch) {
      const verb = txMatch[1].toLowerCase();
      const amount = parseVietnameseAmount(txMatch[2], txMatch[3] || 'k');
      const desc = (txMatch[4] || '').trim() || 'Giao dịch ghi nhanh qua AI';
      if (amount > 0) {
        const txType: 'income' | 'expense' | 'invest' =
          verb === 'thu' || verb === 'nhận' || verb === 'lương' || verb === 'thưởng'
            ? 'income'
            : verb === 'đầu tư' || verb === 'tích sản'
              ? 'invest'
              : 'expense';

        const category =
          txType === 'income'
            ? lower.includes('dự án') || lower.includes('saas')
              ? 'Side-Project / SaaS'
              : 'Thu nhập & Deal'
            : txType === 'invest'
              ? 'Tích sản Định kỳ (DCA)'
              : lower.includes('cà phê') || lower.includes('đối tác') || lower.includes('mời')
                ? 'Quan hệ & Đối tác'
                : lower.includes('ai') || lower.includes('sách') || lower.includes('cloud')
                  ? 'Đầu tư Bản thân & AI'
                  : 'Thiết yếu & Gia đình';

        proposals.push({
          id: uid('prop'),
          label:
            txType === 'income'
              ? 'Ghi nhận Khoản Thu'
              : txType === 'invest'
                ? 'Ghi nhận Tích Sản'
                : 'Ghi nhận Khoản Chi',
          targetApp: 'Tom Wealth',
          summary: `${txType === 'income' ? '+' : '-'}${formatVnd(amount)} · ${desc} (${category})`,
          status: 'pending',
          payload: {
            type: 'add_transaction',
            txType,
            amountVnd: amount,
            category,
            title: desc.charAt(0).toUpperCase() + desc.slice(1),
            date: detectTargetDate(clause),
          },
        });
        continue;
      }
    }

    // 2. Schedule / Calendar Block Detection
    const calMatch = clause.match(
      /(?:xếp lịch|đặt lịch|lịch họp|lịch)\s+(?:lúc\s*)?(\d{1,2})[:h](\d{2})?\s*(?:-\s*(\d{1,2})[:h](\d{2})?)?\s*(.+)/i
    );
    if (calMatch) {
      const sh = String(Number(calMatch[1])).padStart(2, '0');
      const sm = calMatch[2] ? calMatch[2] : '00';
      const eh = calMatch[3]
        ? String(Number(calMatch[3])).padStart(2, '0')
        : String(Math.min(23, Number(calMatch[1]) + 1)).padStart(2, '0');
      const em = calMatch[4] ? calMatch[4] : sm;
      const title = calMatch[5].trim();
      const date = detectTargetDate(clause);
      proposals.push({
        id: uid('prop'),
        label: 'Xếp khung giờ Time-blocking',
        targetApp: 'Tom Compass · Lịch',
        summary: `${date} · ${sh}:${sm}–${eh}:${em} · ${title}`,
        status: 'pending',
        payload: {
          type: 'schedule_block',
          title,
          date,
          startTime: `${sh}:${sm}`,
          endTime: `${eh}:${em}`,
          category: lower.includes('họp') ? 'meeting' : 'deep_work',
        },
      });
      continue;
    }

    // 3. Knowledge Note Detection
    const noteMatch = clause.match(/(?:ghi chú|lưu ý tưởng|lưu vào brain|đúc kết)\s*[:\-]?\s*(.+)/i);
    if (noteMatch && noteMatch[1].trim().length > 4) {
      const rawNote = noteMatch[1].trim();
      proposals.push({
        id: uid('prop'),
        label: 'Lưu vào Kho tri thức Tom Brain',
        targetApp: 'Tom Brain',
        summary: rawNote,
        status: 'pending',
        payload: {
          type: 'save_note',
          title: rawNote.length > 56 ? `${rawNote.slice(0, 56)}…` : rawNote,
          space: 'product-ai',
          summary: 'Ghi chú nhanh qua Quân sư AI (Cmd+J)',
          content: `## Ghi chú nhanh\n${rawNote}`,
          tags: ['Quick Capture', 'AI'],
        },
      });
      continue;
    }

    // 4. Task / Reminder Detection
    const taskMatch = clause.match(
      /(?:nhắc(?:\s+mình|\s+tôi)?|thêm việc|tạo task|thêm task|việc cần làm|cần làm)\s*(?:ngày mai|mai|hôm nay|tuần sau)?\s*[:\-]?\s*(.+)/i
    );
    if (taskMatch && taskMatch[1].trim().length > 3) {
      const cleanTitle = taskMatch[1]
        .replace(/^(?:ngày mai|mai|hôm nay)\s+/i, '')
        .trim();
      const dueDate = detectTargetDate(clause);
      proposals.push({
        id: uid('prop'),
        label: 'Tạo Việc Đòn Bẩy Mới',
        targetApp: 'Tom Compass',
        summary: `${cleanTitle} (Hạn: ${dueDate})`,
        status: 'pending',
        payload: {
          type: 'create_task',
          title: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
          leverageTier: 'high_leverage',
          domain: 'compass',
          dueDate,
          pinnedToday: dueDate === todayIso(0),
        },
      });
    }
  }

  return proposals;
}

export async function generateCopilotResponse(params: {
  prompt: string;
  data: TomOSDataSnapshot;
  signals: TodaySignalItem[];
  wealthMetrics: ComputedWealthMetrics;
  activeRoute?: string;
  activeNoteTitle?: string;
  activeNoteSummary?: string;
}): Promise<AiChatMessage> {
  const { prompt, data, signals, wealthMetrics, activeRoute, activeNoteTitle, activeNoteSummary } = params;
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const proposals = extractNaturalLanguageProposals(prompt);

  // Try Cloud LLM Endpoint if configured on Vercel, while preserving extracted deterministic proposals
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        context: {
          owner: data.profile.displayName,
          signalsCount: signals.length,
          topSignals: signals.slice(0, 4).map((s) => s.title),
          freedomProgressPct: wealthMetrics.freedomProgressPct,
          savingsRatePct: wealthMetrics.savingsRatePct,
          goalsCount: data.goals.length,
          activeRoute: activeRoute || '/home',
          activeNote: activeNoteTitle
            ? { title: activeNoteTitle, summary: activeNoteSummary || '' }
            : undefined,
        },
      }),
    });
    if (res.ok) {
      const cloudJson = (await res.json()) as { live?: boolean; reply?: string };
      if (cloudJson.live && cloudJson.reply) {
        return {
          id: uid('ai'),
          role: 'assistant',
          timestamp: nowStr,
          thinkingSteps: [
            { label: 'Đọc ngữ cảnh Mục tiêu, Tài sản & Tín hiệu hôm nay', source: 'Tom OS Core' },
            { label: 'Phân tích chiến lược qua Cloud LLM API', source: 'Tom Copilot Live' },
          ],
          text: cloudJson.reply,
          sources: ['Tom Hub', 'Tom Compass', 'Tom Wealth', 'Cloud AI'],
          proposals: proposals.length > 0 ? proposals : undefined,
        };
      }
    }
  } catch {
    // Offline / local Vite dev mode: seamlessly use built-in Strategic Intelligence Engine
  }

  // 1. If Natural Language Action Proposals were parsed!
  if (proposals.length > 0) {
    return {
      id: uid('ai'),
      role: 'assistant',
      timestamp: nowStr,
      thinkingSteps: [
        { label: 'Bóc tách ý định ngôn ngữ tự nhiên tiếng Việt', source: 'MCP Intent Parser' },
        {
          label: `Chuẩn bị ${proposals.length} thẻ hành động an toàn chờ xác nhận`,
          source: proposals.map((p) => p.targetApp).join(' · '),
        },
      ],
      text: `Mình đã bóc tách yêu cầu của **${data.profile.displayName}** thành **${proposals.length} hành động chuẩn hóa** dưới đây. Bạn kiểm tra nhanh và bấm **Xác nhận** để ghi thẳng vào hệ thống nhé:`,
      sources: Array.from(new Set(proposals.map((p) => p.targetApp))),
      proposals,
      followUps: [
        'Hôm nay tôi nên ưu tiên 3 việc gì nhất?',
        'Phân tích bức tranh tài sản & dòng tiền tháng này',
      ],
    };
  }

  const q = prompt.toLowerCase();

  // 2. Financial / Wealth / Ventures Strategic Analysis
  if (
    q.includes('tài sản') ||
    q.includes('tài chính') ||
    q.includes('dòng tiền') ||
    q.includes('đầu tư') ||
    q.includes('kiếm tiền') ||
    q.includes('net worth')
  ) {
    const topVenture = [...data.ventures].sort(
      (a, b) => b.monthlyRevenueVnd - a.monthlyRevenueVnd
    )[0];
    const hourlyRoi = topVenture
      ? Math.round(
          (topVenture.monthlyRevenueVnd - topVenture.monthlyCostVnd) /
            Math.max(1, topVenture.hoursInvested)
        )
      : 0;

    return {
      id: uid('ai'),
      role: 'assistant',
      timestamp: nowStr,
      thinkingSteps: [
        { label: 'Tổng hợp tài sản ròng, thanh khoản & tỷ lệ tích sản', source: 'Tom Wealth' },
        { label: 'Đo lường hiệu suất ROI trên giờ làm việc của các dự án', source: 'Tom Ventures' },
      ],
      text: `Báo cáo nhanh sức khỏe tài chính & đòn bẩy kiếm tiền của **${data.profile.displayName}**:\n\n- **Tiến độ Tự do Tài chính:** Đạt **${wealthMetrics.freedomProgressPct}%** cột mốc mục tiêu (Quỹ thanh khoản đủ **${wealthMetrics.runwayMonths} tháng** an tâm tuyệt đối).\n- **Kỷ luật dòng tiền kỳ này:** Tỷ lệ tiết kiệm & tái đầu tư đạt **${wealthMetrics.savingsRatePct}%** (Thu **${formatVnd(wealthMetrics.monthIncomeVnd, true)}** · Chi **${formatVnd(wealthMetrics.monthExpenseVnd, true)}**).\n- **Mỏ vàng hiệu suất cao nhất hiện tại:** Dự án **${topVenture?.name ?? 'Chưa có'}** đang mang lại dòng tiền ròng **${formatVnd(wealthMetrics.venturesMonthlyNetVnd, true)}/tháng** (~**${formatVnd(hourlyRoi)}/giờ** đầu tư).\n\n> **Khuyến nghị Quân sư:** Hãy ưu tiên bảo vệ khung giờ sáng cho việc nhân rộng dự án có ROI cao nhất và duy trì giải ngân DCA đúng kỷ luật.`,
      sources: ['Tom Wealth · Net Worth', 'Tom Ventures · ROI Lab'],
      followUps: [
        'Mục tiêu OKR Quý này tiến độ thế nào?',
        'Hôm nay tôi nên ưu tiên 3 việc gì nhất?',
      ],
    };
  }

  // 3. Goals / OKRs Review
  if (q.includes('mục tiêu') || q.includes('okr') || q.includes('quý') || q.includes('compass')) {
    const summaries = data.goals.map((g) => {
      const avg =
        g.keyResults.length > 0
          ? Math.round(
              g.keyResults.reduce(
                (s, kr) => s + Math.min(100, (kr.current / Math.max(1, kr.target)) * 100),
                0
              ) / g.keyResults.length
            )
          : 0;
      return `- **[${g.period}] ${g.title}:** Đạt **${avg}%** (${g.status === 'on_track' ? 'Đúng hướng' : 'Cần tập trung thêm'})`;
    });

    return {
      id: uid('ai'),
      role: 'assistant',
      timestamp: nowStr,
      thinkingSteps: [
        { label: `Quét ${data.goals.length} Mục tiêu & các chỉ số Key Results`, source: 'Tom Compass' },
      ],
      text: `Toàn cảnh la bàn mục tiêu **Tom Compass** của bạn:\n\n${summaries.join('\n')}\n\nBạn muốn mình tạo ngay 1 đầu việc đòn bẩy cao để thúc đẩy mục tiêu đang cần chú ý không?`,
      sources: ['Tom Compass · OKRs'],
      followUps: [
        'Thêm việc hoàn thiện cổng thanh toán cho dự án AI ngày mai',
        'Ai trong mạng lưới quan hệ tôi nên kết nối tuần này?',
      ],
    };
  }

  // 4. Relationships / Tom Circle CRM
  if (q.includes('quan hệ') || q.includes('hỏi thăm') || q.includes('kết nối') || q.includes('circle')) {
    const contactSignals = signals.filter((s) => s.sourceApp === 'Tom Circle');
    const lines =
      contactSignals.length > 0
        ? contactSignals.map((s) => `- **${s.title}:** ${s.subtitle}`)
        : ['- Tất cả các mối quan hệ trọng yếu trong Tom Circle đều đang giữ nhịp ấm áp!'];
    return {
      id: uid('ai'),
      role: 'assistant',
      timestamp: nowStr,
      thinkingSteps: [{ label: 'Kiểm tra chu kỳ kết nối & lời hứa đang mở', source: 'Tom Circle CRM' }],
      text: `Gợi ý chăm sóc **Mạng lưới Quan hệ Chất lượng cao (Tom Circle)**:\n\n${lines.join('\n')}`,
      sources: ['Tom Life · Tom Circle CRM'],
      followUps: ['Hôm nay tôi nên ưu tiên 3 việc gì nhất?'],
    };
  }

  // 5. Default / Today Priority Briefing
  const topSignals = signals.slice(0, 4);
  const bulletLines = topSignals.map(
    (s, idx) => `${idx + 1}. **[${s.sourceApp}] ${s.title}** — *${s.subtitle}*`
  );

  return {
    id: uid('ai'),
    role: 'assistant',
    timestamp: nowStr,
    thinkingSteps: [
      { label: 'Chạy thuật toán xếp hạng tín hiệu từ cả 5 phân hệ', source: 'Signal Ranking Engine' },
      { label: 'Đối chiếu lịch Time-blocking & mức năng lượng hôm nay', source: 'Tom Hub · Compass' },
    ],
    text: `Chào **${data.profile.displayName}**, dựa trên toàn bộ mục tiêu, dòng tiền và nhịp sinh học hiện tại, đây là **${topSignals.length} trọng tâm đòn bẩy cao nhất hôm nay**:\n\n${bulletLines.join('\n')}\n\nBạn cũng có thể gõ nhanh kiểu: *"Chi 150k ăn trưa cùng đối tác và nhắc mai gửi proposal"* để mình tự động ghi sổ giúp bạn!`,
    sources: ['Tom Hub', 'Tom Compass', 'Tom Wealth', 'Tom Circle'],
    followUps: [
      'Phân tích bức tranh tài sản & dòng tiền tháng này',
      'Mục tiêu OKR Quý này tiến độ thế nào?',
      'Ai trong mạng lưới quan hệ tôi nên kết nối tuần này?',
    ],
  };
}
