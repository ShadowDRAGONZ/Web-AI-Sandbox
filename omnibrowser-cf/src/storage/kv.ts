import type { CloudflareEnv } from "../types/index.js";

/**
 * Quản lý lưu trữ Cookies và Session trên Cloudflare KV
 */
export class SessionVaultManager {
  private kv: KVNamespace | undefined;

  constructor(env: CloudflareEnv) {
    this.kv = env.SESSION_VAULT;
  }

  async saveCookies(sessionName: string, cookies: any[]): Promise<boolean> {
    if (!this.kv) return false;
    try {
      await this.kv.put(`cookies:${sessionName}`, JSON.stringify(cookies), {
        expirationTtl: 60 * 60 * 24 * 7, // Lưu 7 ngày
      });
      return true;
    } catch (err) {
      console.error("[SessionVault] Failed to save cookies:", err);
      return false;
    }
  }

  async loadCookies(sessionName: string): Promise<any[] | null> {
    if (!this.kv) return null;
    try {
      const data = await this.kv.get(`cookies:${sessionName}`);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.error("[SessionVault] Failed to load cookies:", err);
      return null;
    }
  }

  async clearSession(sessionName: string): Promise<boolean> {
    if (!this.kv) return false;
    try {
      await this.kv.delete(`cookies:${sessionName}`);
      return true;
    } catch (err) {
      console.error("[SessionVault] Failed to delete session:", err);
      return false;
    }
  }
}
