import { Hono } from "hono";
import { cors } from "hono/cors";
import type { CloudflareEnv } from "./types/index.js";
import { validateEnvironment } from "./config.js";
import { BrowserSessionManager } from "./browser/launcher.js";
import { ScreencastManager } from "./browser/screencast.js";
import { OmniMcpServer } from "./mcp/server.js";
import { RemoteSseManager } from "./mcp/sse.js";

const app = new Hono<{ Bindings: CloudflareEnv }>();

// Bật CORS cho toàn bộ API và SSE
app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

// Xử lý lỗi toàn cục dạng JSON chuẩn
app.onError((err, c) => {
  console.error("[Worker Global Error]:", err);
  return c.json({
    status: "error",
    error: err.message || String(err),
  }, 500);
});

// Quản lý SSE Transport và MCP Server
let currentEnv: CloudflareEnv | null = null;
let mcpServerInstance: OmniMcpServer | null = null;
const sseManager = new RemoteSseManager();

function getOrCreateMcpServer(env: CloudflareEnv): OmniMcpServer {
  currentEnv = env;
  if (!mcpServerInstance) {
    mcpServerInstance = new OmniMcpServer(() => currentEnv!);
  }
  return mcpServerInstance;
}

// -------------------------------------------------------------
// 1. REST APIs CHO WEB DASHBOARD
// -------------------------------------------------------------

// API Khởi chạy trang web từ User
app.post("/api/launch", async (c) => {
  try {
    validateEnvironment(c.env);
    const body = await c.req.json<{ url?: string }>().catch(() => ({ url: "https://example.com" }));
    const url = body?.url || "https://example.com";
    const session = BrowserSessionManager.getInstance();
    const page = await session.getOrLaunchPage(c.env, url);

    // Chụp ngay hình ảnh trả về trực tiếp trong response để tránh lệch Isolate
    let screenshotDataUri = "";
    try {
      screenshotDataUri = await ScreencastManager.captureDataUri(page, 75);
    } catch (sErr) {
      console.warn("Capture screenshot on launch warning:", sErr);
    }

    return c.json({
      status: "ok",
      currentUrl: page.url(),
      title: await page.title().catch(() => "Loaded"),
      screenshot: screenshotDataUri,
    });
  } catch (err: any) {
    console.error("[API Launch Error]:", err);
    return c.json({
      status: "error",
      error: err.message || String(err),
    }, 500);
  }
});

// API Chụp ảnh màn hình Viewport cho UI
app.get("/api/screenshot", async (c) => {
  try {
    const session = BrowserSessionManager.getInstance();
    let page = session.getActivePage();
    if (!page) {
      page = await session.getOrLaunchPage(c.env);
    }

    const jpegBytes = await ScreencastManager.captureJpeg(page, 75);
    return new Response(jpegBytes as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (err: any) {
    console.warn("Screenshot fetch fallback to placeholder:", err.message);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" fill="#12151c"><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#f6821f" font-size="20" font-family="sans-serif">Đang đồng bộ màn hình browser...</text></svg>`;
    return new Response(svg, {
      status: 200,
      headers: { "Content-Type": "image/svg+xml" },
    });
  }
});

// API Lấy trạng thái tổng hợp (Console Logs, Network, Human Intervention)
app.get("/api/status", async (c) => {
  const session = BrowserSessionManager.getInstance();
  const state = await session.getSessionState();
  const consoleLogs = session.inspector.getConsoleLogs();
  const networkLogs = session.inspector.getNetworkLogs();

  return c.json({
    ...state,
    consoleLogs,
    networkLogs,
  });
});

// API Xác nhận đã giải quyết xong Captcha / Takeover
app.post("/api/resolve-intervention", async (c) => {
  const session = BrowserSessionManager.getInstance();
  session.resolveHumanIntervention();
  return c.json({ status: "resolved" });
});

// -------------------------------------------------------------
// 2. REMOTE MCP PROTOCOL ENDPOINTS (SSE TRANSPORT)
// -------------------------------------------------------------

// Endpoint kết nối SSE cho AI Agent (/sse)
app.get("/sse", (c) => {
  validateEnvironment(c.env);
  const mcp = getOrCreateMcpServer(c.env);
  return sseManager.handleSseConnection(c, mcp.getServer());
});

// Endpoint nhận JSON-RPC Post Message (/message)
app.post("/message", async (c) => {
  validateEnvironment(c.env);
  const mcp = getOrCreateMcpServer(c.env);
  return await sseManager.handlePostMessage(c, mcp.getServer());
});

// -------------------------------------------------------------
// 3. FALLBACK ROOT HANDLER
// -------------------------------------------------------------
app.get("/", (c) => {
  return c.text("OmniBrowser Cloudflare MCP Server is running! Access dashboard via static assets or connect to /sse");
});

export default app;
