import { formatVnd } from './seed';
import type { TomOSDataSnapshot } from './types';

export function generateMarkdownVaultReport(data: TomOSDataSnapshot): string {
  const totalAssets = data.accounts.reduce((sum, a) => sum + a.balanceVnd, 0);
  const freedomPct = Math.min(100, Math.round((totalAssets / Math.max(1, data.profile.freedomTargetVnd)) * 100));

  const lines: string[] = [
    `# TOM'S OS — BẢN SAO LƯU KHO DỮ LIỆU CUỘC ĐỜI (LIFE VAULT)`,
    ``,
    `- **Chủ sở hữu:** ${data.profile.displayName} (${data.profile.fullName})`,
    `- **Thời điểm sao lưu:** ${new Date().toLocaleString('vi-VN')}`,
    `- **Kim chỉ nam (North Star):** ${data.profile.northStar}`,
    ``,
    `---`,
    ``,
    `## 1. Mục tiêu Chiến lược & OKRs (${data.goals.length})`,
    ...data.goals.flatMap((g) => [
      `### [${g.period}] ${g.title}`,
      `- **Lý do quan trọng:** ${g.whyItMatters}`,
      ...g.keyResults.map((kr) => `  - ${kr.title}: **${kr.current} / ${kr.target} ${kr.unit}**`),
      ``,
    ]),
    `## 2. Bức tranh Tài sản & Dự án Kiếm tiền`,
    `- **Tổng tài sản ròng hiện tại:** ${formatVnd(totalAssets)} (${freedomPct}% cột mốc Tự do Tài chính ${formatVnd(data.profile.freedomTargetVnd, true)})`,
    ``,
    `### Danh sách Tài khoản Tài sản`,
    ...data.accounts.map((a) => `- **${a.name}** (${a.institution}): ${formatVnd(a.balanceVnd)} · Lợi suất ~${a.returnPct}%/năm`),
    ``,
    `### Các Dự án & Nguồn thu (Tom Ventures)`,
    ...data.ventures.map(
      (v) =>
        `- **${v.name}** [${v.stage}]: Doanh thu ${formatVnd(v.monthlyRevenueVnd)}/tháng · Đầu tư ${v.hoursInvested}h · Mốc tiếp theo: ${v.nextMilestone}`
    ),
    ``,
    `## 3. Nhật ký Quyết định Lớn (${data.decisions.length})`,
    ...data.decisions.flatMap((d) => [
      `### ${d.date} — ${d.title} (${d.domain})`,
      `- **Phương án chọn:** ${d.chosenOption}`,
      `- **Kỳ vọng:** ${d.expectedOutcome}`,
      ``,
    ]),
    `## 4. Mạng lưới Quan hệ Chất lượng cao (${data.contacts.length})`,
    ...data.contacts.map(
      (c) => `- **${c.name}** (${c.roleTitle}): Kết nối gần nhất ${c.lastConnectedDate}${c.openPromise ? ` · Lời hứa: ${c.openPromise}` : ''}`
    ),
    ``,
    `## 5. Kho Tri thức Cá nhân — Tom Brain (${data.notes.length} bài viết)`,
    ...data.notes.flatMap((n) => [
      `### ${n.title} [${n.space}]`,
      `> ${n.summary}`,
      ``,
      n.content,
      ``,
      `---`,
      ``,
    ]),
  ];

  return lines.join('\n');
}

const INTEGRATED_APP_STORAGE_KEYS = ['mtt-poker-academy-v1'] as const;

export function collectIntegratedAppStorage(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const out: Record<string, string> = {};
  for (const key of INTEGRATED_APP_STORAGE_KEYS) {
    try {
      const val = window.localStorage.getItem(key);
      if (val) out[key] = val;
    } catch {
      // Ignore storage access issues
    }
  }
  return out;
}

export function restoreIntegratedAppStorage(snapshot: TomOSDataSnapshot): number {
  if (typeof window === 'undefined' || !snapshot.appStorage) return 0;
  let restored = 0;
  for (const [key, val] of Object.entries(snapshot.appStorage)) {
    if (typeof val !== 'string') continue;
    try {
      window.localStorage.setItem(key, val);
      restored += 1;
    } catch {
      // Ignore storage access issues
    }
  }
  return restored;
}

export function downloadVaultBackup(data: TomOSDataSnapshot, format: 'json' | 'markdown') {
  const dateTag = new Date().toISOString().slice(0, 10);
  const enrichedSnapshot: TomOSDataSnapshot =
    format === 'json'
      ? {
          ...data,
          lastBackupAt: new Date().toISOString(),
          appStorage: collectIntegratedAppStorage(),
        }
      : data;
  const content =
    format === 'json'
      ? JSON.stringify(enrichedSnapshot, null, 2)
      : generateMarkdownVaultReport(data);
  const mime = format === 'json' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8';
  const ext = format === 'json' ? 'json' : 'md';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tom-os-life-vault-${dateTag}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
