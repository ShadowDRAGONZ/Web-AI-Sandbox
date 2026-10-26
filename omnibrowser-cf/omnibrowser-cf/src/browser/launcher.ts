import puppeteer, { type Browser, type Page } from "@cloudflare/puppeteer";
import type { CloudflareEnv, BrowserSessionState } from "../types/index.js";
import { APP_CONFIG } from "../config.js";
import { InspectorManager } from "./inspector.js";

/**
 * Quản lý vòng đời Trình duyệt Cloudflare Browser Rendering
 */
export class BrowserSessionManager {
  private static instance: BrowserSessionManager;
  private browser: Browser | null = null;
  private page: Page | null = null;
  public inspector: InspectorManager;
  public isHumanInterventionRequested: boolean = false;
  public interventionReason: string = "";

  private constructor() {
    this.inspector = new InspectorManager();
  }

  public static getInstance(): BrowserSessionManager {
    if (!BrowserSessionManager.instance) {
      BrowserSessionManager.instance = new BrowserSessionManager();
    }
    return BrowserSessionManager.instance;
  }

  public async getOrLaunchPage(env: CloudflareEnv, targetUrl?: string): Promise<Page> {
    if (!this.browser) {
      console.log("[BrowserSessionManager] Launching Cloudflare Chromium instance...");
      this.browser = await puppeteer.launch(env.MYBROWSER);
    }

    if (!this.page) {
      this.page = await this.browser.newPage();
      await this.page.setViewport(APP_CONFIG.DEFAULT_VIEWPORT);

      // Kích hoạt lắng nghe Console và Network F12
      this.inspector.attachToPage(this.page);

      // Né bot detection cơ bản
      await this.page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, "webdriver", { get: () => undefined });
      });
    }

    if (targetUrl && this.page.url() !== targetUrl) {
      await this.page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: APP_CONFIG.DEFAULT_TIMEOUT_MS });
    }

    return this.page;
  }

  public getActivePage(): Page | null {
    return this.page;
  }

  public async getSessionState(): Promise<BrowserSessionState> {
    return {
      currentUrl: this.page ? this.page.url() : "about:blank",
      title: this.page ? await this.page.title() : "No Active Page",
      isHeadless: true,
      isHumanInterventionRequested: this.isHumanInterventionRequested,
      interventionReason: this.interventionReason,
      lastActiveTime: Date.now(),
    };
  }

  public requestHumanIntervention(reason: string): void {
    this.isHumanInterventionRequested = true;
    this.interventionReason = reason;
  }

  public resolveHumanIntervention(): void {
    this.isHumanInterventionRequested = false;
    this.interventionReason = "";
  }

  public async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
    }
  }
}
