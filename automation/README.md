# Automation Center — v0.1 foundation

**Mục đích:** một control plane dùng chung cho nhiều workspace, không thay thế các quy trình sản xuất đã duyệt. Bản này hoạt động offline/local, không cần LLM, n8n, Supabase hay tài khoản trả phí mới.

## Chạy pilot trên máy sản xuất

Yêu cầu Node >=22.13 (ưu tiên Node 24 LTS), Git và một repo đã checkout hợp lệ.

Với repo nội dung có cấu trúc `STATUS.md`, `channels/<channel>/STATUS.md`, `DECISIONS.md`:

```powershell
npm run automation:setup -- "D:\your-content-repo" channel-slug
npm run automation:check
npm run automation:start
```

Hoặc copy `automation/config.example.json` thành `automation/config.local.json`, chỉnh đường dẫn tuyệt đối và các file tương đối. Config, SQLite và token không nằm trong Git. Script setup không ghi đè config. Có thể thêm nhiều phần tử `workspaces`, mỗi workspace có root và file allowlist riêng. Không đặt workspace công ty vào runtime cá nhân nếu chưa được cấp phép.

Mở **http://127.0.0.1:5181/** trên máy chạy runtime. App Studio → Automation Center có lối tắt. Trên máy khác, lối tắt localhost chỉ mở dịch vụ của chính máy đó, không phải runtime từ xa.

- **repo-brief:** kiểm tra các file STATUS, hash, ngày cập nhật được ghi trong file, local commit và working tree. Không tự sửa/pull repo, không suy diễn trạng thái video.
- **review-bundle:** kiểm tra các file tài liệu cấu hình, tính hash và tạo bản ghi chờ duyệt. Đổi file nào phải chạy lại job mới; duyệt chỉ ràng buộc với snapshot hash cũ, không mở khóa thao tác xuất bản. Mặc định setup kiểm tra STATUS và DECISIONS; đổi reviewFiles để chỉ định script, claims ledger, storyboard, QA report hay publish package cần kiểm tra thực tế.
- Lịch theo khoảng thời gian UTC (đầu bucket), bật khi sửa enabled thành true hoặc dùng `--schedule` khi setup. Mỗi bucket tạo tối đa một job; chỉ bắt kịp bucket hiện tại sau downtime, không chạy bù hàng loạt. Bản đầu chưa hỗ trợ giờ địa phương chính xác theo cron.
- **Không xuất bản, không gửi email, không render video, không gọi model AI.** Những tính năng này mở sau khi adapter và quyền riêng được xác nhận. Kiểm tra file không thay cho kiểm chứng nội dung/nguồn hay QA hình ảnh.

### Telegram (tùy chọn)

Dùng BotFather tạo bot riêng; cấu hình bằng biến môi trường trên máy chạy runtime. Không lưu token vào repo, browser hoặc chat.

```powershell
$env:TOM_AUTOMATION_TELEGRAM_USER_ID="<numeric-owner-id>"
# Gán TOM_AUTOMATION_BOT_TOKEN bằng secret manager hoặc terminal riêng của owner.
npm run automation:start
```

Chỉ xử lý cuộc chat riêng của đúng owner ID (chat ID và sender ID phải trùng giá trị đã cấu hình). Một instance poll Telegram cho mỗi bot. Kiểm tra `/help`, `/status`, `/run <workspace>`, `/review <workspace>`, `/job <id>`, `/approve <id> <full sha256>` / `/reject <id> <full sha256>`. Không chủ động gửi tài liệu hoặc thông báo; chỉ trả lời yêu cầu của owner. Cấu hình bot là đồng ý gửi các metadata được hiển thị qua Telegram; không sử dụng với dữ liệu không được phép đưa ra khỏi máy.

### An toàn và vận hành

- Console HTTP bind duy nhất 127.0.0.1, chặn Host khác và Origin khác trên POST. Không expose cổng qua internet/tunnel. Bản local tin cậy người dùng đang đăng nhập máy; cần khóa màn hình và full-disk encryption.
- SQLite WAL, giao dịch có khóa ghi, idempotency key, lease có fencing token, retry giới hạn, log append-only bằng ứng dụng. Chỉ workflow read-only mới vào engine hiện tại. SQLite không phải hàng đợi đa máy, không đặt file DB trên network share, không sync trực tiếp qua Drive.
- Mỗi máy chỉ một daemon chuẩn; không chạy 2 poll Telegram. Worker mất giữa chừng sẽ được khôi phục khi lease hết hạn. Sao lưu DB khi runtime đã dừng sạch, hoặc bằng SQLite backup API.
- Không chạy lệnh được cung cấp qua prompt; Git chỉ được gọi bằng danh sách tham số kiểm tra cố định; file symlink ra ngoài root bị từ chối.
- `npm run automation:test` kiểm tra local không dùng network/tokens. CI chạy test trước build.

## Kiến trúc và roadmap mở rộng

```
Native Tom OS launcher / local console / Telegram (owner)
                     |
         Command adapter / config allowlist
                     |
      Job queue + event log + approval snapshot
          |                       |
   read-only workers       scheduler/lease/retry
          |
    workspace connectors (file/Git)
```

| Milestone | Phạm vi / tiêu chí nghiệm thu |
|---|---|
| **M0 — foundations (bản này)** | Cài được local, nhiều workspace, queue bền vững, audit log, metadata repo, phê duyệt hash; chạy thật với repo local; không gọi AI hoặc upload. |
| M1 — Content pilot | Đối chiếu STATUS local với remote và YouTube analytics read-only; giữ tài liệu trong repo nội dung; xuất handoff có source ledger, actual QA, chi phí và trạng thái được xác minh. Chỉ dùng provider/nguồn có permission. |
| M2 — Cloud control plane | Project Postgres/Supabase riêng, không dùng database gia đình/công ty; queue interface chuyển sang transaction + SELECT FOR UPDATE SKIP LOCKED, tenant/workspace scoped ACL, migrations, server-only secrets, API worker auth, heartbeat, backup và staging. Native dashboard dùng authenticated same-origin API, Telegram dùng một bot riêng. Test cạnh tranh claim, recovery và RLS trước rollout. |
| M3 — AI task adapters | Đăng ký skill theo mã và version, request/result schema, provenance, data scope, model routing, token/cost budget reserve trước call, tool allowlist và timeouts; không tự cho AI chạy shell tùy ý. Model/tool output là untrusted. Human review trước mọi thay đổi nội dung đã duyệt. |
| M4 — Production | Local render worker làm đúng pipeline hiện hữu, kiểm tra nguồn và QA kỹ thuật/hình ảnh, approval mới cho bản media + metadata + target + giờ đăng exact, idempotency từ YouTube ID; retry upload không được tạo bản đăng trùng; stop on ambiguous outcome. |
| M5 — Scale | Tách worker pools theo workspace, quota/concurrency theo workload, metrics per workflow, model/version evaluations, scheduled analytics và approved feedback loop. |

Không cấp key service-role Supabase cho browser hoặc cho worker khác workspace. Cloud migration cần dedicated project và quyền riêng; không deploy hoặc tạo thêm dịch vụ có phí mặc định. Không gom private context hoặc thông tin người dùng vào source công khai. Giữ private knowledge repo là nguồn quy tắc, repo sản xuất là nguồn trạng thái, automation DB là lịch sử thực thi — không tạo thêm một source of truth cho tiến độ video.
