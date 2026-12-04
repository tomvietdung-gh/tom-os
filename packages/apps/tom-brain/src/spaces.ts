import type { LucideIcon } from 'lucide-react';
import { BookOpen, Briefcase, Layers, Sparkles, Terminal } from 'lucide-react';
import type { KnowledgeSpace } from '@tom-os/db';

export interface KnowledgeSpaceMeta {
  id: KnowledgeSpace;
  label: string;
  shortLabel: string;
  route: string;
  description: string;
  icon: LucideIcon;
  catIndex: number;
  starterTemplate: string;
}

export const KNOWLEDGE_SPACES: KnowledgeSpaceMeta[] = [
  {
    id: 'playbooks',
    label: 'Playbooks cá nhân',
    shortLabel: 'Playbooks',
    route: '/brain/space/playbooks',
    description: 'Quy trình thực chiến, checklist ra mắt sản phẩm & công thức lặp lại thành công.',
    icon: Layers,
    catIndex: 0,
    starterTemplate: `## 1. Bối cảnh & Bài toán cần giải quyết
- Khi nào áp dụng quy trình này?
- Dấu hiệu nhận biết cơ hội đòn bẩy cao:

## 2. Các bước thực thi chuẩn hóa
1. Bước 1: Xác định kết quả cốt lõi cần đạt.
2. Bước 2: Đóng gói MVP và kiểm chứng thực tế.
3. Bước 3: Đo lường phản hồi và tối ưu hóa.

## 3. Tiêu chí đánh giá thành công
> Ghi nhớ nguyên tắc cốt lõi giúp tiết kiệm 80% thời gian.`,
  },
  {
    id: 'product-ai',
    label: 'Product & AI',
    shortLabel: 'Product & AI',
    route: '/brain/space/product-ai',
    description: 'Kiến trúc hệ thống, tư duy thiết kế UX tinh gọn & đòn bẩy AI Agent.',
    icon: Sparkles,
    catIndex: 1,
    starterTemplate: `## 1. Luận điểm Sản phẩm & Trải nghiệm cốt lõi
- Giá trị Aha Moment cho người dùng trong 30 giây đầu tiên:
- Cách giảm ma sát nhận thức (Cognitive Friction):

## 2. Kiến trúc & Đòn bẩy AI
- Mô hình phối hợp dữ liệu và tự động hóa:
- Các ràng buộc kỹ thuật cần giữ kỷ luật:

## 3. Bài học rút ra cho hệ sinh thái Tom's OS
- Ứng dụng trực tiếp vào dự án tiếp theo:`,
  },
  {
    id: 'wealth-biz',
    label: 'Tài chính & Kinh doanh',
    shortLabel: 'Tài chính & KD',
    route: '/brain/space/wealth-biz',
    description: 'Triết lý phân bổ tài sản, lãi kép dài hạn & mô hình doanh thu số bền vững.',
    icon: Briefcase,
    catIndex: 2,
    starterTemplate: `## 1. Nguyên lý Vốn & Biên an toàn
- Luận điểm đầu tư / kinh doanh cốt lõi:
- Rủi ro bất đối xứng và cách bảo vệ phần gốc:

## 2. Cơ chế Dòng tiền & Lãi kép
- Nguồn tạo dòng tiền định kỳ:
- Quy tắc tái phân bổ kỷ luật:

## 3. Quy tắc hành động khi thị trường biến động
> Giữ tâm trí tĩnh tại, quyết định dựa trên dữ liệu thay vì cảm xúc.`,
  },
  {
    id: 'books',
    label: 'Đúc kết Sách',
    shortLabel: 'Đúc kết Sách',
    route: '/brain/space/books',
    description: 'Tinh hoa tư tưởng từ những cuốn sách gối đầu giường chuyển hóa thành hành động.',
    icon: BookOpen,
    catIndex: 5,
    starterTemplate: `## Tư tưởng lớn nhất thay đổi góc nhìn
> Trích dẫn hoặc ý niệm đắt giá nhất từ cuốn sách.

## 3 Bài học ứng dụng trực tiếp vào cuộc sống
- **Tư duy:** Thay đổi cách đặt câu hỏi mỗi ngày.
- **Sự nghiệp & Tài sản:** Nơi đặt đòn bẩy dài hạn.
- **Năng lượng & Hạnh phúc:** Duy trì sự hiện diện trọn vẹn.

## Hành động cam kết thực hiện ngay
1. Hành động cụ thể số 1 trong tuần này.`,
  },
  {
    id: 'prompts',
    label: 'Kho Prompt AI',
    shortLabel: 'Kho Prompt AI',
    route: '/brain/space/prompts',
    description: 'Master Prompts chuẩn C-Level, khung phản biện chiến lược & Workflow tự động hóa.',
    icon: Terminal,
    catIndex: 3,
    starterTemplate: `## Mục đích sử dụng Prompt
Dùng khi cần phản biện chiến lược, thiết kế kiến trúc hoặc tối ưu hiệu suất thực thi.

## Cấu trúc Master Prompt
\`\`\`text
Hãy đóng vai chuyên gia cố vấn cấp cao với tư duy nguyên bản (First Principles).
Mục tiêu cần giải quyết: [Mô tả bài toán]
Ràng buộc hiện tại: [Thời gian / Nguồn lực]

Hãy phân tích 3 phương án khả thi nhất, chỉ rõ ưu/nhược điểm và đề xuất kế hoạch hành động cụ thể trong 48 giờ tới.
\`\`\``,
  },
];

export const SPACE_META_MAP: Record<KnowledgeSpace, KnowledgeSpaceMeta> = {
  playbooks: KNOWLEDGE_SPACES[0],
  'product-ai': KNOWLEDGE_SPACES[1],
  'wealth-biz': KNOWLEDGE_SPACES[2],
  books: KNOWLEDGE_SPACES[3],
  prompts: KNOWLEDGE_SPACES[4],
};

export function isKnowledgeSpace(val: string | undefined): val is KnowledgeSpace {
  return (
    val === 'playbooks' ||
    val === 'product-ai' ||
    val === 'wealth-biz' ||
    val === 'books' ||
    val === 'prompts'
  );
}

export interface MarkdownHeadingItem {
  index: number;
  level: 2 | 3;
  text: string;
}

/**
 * Extracts `##` and `###` headings outside fenced code blocks in exact DOM order
 * rendered by `<RichMarkdown />` from `@tom-os/ui`.
 */
export function extractMarkdownHeadings(content: string): MarkdownHeadingItem[] {
  const lines = content.split('\n');
  const headings: MarkdownHeadingItem[] = [];
  let inCode = false;
  let headingCounter = 0;

  for (const rawLine of lines) {
    if (rawLine.trim().startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const line = rawLine.trim();
    if (line.startsWith('## ')) {
      headings.push({
        index: headingCounter++,
        level: 2,
        text: line.slice(3).trim(),
      });
    } else if (line.startsWith('### ')) {
      headings.push({
        index: headingCounter++,
        level: 3,
        text: line.slice(4).trim(),
      });
    }
  }

  return headings;
}

/**
 * Extracts fenced code blocks (useful for 1-click copying Master Prompts).
 */
export function extractCodeBlocks(content: string): string[] {
  const lines = content.split('\n');
  const blocks: string[] = [];
  let inCode = false;
  let buf: string[] = [];

  for (const rawLine of lines) {
    if (rawLine.trim().startsWith('```')) {
      if (inCode) {
        const joined = buf.join('\n').trim();
        if (joined) blocks.push(joined);
        buf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      buf.push(rawLine);
    }
  }

  return blocks;
}

export function estimateReadMinutes(content: string): number {
  const words = content
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}
