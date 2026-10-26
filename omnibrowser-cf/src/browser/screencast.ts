import type { Page } from "@cloudflare/puppeteer";
import { APP_CONFIG } from "../config.js";

/**
 * Quản lý chụp ảnh màn hình và Stream khung hình Viewport
 */
export class ScreencastManager {
  public static async captureJpeg(page: Page, quality: number = APP_CONFIG.SCREENSHOT_QUALITY): Promise<Uint8Array> {
    const buffer = await page.screenshot({
      type: "jpeg",
      quality,
    });
    return buffer as unknown as Uint8Array;
  }

  public static async captureDataUri(page: Page, quality: number = APP_CONFIG.SCREENSHOT_QUALITY): Promise<string> {
    const buffer = await page.screenshot({
      type: "jpeg",
      quality,
    });
    const base64 = Buffer.from(buffer).toString("base64");
    return `data:image/jpeg;base64,${base64}`;
  }

  public static async captureBase64(page: Page, quality: number = APP_CONFIG.SCREENSHOT_QUALITY): Promise<string> {
    const buffer = await page.screenshot({
      type: "jpeg",
      quality,
    });
    return Buffer.from(buffer).toString("base64");
  }
}
