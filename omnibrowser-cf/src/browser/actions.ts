import type { Page } from "@cloudflare/puppeteer";

/**
 * Mô phỏng tương tác người dùng vật lý (Chuột, bàn phím)
 */
export class BrowserActionsManager {
  public static async click(page: Page, target: string | { x: number; y: number }): Promise<string> {
    if (typeof target === "object" && "x" in target && "y" in target) {
      await page.mouse.click(target.x, target.y);
      return `Clicked at coordinates (${target.x}, ${target.y})`;
    }

    const strTarget = target.trim();
    // Nếu target có dạng id:3 hoặc #3
    if (strTarget.startsWith("id:") || strTarget.startsWith("#id:") || /^#?\d+$/.test(strTarget)) {
      const num = strTarget.replace(/[^0-9]/g, "");
      const selector = `[data-mcp-id="${num}"]`;
      await page.waitForSelector(selector, { timeout: 5000 });
      await page.click(selector);
      return `Clicked element with MCP ID #${num}`;
    }

    // Click theo CSS selector thông thường
    await page.waitForSelector(strTarget, { timeout: 5000 });
    await page.click(strTarget);
    return `Clicked selector "${strTarget}"`;
  }

  public static async type(page: Page, target: string, text: string, options?: { clearFirst?: boolean; pressEnter?: boolean }): Promise<string> {
    let selector = target.trim();
    if (selector.startsWith("id:") || /^#?\d+$/.test(selector)) {
      const num = selector.replace(/[^0-9]/g, "");
      selector = `[data-mcp-id="${num}"]`;
    }

    await page.waitForSelector(selector, { timeout: 5000 });

    if (options?.clearFirst) {
      await page.click(selector, { clickCount: 3 });
      await page.keyboard.press("Backspace");
    }

    // Gõ phím mô phỏng người thật với delay 30-70ms
    await page.type(selector, text, { delay: 45 });

    if (options?.pressEnter) {
      await page.keyboard.press("Enter");
    }

    return `Typed ${text.length} characters into "${target}"`;
  }

  public static async scroll(page: Page, direction: "up" | "down" | "top" | "bottom", amountPx: number = 500): Promise<string> {
    return await page.evaluate((dir, px) => {
      if (dir === "top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (dir === "bottom") {
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      } else if (dir === "up") {
        window.scrollBy({ top: -px, behavior: "smooth" });
      } else {
        window.scrollBy({ top: px, behavior: "smooth" });
      }
      return `Scrolled ${dir} (scrollY: ${window.scrollY})`;
    }, direction, amountPx);
  }

  public static async hover(page: Page, target: string): Promise<string> {
    let selector = target.trim();
    if (selector.startsWith("id:") || /^#?\d+$/.test(selector)) {
      const num = selector.replace(/[^0-9]/g, "");
      selector = `[data-mcp-id="${num}"]`;
    }
    await page.hover(selector);
    return `Hovered on "${target}"`;
  }
}
