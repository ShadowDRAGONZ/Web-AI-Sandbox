# ĐẶC TẢ DỰ ÁN: OMNIBROWSER CLOUDFLARE REMOTE MCP SERVER

## 1. MỤC TIÊU DỰ ÁN
Xây dựng trọn gói hệ thống MCP Server điều khiển trình duyệt chạy hoàn toàn trên Cloudflare Workers & Pages, quản lý mã nguồn qua Git và deploy tự động trên Cloudflare Dashboard. Hệ thống bao gồm 2 giao diện song song: Web Dashboard tương tác trực tiếp cho người dùng và Remote MCP Server (qua SSE) cho AI Agent.

## 2. YÊU CẦU KIẾN TRÚC & TECH STACK
- **Backend / Edge Runtime**: Cloudflare Workers sử dụng framework Hono.js và Node.js compatibility (`nodejs_compat`).
- **Trình duyệt trên Edge**: Sử dụng chính chủ Cloudflare Browser Rendering API (`@cloudflare/puppeteer`) kết nối qua binding `env.MYBROWSER`.
- **Giao thức MCP**: Remote MCP Server hỗ trợ SSE Transport (`SSEServerTransport`) từ `@modelcontextprotocol/sdk` tại endpoint `/sse` và `/message`.
- **Web Dashboard UI**: Phục vụ file tĩnh tại thư mục `public/` (hoặc Cloudflare Pages/Worker Assets) gồm giao diện dashboard hiện đại, responsive, trực quan.
- **Session & Storage**: Kết nối Cloudflare KV (`SESSION_VAULT`) để lưu trữ Cookies và LocalStorage theo phiên.

## 3. DANH SÁCH TÍNH NĂNG & CÔNG CỤ CỤ THỂ
1. **Web Dashboard UI (Dành cho Người Dùng)**:
   - Thanh nhập Target URL và nút "Khởi chạy Web" / "Tải lại".
   - Bảng Setting: Bật/Tắt Headless, chọn Viewport (Desktop 1080p, Mobile), chế độ Stealth.
   - Màn hình Live Viewport (tự động cập nhật hình ảnh chụp từ browser theo thời gian thực hoặc sau mỗi thao tác).
   - Live DevTools Drawer: Hiển thị console logs F12 và nhật ký thao tác của AI theo thời gian thực.
   - Nút "Can thiệp thủ công" (Human Takeover) khi gặp Captcha hoặc cần đăng nhập tay.
2. **Bộ Công Cụ MCP (Dành cho AI Agent)**:
   - `browser_navigate`: Điều hướng tới URL chỉ định, kiểm tra trạng thái trang.
   - `browser_take_screenshot`: Chụp ảnh màn hình (JPEG/PNG) trả về Base64 cho Multimodal AI.
   - `browser_get_smart_dom`: Rút gọn cây DOM thành Accessibility Tree hoặc Set-of-Marks có đánh số `[#1]`, `[#2]` cho các phần tử click được để chống tràn token context.
   - `browser_click`: Click phần tử theo CSS selector, toạ độ (X, Y) hoặc nhãn số `[#id]`.
   - `browser_type_text`: Nhập văn bản vào ô input với độ trễ ngẫu nhiên mô phỏng người thật.
   - `browser_scroll`: Cuộn trang mượt mà (lên/xuống/vị trí cụ thể).
   - `browser_hover`: Rê chuột kích hoạt dropdown menu hoặc tooltip.
   - `browser_execute_console_script`: Chạy code JavaScript tùy ý trong console F12 và trả về kết quả JSON.
   - `browser_get_console_logs`: Lấy toàn bộ error/warn/log phát sinh trên trang.
   - `browser_inspect_network_traffic`: Bắt các request API ngầm (XHR/Fetch) mà web thực hiện.
   - `browser_manage_session`: Xuất/nhập cookies và storage vào Cloudflare KV.
3. **Cấu Hình Deploy & Tự Động Hóa (Git + Cloudflare)**:
   - `wrangler.jsonc` cấu hình đầy đủ binding `MYBROWSER`, `SESSION_VAULT`, `assets`.
   - `package.json` với đầy đủ dependencies (`hono`, `@cloudflare/puppeteer`, `@modelcontextprotocol/sdk`, `zod`).
   - `tsconfig.json` chuẩn ES2022/NodeNext.
   - `README.md` hướng dẫn chi tiết từng bước tạo Git repo, push lên GitHub và bấm Connect Git trên Cloudflare Dashboard.
