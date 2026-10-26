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
    interface LaunchBody {
      url?: string;
      sessionId?: string;
    }
    const body: LaunchBody = await c.req.json<LaunchBody>().catch(() => ({} as LaunchBody));
    const url = body?.url || "https://example.com";
    const session = BrowserSessionManager.getInstance();

    const { result: screenshot, sessionId, currentUrl, title } = await session.withSession(
      c.env,
      body?.sessionId,
      async (page) => {
        try {
          await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
        } catch (e: any) {
          console.warn("[Launch Warning] goto took long:", e.message);
        }
        return await ScreencastManager.captureDataUri(page, 75);
      }
    );

    return c.json({
      status: "ok",
      sessionId,
      currentUrl,
      title,
      screenshot,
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
  const sessionId = c.req.query("sessionId");
  try {
    const session = BrowserSessionManager.getInstance();
    const { result: jpegBytes } = await session.withSession(c.env, sessionId, async (page) => {
      return await ScreencastManager.captureJpeg(page, 75);
    });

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

// API Tương tác trực tiếp: Chuyển chuột, phím, cuộn từ User sang Trình duyệt thật (Remote Desktop Browser)
app.post("/api/action", async (c) => {
  try {
    const body = await c.req.json<{
      sessionId?: string;
      action: "click" | "type" | "scroll";
      x?: number;
      y?: number;
      key?: string;
      deltaY?: number;
    }>();

    const { sessionId, action, x, y, key, deltaY } = body;
    const session = BrowserSessionManager.getInstance();

    const { result: screenshot, sessionId: activeSessionId, currentUrl, title } = await session.withSession(
      c.env,
      sessionId,
      async (page) => {
        if (action === "click" && x !== undefined && y !== undefined) {
          await page.mouse.click(x, y);
        } else if (action === "type" && key) {
          if (key === "Backspace") await page.keyboard.press("Backspace");
          else if (key === "Enter") await page.keyboard.press("Enter");
          else if (key.length === 1) await page.keyboard.type(key);
          else await page.keyboard.press(key as any);
        } else if (action === "scroll" && deltaY !== undefined) {
          await page.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), deltaY);
        }

        // Đợi một chút cho hiệu ứng web cập nhật rồi chụp
        await new Promise((r) => setTimeout(r, 100));
        return await ScreencastManager.captureDataUri(page, 75);
      }
    );

    return c.json({
      status: "ok",
      sessionId: activeSessionId,
      currentUrl,
      title,
      screenshot,
    });
  } catch (err: any) {
    console.error("[Action Error]:", err);
    return c.json({ error: err.message }, 500);
  }
});

// API Reverse Proxy: Gỡ bỏ X-Frame-Options để nhúng trang web trực tiếp vào iFrame như trình duyệt thật
app.get("/api/proxy", async (c) => {
  const targetUrl = c.req.query("url");
  if (!targetUrl) return c.text("Missing url query param", 400);

  try {
    const response = await fetch(targetUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      },
    });

    // Tạo bản sao header và gỡ bỏ các rào cản chặn nhúng iFrame
    const newHeaders = new Headers(response.headers);
    newHeaders.delete("x-frame-options");
    newHeaders.delete("content-security-policy");
    newHeaders.set("access-control-allow-origin", "*");

    return new Response(response.body, {
      status: response.status,
      headers: newHeaders,
    });
  } catch (err: any) {
    return c.text(`Proxy error: ${err.message}`, 500);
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
