import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { BrowserSessionManager } from "../../browser/launcher.js";
import { ScreencastManager } from "../../browser/screencast.js";
import { SmartDomManager } from "../../browser/smart_dom.js";
import type { CloudflareEnv } from "../../types/index.js";

export function registerNavigationTools(server: McpServer, envProvider: () => CloudflareEnv): void {
  // 1. Tool Điều Hướng (browser_navigate)
  server.tool(
    "browser_navigate",
    "Navigate to a web URL. Waits for the DOM to load and returns page title and status.",
    {
      url: z.string().url().describe("Target website URL to visit"),
      waitUntil: z.enum(["load", "domcontentloaded", "networkidle0"]).optional().default("domcontentloaded").describe("Wait condition"),
    },
    async ({ url, waitUntil }) => {
      try {
        const env = envProvider();
        const manager = BrowserSessionManager.getInstance();
        const page = await manager.getOrLaunchPage(env);
        await page.goto(url, { waitUntil: waitUntil as any, timeout: 30000 });
        const title = await page.title();
        return {
          content: [{ type: "text", text: `Successfully navigated to "${url}". Page Title: "${title}"` }],
        };
      } catch (err: any) {
        return {
          content: [{ type: "text", text: `Navigation Failed: ${err.message}` }],
          isError: true,
        };
      }
    }
  );

  // 2. Tool Chụp Ảnh Màn Hình (browser_take_screenshot)
  server.tool(
    "browser_take_screenshot",
    "Capture a high-quality JPEG screenshot of the current page viewport for visual inspection.",
    {
      quality: z.number().int().min(10).max(100).optional().default(75).describe("Image compression quality"),
    },
    async ({ quality }) => {
      try {
        const manager = BrowserSessionManager.getInstance();
        const page = manager.getActivePage();
        if (!page) {
          return { content: [{ type: "text", text: "No active page. Please call browser_navigate first." }], isError: true };
        }
        const base64 = await ScreencastManager.captureBase64(page, quality);
        return {
          content: [
            { type: "text", text: `Screenshot captured successfully. Base64 length: ${base64.length}` },
            {
              type: "image",
              data: base64,
              mimeType: "image/jpeg",
            } as any,
          ],
        };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Screenshot Failed: ${err.message}` }], isError: true };
      }
    }
  );

  // 3. Tool Trích Xuất DOM Tinh Gọn (browser_get_smart_dom)
  server.tool(
    "browser_get_smart_dom",
    "Extract a token-optimized interactive DOM tree (Set-of-Marks). Buttons and links are tagged with [#1], [#2] so you can click them accurately.",
    {},
    async () => {
      try {
        const manager = BrowserSessionManager.getInstance();
        const page = manager.getActivePage();
        if (!page) {
          return { content: [{ type: "text", text: "No active page. Please call browser_navigate first." }], isError: true };
        }
        const tree = await SmartDomManager.extractInteractiveTree(page);
        return {
          content: [
            {
              type: "text",
              text: `Interactive Elements (${tree.elements.length} found):\n${tree.summary}\n\nTip: You can use browser_click(target: "id:${tree.elements[0]?.id || 1}") to click an element by its tag number.`,
            },
          ],
        };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Failed to extract Smart DOM: ${err.message}` }], isError: true };
      }
    }
  );
}
