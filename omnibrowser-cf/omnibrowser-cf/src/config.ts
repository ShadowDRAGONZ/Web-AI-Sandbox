import type { CloudflareEnv } from "./types/index.js";

export function validateEnvironment(env: CloudflareEnv): void {
  if (!env.MYBROWSER) {
    throw new Error(
      "[Config Error] Thiếu Cloudflare Browser Rendering binding 'MYBROWSER'. " +
      "Hãy kiểm tra wrangler.jsonc hoặc kích hoạt Browser Rendering trong Cloudflare Dashboard -> Workers & Pages."
    );
  }
}

export const APP_CONFIG = {
  DEFAULT_VIEWPORT: {
    width: 1280,
    height: 720,
    deviceScaleFactor: 1,
  },
  DEFAULT_TIMEOUT_MS: 30000,
  MAX_CONSOLE_LOGS_BUFFER: 200,
  MAX_NETWORK_LOGS_BUFFER: 150,
  SCREENSHOT_QUALITY: 75,
};
