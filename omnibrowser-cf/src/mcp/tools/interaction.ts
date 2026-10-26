import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { BrowserSessionManager } from "../../browser/launcher.js";
import { BrowserActionsManager } from "../../browser/actions.js";

export function registerInteractionTools(server: McpServer): void {
  // 1. Tool Click Chuột (browser_click)
  server.tool(
    "browser_click",
    "Click on an element. Can target by Smart DOM tag (e.g. 'id:4'), CSS selector (e.g. '#submit-btn'), or coordinates (X, Y).",
    {
      target: z.string().optional().describe("Element tag (e.g. 'id:1') or CSS selector"),
      x: z.number().optional().describe("X pixel coordinate to click"),
      y: z.number().optional().describe("Y pixel coordinate to click"),
    },
    async ({ target, x, y }) => {
      try {
        const page = BrowserSessionManager.getInstance().getActivePage();
        if (!page) return { content: [{ type: "text", text: "Page not active." }], isError: true };

        let result = "";
        if (x !== undefined && y !== undefined) {
          result = await BrowserActionsManager.click(page, { x, y });
        } else if (target) {
          result = await BrowserActionsManager.click(page, target);
        } else {
          return { content: [{ type: "text", text: "Must provide either target or (x, y) coordinates." }], isError: true };
        }

        return { content: [{ type: "text", text: result }] };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Click failed: ${err.message}` }], isError: true };
      }
    }
  );

  // 2. Tool Nhập Phím Người Thật (browser_type_text)
  server.tool(
    "browser_type_text",
    "Type text into an input or textarea with human-like keystroke delays to bypass bot checks.",
    {
      target: z.string().describe("Target input field by CSS selector or 'id:X' tag"),
      text: z.string().describe("Text string to type"),
      clearFirst: z.boolean().optional().default(false).describe("Clear existing text before typing"),
      pressEnter: z.boolean().optional().default(false).describe("Press Enter after typing"),
    },
    async ({ target, text, clearFirst, pressEnter }) => {
      try {
        const page = BrowserSessionManager.getInstance().getActivePage();
        if (!page) return { content: [{ type: "text", text: "Page not active." }], isError: true };

        const result = await BrowserActionsManager.type(page, target, text, { clearFirst, pressEnter });
        return { content: [{ type: "text", text: result }] };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Type failed: ${err.message}` }], isError: true };
      }
    }
  );

  // 3. Tool Cuộn Trang (browser_scroll)
  server.tool(
    "browser_scroll",
    "Scroll the web page up, down, top, or bottom.",
    {
      direction: z.enum(["up", "down", "top", "bottom"]).default("down").describe("Scroll direction"),
      amountPx: z.number().optional().default(500).describe("Scroll distance in pixels"),
    },
    async ({ direction, amountPx }) => {
      try {
        const page = BrowserSessionManager.getInstance().getActivePage();
        if (!page) return { content: [{ type: "text", text: "Page not active." }], isError: true };

        const result = await BrowserActionsManager.scroll(page, direction, amountPx);
        return { content: [{ type: "text", text: result }] };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Scroll failed: ${err.message}` }], isError: true };
      }
    }
  );

  // 4. Tool Rê Chuột (browser_hover)
  server.tool(
    "browser_hover",
    "Hover over an element to reveal tooltips or trigger mouseover dropdown menus.",
    {
      target: z.string().describe("Target element CSS selector or 'id:X' tag"),
    },
    async ({ target }) => {
      try {
        const page = BrowserSessionManager.getInstance().getActivePage();
        if (!page) return { content: [{ type: "text", text: "Page not active." }], isError: true };

        const result = await BrowserActionsManager.hover(page, target);
        return { content: [{ type: "text", text: result }] };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Hover failed: ${err.message}` }], isError: true };
      }
    }
  );
}
