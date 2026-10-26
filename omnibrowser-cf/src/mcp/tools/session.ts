import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { BrowserSessionManager } from "../../browser/launcher.js";
import { SessionVaultManager } from "../../storage/kv.js";
import type { CloudflareEnv } from "../../types/index.js";

export function registerSessionTools(server: McpServer, envProvider: () => CloudflareEnv): void {
  // 1. Tool Yêu Cầu Người Can Thiệp (Human-in-the-Loop)
  server.tool(
    "browser_request_human_help",
    "Request human user intervention via the Web Dashboard (e.g. solve complex Captcha, 2FA OTP, or solve login).",
    {
      reason: z.string().describe("Explanation for why human intervention is needed (e.g. 'Cloudflare Turnstile Captcha detected')"),
    },
    async ({ reason }) => {
      const manager = BrowserSessionManager.getInstance();
      manager.requestHumanIntervention(reason);
      return {
        content: [
          {
            type: "text",
            text: `[HUMAN INTERVENTION REQUESTED] Reason: "${reason}". An alert has been sent to the user on Web Dashboard. Please pause your next action until the user resolves it.`,
          },
        ],
      };
    }
  );

  // 2. Tool Quản Lý Session & Cookies (browser_manage_session)
  server.tool(
    "browser_manage_session",
    "Export or import session cookies to/from Cloudflare KV so logins can be reused across serverless runs.",
    {
      action: z.enum(["save", "load", "clear"]).describe("Action to perform"),
      sessionName: z.string().default("default").describe("Identifier for the session"),
    },
    async ({ action, sessionName }) => {
      try {
        const env = envProvider();
        const vault = new SessionVaultManager(env);
        const page = BrowserSessionManager.getInstance().getActivePage();

        if (action === "save") {
          if (!page) return { content: [{ type: "text", text: "Page not active." }], isError: true };
          const cookies = await page.cookies();
          const ok = await vault.saveCookies(sessionName, cookies);
          return { content: [{ type: "text", text: ok ? `Successfully saved ${cookies.length} cookies to session "${sessionName}"` : "Failed to save cookies to KV" }] };
        } else if (action === "load") {
          if (!page) return { content: [{ type: "text", text: "Page not active." }], isError: true };
          const cookies = await vault.loadCookies(sessionName);
          if (!cookies || cookies.length === 0) {
            return { content: [{ type: "text", text: `No cookies found for session "${sessionName}"` }] };
          }
          await page.setCookie(...cookies);
          return { content: [{ type: "text", text: `Restored ${cookies.length} cookies into browser for session "${sessionName}"` }] };
        } else {
          const ok = await vault.clearSession(sessionName);
          return { content: [{ type: "text", text: ok ? `Cleared session "${sessionName}"` : "Failed to clear session" }] };
        }
      } catch (err: any) {
        return { content: [{ type: "text", text: `Session management error: ${err.message}` }], isError: true };
      }
    }
  );
}
