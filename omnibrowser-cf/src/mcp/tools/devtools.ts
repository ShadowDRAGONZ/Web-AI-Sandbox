import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { BrowserSessionManager } from "../../browser/launcher.js";

export function registerDevToolsTools(server: McpServer): void {
  // 1. Tool Chạy Mã Trong Console F12 (browser_execute_console_script)
  server.tool(
    "browser_execute_console_script",
    "Run arbitrary JavaScript inside the page's Console context (F12) and return the evaluated value. Use this to inspect window variables, trigger events, or extract raw data.",
    {
      script: z.string().describe("JavaScript code to evaluate in browser console"),
    },
    async ({ script }) => {
      try {
        const page = BrowserSessionManager.getInstance().getActivePage();
        if (!page) return { content: [{ type: "text", text: "Page not active." }], isError: true };

        const result = await page.evaluate((code) => {
          try {
            return window.eval(code);
          } catch (e: any) {
            return { __eval_error: e.message };
          }
        }, script);

        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Script execution failed: ${err.message}` }], isError: true };
      }
    }
  );

  // 2. Tool Đọc Console Logs (browser_get_console_logs)
  server.tool(
    "browser_get_console_logs",
    "Retrieve captured console logs (log, warn, error, info) from the target website.",
    {
      level: z.enum(["all", "error", "warn", "info", "log"]).optional().default("all").describe("Filter by log severity level"),
    },
    async ({ level }) => {
      try {
        const manager = BrowserSessionManager.getInstance();
        const logs = manager.inspector.getConsoleLogs(level);
        return {
          content: [{ type: "text", text: JSON.stringify(logs, null, 2) }],
        };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Failed to fetch console logs: ${err.message}` }], isError: true };
      }
    }
  );

  // 3. Tool Bắt Network Traffic (browser_inspect_network_traffic)
  server.tool(
    "browser_inspect_network_traffic",
    "Inspect intercepted HTTP/API requests (XHR, Fetch) made by the webpage. Allows looking into backend API calls.",
    {
      filterUrl: z.string().optional().describe("Substring filter for requested URL (e.g. '/api/')"),
    },
    async ({ filterUrl }) => {
      try {
        const manager = BrowserSessionManager.getInstance();
        const network = manager.inspector.getNetworkLogs(filterUrl);
        return {
          content: [{ type: "text", text: JSON.stringify(network, null, 2) }],
        };
      } catch (err: any) {
        return { content: [{ type: "text", text: `Failed to inspect network: ${err.message}` }], isError: true };
      }
    }
  );
}
