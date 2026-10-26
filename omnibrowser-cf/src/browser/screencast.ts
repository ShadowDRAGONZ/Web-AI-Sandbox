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
    return buffer as Uint8Array;
  }

  public static async captureBase64(page: Page, quality: number = APP_CONFIG.SCREENSHOT_QUALITY): Promise<string> {
    const buffer = await this.captureJpeg(page, quality);
    // Convert Uint8Array to base64
    let binary = "";
    const len = buffer.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(buffer[i]);
    }
    return btoa(binary);
  }
}
