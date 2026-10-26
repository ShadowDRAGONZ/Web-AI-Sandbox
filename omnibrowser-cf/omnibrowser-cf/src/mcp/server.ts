import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CloudflareEnv } from "../types/index.js";
import { registerNavigationTools } from "./tools/navigation.js";
import { registerInteractionTools } from "./tools/interaction.js";
import { registerDevToolsTools } from "./tools/devtools.js";
import { registerSessionTools } from "./tools/session.js";

/**
 * Lớp MCP Server của OmniBrowser
 */
export class OmniMcpServer {
  private server: McpServer;

  constructor(envProvider: () => CloudflareEnv) {
    this.server = new McpServer({
      name: "omnibrowser-cf",
      version: "1.0.0",
    });

    // Đăng ký toàn bộ 4 nhóm công cụ
    registerNavigationTools(this.server, envProvider);
    registerInteractionTools(this.server);
    registerDevToolsTools(this.server);
    registerSessionTools(this.server, envProvider);
  }

  public getServer(): McpServer {
    return this.server;
  }
}
