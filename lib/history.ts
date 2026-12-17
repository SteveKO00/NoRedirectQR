"use client";

import type { FormState, QrType } from "./qr/payload";
import type { StyleState } from "./qr/style";

export const HISTORY_KEY = "nrq-history-v1";
export const HISTORY_ENABLED_KEY = "nrq-history-enabled";
export const HISTORY_SECRETS_KEY = "nrq-history-secrets";
export const HISTORY_LIMIT = 10;
/** Largest logo data URL kept in history (characters). Bigger logos are dropped. */
export const HISTORY_LOGO_MAX = 150_000;

export interface HistoryItem {
  id: string;
  createdAt: number;
  type: QrType;
  label: string;
  payload: string;
  form: FormState[QrType];
  style: StyleState;
  passwordOmitted?: boolean;
  logoOmitted?: boolean;
}

export type SaveResult = "ok" | "full" | "unavailable";

export function storageAvailable(): boolean {
  try {
    const k = "__nrq_test__";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

export function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function writeFlag(key: string, value: boolean) {
  try {
    if (value) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function isItem(v: unknown): v is HistoryItem {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return typeof o.id === "string" && typeof o.type === "string" && typeof o.payload === "string" && !!o.form && !!o.style;
}

export function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isItem).slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

export function saveHistory(items: HistoryItem[]): SaveResult {
  try {
    if (items.length === 0) localStorage.removeItem(HISTORY_KEY);
    else localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, HISTORY_LIMIT)));
    return "ok";
  } catch (e) {
    if (e instanceof DOMException && (e.name === "QuotaExceededError" || e.code === 22)) return "full";
    return "unavailable";
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
}

export function makeLabel(type: QrType, form: FormState[QrType], payload: string): string {
  const f = form as unknown as Record<string, string>;
  let label = payload;
  if (type === "wifi") label = f.ssid;
  else if (type === "email") label = f.to;
  else if (type === "vcard") label = [f.firstName, f.lastName].filter(Boolean).join(" ") || f.organization;
  label = (label || "").replace(/\s+/g, " ").trim();
  return label.length > 60 ? `${label.slice(0, 57)}…` : label;
}
