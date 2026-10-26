import puppeteer, { type Browser, type Page } from "@cloudflare/puppeteer";
import type { CloudflareEnv, BrowserSessionState } from "../types/index.js";
import { APP_CONFIG } from "../config.js";
import { InspectorManager } from "./inspector.js";

/**
 * Quản lý vòng đời Trình duyệt Cloudflare Browser Rendering tối ưu kết nối lại qua SessionId
 */
export class BrowserSessionManager {
  private static instance: BrowserSessionManager;
  public inspector: InspectorManager;
  public isHumanInterventionRequested: boolean = false;
  public interventionReason: string = "";
  private lastUrl: string = "about:blank";
  private activePage: Page | null = null;
  private browser: Browser | null = null;

  private constructor() {
    this.inspector = new InspectorManager();
  }

  public static getInstance(): BrowserSessionManager {
    if (!BrowserSessionManager.instance) {
      BrowserSessionManager.instance = new BrowserSessionManager();
    }
    return BrowserSessionManager.instance;
  }

  public getActivePage(): Page | null {
    return this.activePage;
  }

  public async getOrLaunchPage(env: CloudflareEnv, targetUrl?: string): Promise<Page> {
    if (!this.browser || !this.browser.isConnected()) {
      this.browser = await puppeteer.launch(env.MYBROWSER);
    }
    const pages = await this.browser.pages();
    this.activePage = pages.length > 0 ? pages[0] : await this.browser.newPage();
    this.inspector.attachToPage(this.activePage);
    if (targetUrl) {
      await this.activePage.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
    }
    return this.activePage;
  }

  /**
   * Mẫu kiến trúc chuẩn Cloudflare: Kết nối lại qua sessionId và ngắt kết nối (disconnect)
   * sau mỗi request để giữ browser sống trên Cloudflare mà không tốn tài nguyên container mới.
   */
  public async withSession<T>(
    env: CloudflareEnv,
    sessionId: string | null | undefined,
    fn: (page: Page, browser: Browser) => Promise<T>
  ): Promise<{ result: T; sessionId: string; currentUrl: string; title: string }> {
    if (!env || !env.MYBROWSER) {
      throw new Error("Thiếu binding 'MYBROWSER' trong Cloudflare Dashboard.");
    }

    let browser: Browser | null = null;
    let activeSessionId = sessionId;

    // 1. Thử kết nối lại phiên đang chạy nếu có sessionId
    if (activeSessionId) {
      try {
        browser = await puppeteer.connect(env.MYBROWSER, activeSessionId);
      } catch (err) {
        console.warn("[Session Reconnect Warning] Không thể kết nối lại sessionId cũ, đang khởi chạy phiên mới:", err);
        browser = null;
        activeSessionId = null;
      }
    }

    // 2. Khởi chạy mới nếu chưa có hoặc phiên cũ hết hạn
    if (!browser) {
      browser = await puppeteer.launch(env.MYBROWSER);
      activeSessionId = browser.sessionId();
    }

    try {
      const pages = await browser.pages();
      let page = pages.length > 0 ? pages[0] : await browser.newPage();
      this.activePage = page;
      
      try {
        await page.setViewport(APP_CONFIG.DEFAULT_VIEWPORT);
      } catch (e) {}

      // Lắng nghe logs F12
      this.inspector.attachToPage(page);

      // Thực thi tác vụ chính
      const result = await fn(page, browser);
      this.lastUrl = page.url();
      const title = await page.title().catch(() => "");

      return {
        result,
        sessionId: activeSessionId!,
        currentUrl: this.lastUrl,
        title,
      };
    } finally {
      // 3. QUAN TRỌNG NHẤT: disconnect thay vì close để giữ browser sống trên mây Cloudflare!
      if (browser) {
        try {
          await browser.disconnect();
        } catch (e) {}
      }
    }
  }

  public getSessionState(): BrowserSessionState {
    return {
      currentUrl: this.lastUrl,
      title: "Active Page",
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
}
