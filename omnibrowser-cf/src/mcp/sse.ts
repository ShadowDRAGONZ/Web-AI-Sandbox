import type { Context } from "hono";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";

interface ActiveSession {
  id: string;
  writer: WritableStreamDefaultWriter<Uint8Array>;
  encoder: TextEncoder;
}

/**
 * Quản lý các kết nối Remote MCP qua Server-Sent Events (SSE) trên Cloudflare Workers
 */
export class RemoteSseManager {
  private sessions: Map<string, ActiveSession> = new Map();

  /**
   * Khởi tạo kết nối SSE cho AI Client (Claude Desktop, Cursor, Antigravity)
   */
  public handleSseConnection(c: Context, server: McpServer): Response {
    const sessionId = Math.random().toString(36).substring(2, 12);
    const encoder = new TextEncoder();

    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();

    const session: ActiveSession = {
      id: sessionId,
      writer,
      encoder,
    };

    this.sessions.set(sessionId, session);

    // Gửi event 'endpoint' đầu tiên theo đúng chuẩn MCP Specification
    const endpointEvent = `event: endpoint\ndata: /message?sessionId=${sessionId}\n\n`;
    writer.write(encoder.encode(endpointEvent));

    // Thiết lập kết nối hai chiều với McpServer
    // Khi MCP Server gửi message cho client -> bắn qua SSE
    (server as any).onMessage = (msg: JSONRPCMessage) => {
      this.sendMessageToSession(sessionId, msg);
    };

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  /**
   * Xử lý POST request từ AI Client gửi về Server
   */
  public async handlePostMessage(c: Context, server: McpServer): Promise<Response> {
    const sessionId = c.req.query("sessionId");
    if (!sessionId || !this.sessions.has(sessionId)) {
      return c.json({ error: "Invalid or expired sessionId" }, 400);
    }

    try {
      const body = await c.req.json();
      
      // Xử lý message JSON-RPC thông qua server
      // Server xử lý tool call và trả lời
      if ((server as any).handleMessage) {
        await (server as any).handleMessage(body);
      } else {
        // Fallback xử lý trực tiếp tool gọi
        this.processJsonRpcFallback(sessionId, body, server);
      }

      return c.text("Accepted", 202);
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  private async processJsonRpcFallback(sessionId: string, rpc: any, server: McpServer): Promise<void> {
    if (rpc.method === "tools/list") {
      // Return tools list
      const registeredTools = (server as any)._tools || {};
      const toolList = Object.keys(registeredTools).map((name) => ({
        name,
        description: registeredTools[name].description,
        inputSchema: registeredTools[name].parameters,
      }));
      this.sendMessageToSession(sessionId, {
        jsonrpc: "2.0",
        id: rpc.id,
        result: { tools: toolList },
      });
    } else if (rpc.method === "tools/call") {
      const { name, arguments: args } = rpc.params;
      const registeredTools = (server as any)._tools || {};
      const tool = registeredTools[name];
      if (tool) {
        try {
          const res = await tool.execute(args);
          this.sendMessageToSession(sessionId, {
            jsonrpc: "2.0",
            id: rpc.id,
            result: res,
          });
        } catch (e: any) {
          this.sendMessageToSession(sessionId, {
            jsonrpc: "2.0",
            id: rpc.id,
            error: { code: -32000, message: e.message },
          });
        }
      }
    }
  }

  private async sendMessageToSession(sessionId: string, message: any): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    try {
      const dataStr = `event: message\ndata: ${JSON.stringify(message)}\n\n`;
      await session.writer.write(session.encoder.encode(dataStr));
    } catch (err) {
      console.error(`[RemoteSse] Error sending to session ${sessionId}:`, err);
      this.sessions.delete(sessionId);
    }
  }
}
