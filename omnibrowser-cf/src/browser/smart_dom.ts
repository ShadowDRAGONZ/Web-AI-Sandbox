import type { Page } from "@cloudflare/puppeteer";
import type { SmartInteractiveElement } from "../types/index.js";

/**
 * Rút gọn DOM & Đánh số nhãn Set-of-Marks chống tràn Token cho AI Agent
 */
export class SmartDomManager {
  public static async extractInteractiveTree(page: Page): Promise<{
    summary: string;
    elements: SmartInteractiveElement[];
  }> {
    return await page.evaluate(() => {
      const candidates = Array.from(
        document.querySelectorAll<HTMLElement>(
          "button, a, input, select, textarea, [role='button'], [role='link'], [onclick]"
        )
      );

      const items: any[] = [];
      let index = 1;

      for (const el of candidates) {
        // Chỉ lấy các phần tử đang hiển thị
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        if (
          rect.width === 0 ||
          rect.height === 0 ||
          style.display === "none" ||
          style.visibility === "hidden" ||
          style.opacity === "0"
        ) {
          continue;
        }

        const text = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("title") || "").trim().slice(0, 80);
        const tagName = el.tagName.toLowerCase();
        const type = el.getAttribute("type") || undefined;
        const role = el.getAttribute("role") || undefined;

        // Sinh selector đơn giản
        let selector = tagName;
        if (el.id) {
          selector = `#${el.id}`;
        } else if (el.className && typeof el.className === "string") {
          const firstClass = el.className.split(" ")[0];
          if (firstClass) selector = `${tagName}.${firstClass}`;
        }

        // Đánh dấu thuộc tính tạm thời vào DOM để click dễ dàng
        el.setAttribute("data-mcp-id", index.toString());

        items.push({
          id: index,
          tagName,
          type,
          role,
          text,
          selector,
          rect: {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          },
        });

        index++;
        if (items.length >= 80) break; // Giới hạn tối đa 80 elements chính
      }

      const summary = items
        .map((it) => `[#${it.id}] <${it.tagName}${it.type ? ` type="${it.type}"` : ""}> "${it.text}" (pos: ${it.rect.x},${it.rect.y})`)
        .join("\n");

      return { summary, elements: items };
    });
  }
}
