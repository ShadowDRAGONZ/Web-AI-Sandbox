import type { BrowserWorker } from "@cloudflare/puppeteer";

/**
 * Cloudflare Worker Bindings
 */
export interface CloudflareEnv {
  MYBROWSER: BrowserWorker;
  SESSION_VAULT?: KVNamespace;
  ASSETS?: Fetcher;
}

/**
 * Cấu trúc Log của Console DevTools (F12)
 */
export interface ConsoleLogEntry {
  type: "log" | "warn" | "error" | "info" | "debug" | string;
  text: string;
  timestamp: number;
}

/**
 * Cấu trúc Intercept Network Request
 */
export interface NetworkTrafficEntry {
  id: string;
  url: string;
  method: string;
  resourceType: string;
  status?: number;
  timestamp: number;
}

/**
 * Element có thể tương tác trên Smart DOM (Set-of-Marks)
 */
export interface SmartInteractiveElement {
  id: number;
  tagName: string;
  type?: string;
  role?: string;
  text: string;
  selector: string;
  ariaLabel?: string;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

/**
 * Trạng thái phiên làm việc hiện tại của Browser
 */
export interface BrowserSessionState {
  currentUrl: string;
  title: string;
  isHeadless: boolean;
  isHumanInterventionRequested: boolean;
  interventionReason?: string;
  lastActiveTime: number;
}
