# Tom's OS — Personal Life Operating System & Native App Platform

> **Hệ điều hành Cuộc đời & Nền tảng Ứng dụng Cá nhân "Để Đời"** dành riêng cho **Tom (Nguyễn Việt Dũng)** — hợp nhất quản trị **Thành công · Tài sản · Hạnh phúc · Trí tuệ · Quan hệ** và cung cấp chuẩn **`@tom-os/app-kit`** để mọi ứng dụng tự xây dựng bằng AI đều chạy liền mạch trong một trải nghiệm duy nhất.

---

## ✨ Điểm nổi bật cốt lõi

1. **5 Không gian Đời sống Toàn diện + Trạm phóng Ứng dụng (`Alt + 1..5`)**
   - **`Tom Hub` (`/home`, `Alt+1`):** Trạm điều hành mỗi ngày — Nghi thức Khởi động sáng & Phản tư tối, Bộ máy xếp hạng Tín hiệu Ưu tiên (1 nguồn duy nhất), Top Việc Đòn Bẩy và Lịch Time-blocking.
   - **`Tom Compass` (`/compass`, `Alt+2`):** Kim chỉ nam North Star, Mục tiêu OKRs theo Quý, Bảng thực thi Việc Đòn Bẩy Cao, Lịch Time-blocking (xuất `.ics`) và Nhật ký Quyết định lớn.
   - **`Tom Wealth & Ventures` (`/wealth`, `Alt+3`):** Tổng tài sản ròng (Net Worth), Cột mốc Tự do Tài chính, Đa nguồn thu & Tỷ lệ tích sản, Danh mục Đầu tư và Phòng thí nghiệm Dự án Kiếm tiền (đo lường **ROI `₫/giờ`**).
   - **`Tom Vitality & Circle` (`/life`, `Alt+4`):** Quản trị Năng lượng & Giấc ngủ, Ma trận Thói quen 7 ngày không áp lực độc hại, Nhật ký Hạnh phúc (Memory Lane), Life Bucket List và **Personal CRM (`Tom Circle`)**.
   - **`Tom Brain & Copilot` (`/brain` & `/assistant`, `Alt+5`):** 5 Không gian Tri thức chuẩn biên tập đọc sâu (`74ch` + Mục lục nổi), Kho Playbooks/Prompts và **Quân sư AI Toàn năng (`Cmd+J`)** tự bóc tách 1 câu tiếng Việt tự nhiên thành nhiều thẻ hành động thực thi ngay.
   - **`Tom App Studio` (`/apps`):** Nền tảng mở rộng 3 mức độ (*Mức 1 Quick Link* · *Mức 2 Embedded Bridge SDK* · *Mức 3 Native In-Repo Package*) kèm chế độ chia sẻ **Guest Sandbox cô lập (`/s/:appSlug`)**.

2. **Thẩm mỹ Quiet Hub + 4 Chủ đề Cảm xúc & Chế độ Bảo mật Văn phòng (`Alt + P`)**
   - 4 chủ đề chuyển đổi mượt mà kèm hiệu ứng Radial Bloom: **Light Crisp** · **Dark Obsidian** · **Warm Sunset** · **Deep Forest**.
   - Nhấn **`Alt + P`** (hoặc biểu tượng con mắt trên Topbar) để lập tức làm mờ toàn bộ số dư tài sản & thu nhập thành `•••••• ₫` khi ngồi làm việc nơi đông người.

3. **Kiến trúc Dữ liệu "Bất Tử": Local-First `0ms` + PostgreSQL Sync + Zero Lock-in Backup**
   - Mọi thao tác đọc/ghi phản hồi tức thì `0ms` qua IndexedDB + Local Store, hỗ trợ đồng bộ PostgreSQL (Drizzle ORM) qua `/api/sync` và xuất trọn bộ dữ liệu cuộc đời ra **`.json` / `.md`** trong 1 chạm tại `/settings`.

---

## 🚀 Chạy trên máy cá nhân

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5180`.

## 🛠️ Tạo mới 1 Native App trong 5 giây

```bash
npm run create-tom-app my-new-tool "Tên Ứng Dụng Mới"
```

Hệ thống tự động sinh package chuẩn tại `packages/apps/my-new-tool/src/manifest.tsx` và tự động gắn vào route `/apps/run/my-new-tool` cũng như link chia sẻ khách mời `/s/my-new-tool` mà không cần sửa bất kỳ tệp lõi nào!

## 🤖 Cài đặt AI Skill `tom-os-app-builder` (Cho Antigravity / Claude Code / Codex)

```powershell
powershell -ExecutionPolicy Bypass -File .\skills\tom-os-app-builder\install.ps1
```

## 📦 Cấu trúc Monorepo

- `apps/web` — Ứng dụng chính Tom's OS (`AppShell`, `GuestShell`, `Tom Hub`, `App Studio`, `Cmd+K`, `Cmd+J AI Copilot`).
- `packages/ui` (`@tom-os/ui`) — Hệ thống Design Tokens 4 chủ đề, Typography 8 bậc và UI Components.
- `packages/db` (`@tom-os/db`) — Drizzle PostgreSQL Schema, Signal Ranking Engine, Local-First Store & Vault Backup.
- `packages/app-kit` (`@tom-os/app-kit`) — SDK `defineTomApp` cho Native Apps.
- `packages/bridge-sdk` (`@tom-os/bridge`) — PostMessage RPC SDK nhúng không viền các Web App độc lập trên Vercel.
- `packages/apps/*` — Toàn bộ các ứng dụng Native (`tom-compass`, `tom-wealth`, `tom-life`, `tom-brain` + các mini-app mở rộng).
- `api/*` — Các hàm Serverless sẵn sàng triển khai trên Vercel.

## Automation Center — nền tảng điều phối (v0.1)

Mở **App Studio → Automation Center**. Runtime riêng chạy trên máy sản xuất, với queue bền vững, lịch chạy read-only, nhật ký, phê duyệt theo hash và Telegram tùy chọn. Không tự đăng hoặc sửa nội dung đã duyệt. Xem [hướng dẫn setup và roadmap](automation/README.md).
