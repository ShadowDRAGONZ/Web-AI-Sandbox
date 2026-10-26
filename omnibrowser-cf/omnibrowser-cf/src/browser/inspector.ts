import type { Page } from "@cloudflare/puppeteer";
import type { ConsoleLogEntry, NetworkTrafficEntry } from "../types/index.js";
import { APP_CONFIG } from "../config.js";

/**
 * Quản lý F12 DevTools: Bắt Console Logs và Network Traffic
 */
export class InspectorManager {
  private consoleLogs: ConsoleLogEntry[] = [];
  private networkLogs: NetworkTrafficEntry[] = [];

  public attachToPage(page: Page): void {
    // Bắt Console Logs
    page.on("console", (msg) => {
      const entry: ConsoleLogEntry = {
        type: msg.type(),
        text: msg.text(),
        timestamp: Date.now(),
      };
      this.consoleLogs.push(entry);
      if (this.consoleLogs.length > APP_CONFIG.MAX_CONSOLE_LOGS_BUFFER) {
        this.consoleLogs.shift();
      }
    });

    // Bắt Network Requests
    page.on("request", (req) => {
      const entry: NetworkTrafficEntry = {
        id: Math.random().toString(36).substring(2, 9),
        url: req.url(),
        method: req.method(),
        resourceType: req.resourceType(),
        timestamp: Date.now(),
      };
      this.networkLogs.push(entry);
      if (this.networkLogs.length > APP_CONFIG.MAX_NETWORK_LOGS_BUFFER) {
        this.networkLogs.shift();
      }
    });

    // Cập nhật status code khi nhận response
    page.on("response", (res) => {
      const target = this.networkLogs.slice(-20).find((n) => n.url === res.url());
      if (target) {
        target.status = res.status();
      }
    });
  }

  public getConsoleLogs(level?: string): ConsoleLogEntry[] {
    if (!level || level === "all") return this.consoleLogs;
    return this.consoleLogs.filter((log) => log.type.toLowerCase() === level.toLowerCase());
  }

  public getNetworkLogs(filterUrl?: string): NetworkTrafficEntry[] {
    if (!filterUrl) return this.networkLogs;
    return this.networkLogs.filter((net) => net.url.toLowerCase().includes(filterUrl.toLowerCase()));
  }

  public clearLogs(): void {
    this.consoleLogs = [];
    this.networkLogs = [];
  }
}
