import "server-only";
// (server-only is aliased to an empty module in tests)
import en from "@/messages/en.json";
import type { Locale } from "./config";

export type { Dictionary } from "./types";
type Dictionary = typeof en;

const loaders: Record<Locale, () => Promise<{ default: unknown }>> = {
  en: async () => ({ default: en }),
  vi: () => import("@/messages/vi.json"),
  "zh-hans": () => import("@/messages/zh-hans.json"),
  "zh-hant": () => import("@/messages/zh-hant.json"),
  ja: () => import("@/messages/ja.json"),
  ko: () => import("@/messages/ko.json"),
  es: () => import("@/messages/es.json"),
  pt: () => import("@/messages/pt.json"),
  fr: () => import("@/messages/fr.json"),
  de: () => import("@/messages/de.json"),
  ru: () => import("@/messages/ru.json"),
  ar: () => import("@/messages/ar.json"),
  hi: () => import("@/messages/hi.json"),
  id: () => import("@/messages/id.json"),
  th: () => import("@/messages/th.json"),
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Deep-merges a translation over English so any missing key falls back to English. */
export function withFallback<T>(base: T, override: unknown): T {
  if (isPlainObject(base) && isPlainObject(override)) {
    const out: Record<string, unknown> = { ...base };
    for (const key of Object.keys(base)) {
      if (key in override) out[key] = withFallback((base as Record<string, unknown>)[key], override[key]);
    }
    return out as T;
  }
  if (Array.isArray(base)) return (Array.isArray(override) && override.length ? override : base) as T;
  if (typeof base === "string") return (typeof override === "string" && override.trim() ? override : base) as T;
  return base;
}

export async function getDictionary(locale: Locale): Promise<Dictionary> {
  if (locale === "en") return en;
  const mod = await loaders[locale]();
  return withFallback(en, mod.default);
}
