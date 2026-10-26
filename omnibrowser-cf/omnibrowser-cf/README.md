# 🌐 OmniBrowser Cloudflare Remote MCP Server

> **Hệ thống MCP Server điều khiển trình duyệt chạy hoàn toàn trên Cloudflare Workers & Pages, hỗ trợ giao diện Web Dashboard tương tác trực tiếp và giao thức Remote MCP (SSE) cho AI Agent.**

---

## 🚀 1. TÍNH NĂNG NỔI BẬT

- **Edge Browser Rendering:** Chạy trình duyệt Chromium chính chủ của Cloudflare (`@cloudflare/puppeteer`) qua binding `MYBROWSER`, không tốn 1MB RAM trên máy cá nhân.
- **Dual-Interface (2 Cổng Song Song):**
  - **Cổng 1 (Dành cho Người Dùng):** Web Dashboard tại `https://<ten-worker>.workers.dev` để paste URL, cấu hình, xem Live Viewport thời gian thực.
  - **Cổng 2 (Dành cho AI Agent):** Remote MCP Server qua Server-Sent Events tại `https://<ten-worker>.workers.dev/sse`.
- **Hacker DevTools F12 Tools:**
  - `browser_execute_console_script`: Chạy code JavaScript trong Console F12 của website.
  - `browser_get_console_logs`: Lắng nghe toàn bộ `console.log`, `console.error`.
  - `browser_inspect_network_traffic`: Bắt các request API ngầm (XHR / Fetch).
- **Smart DOM & Set-of-Marks:** Tự động đánh nhãn `[#1]`, `[#2]` cho các nút tương tác, chống tràn Token context window cho AI.
- **Human-in-the-Loop Takeover:** Khi AI gặp Captcha hoặc Cloudflare Turnstile, AI gọi `browser_request_human_help` để người dùng vào giải tay trên Dashboard rồi bấm tiếp tục.

---

## 🛠️ 2. HƯỚNG DẪN DEPLOY QUA CLOUDFLARE DASHBOARD + GIT

### Bước 1: Khởi tạo Git Repo và Đẩy Lên GitHub
```bash
git init
git add .
git commit -m "feat: initial commit omnibrowser cloudflare mcp"
git branch -M main
git remote add origin https://github.com/<tai-khoan-cua-ban>/omnibrowser-cf.git
git push -u origin main
```

### Bước 2: Kết Nối Trên Cloudflare Dashboard
1. Truy cập [dash.cloudflare.com](https://dash.cloudflare.com).
2. Chọn mục **Workers & Pages** -> Bấm **Create application**.
3. Chọn tab **Workers** (hoặc **Pages**) -> Bấm **Connect to Git**.
4. Chọn đúng repository `omnibrowser-cf` của bạn vừa push.
5. Cấu hình build:
   - **Framework preset:** `None`
   - **Build command:** để trống
   - **Deploy command:** `npx wrangler deploy`

### Bước 3: Bật Browser Rendering Binding
1. Sau khi deploy xong lần đầu, vào Worker của bạn trên Dashboard.
2. Chọn mục **Settings** -> **Bindings**.
3. Bấm **Add Binding** -> Chọn **Browser Rendering**.
4. Đặt tên biến (Variable Name) là: `MYBROWSER`.
5. Bấm **Save and Deploy**.

*(Tuỳ chọn nếu muốn lưu Cookies)*: Tạo thêm 1 KV Namespace tên là `SESSION_VAULT` và bind vào Worker.

---

## 🤖 3. CẤU HÌNH KẾT NỐI VÀO AI (CURSOR / CLAUDE / ANTIGRAVITY)

Mở file cấu hình MCP của công cụ AI bạn đang dùng (ví dụ `claude_desktop_config.json` hoặc cấu hình MCP của Cursor) và thêm vào:

```json
{
  "mcpServers": {
    "omnibrowser": {
      "url": "https://omnibrowser-cf.<subdomain-cua-ban>.workers.dev/sse"
    }
  }
}
```

Giờ đây, bạn có thể ra lệnh cho AI:
> *"Hãy truy cập vào trang https://news.ycombinator.com, chụp ảnh màn hình cho tôi xem, mở F12 kiểm tra xem có lỗi console nào không và click vào bài viết đầu tiên!"*
