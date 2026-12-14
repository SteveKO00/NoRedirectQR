/**
 * Locale registry. To add a language: add an entry here, create messages/<code>.json
 * with every key from messages/en.json, then run `npm run test:i18n`.
 */
export const locales = [
  "en",
  "vi",
  "zh-hans",
  "zh-hant",
  "ja",
  "ko",
  "es",
  "pt",
  "fr",
  "de",
  "ru",
  "ar",
  "hi",
  "id",
  "th",
] as const;

export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export interface LocaleInfo {
  /** Native name shown in the language menu. */
  name: string;
  /** BCP 47 tag for <html lang> and hreflang. */
  tag: string;
  dir: "ltr" | "rtl";
  /** Open Graph locale. */
  og: string;
}

export const localeInfo: Record<Locale, LocaleInfo> = {
  en: { name: "English", tag: "en", dir: "ltr", og: "en_US" },
  vi: { name: "Tiếng Việt", tag: "vi", dir: "ltr", og: "vi_VN" },
  "zh-hans": { name: "简体中文", tag: "zh-Hans", dir: "ltr", og: "zh_CN" },
  "zh-hant": { name: "繁體中文", tag: "zh-Hant", dir: "ltr", og: "zh_TW" },
  ja: { name: "日本語", tag: "ja", dir: "ltr", og: "ja_JP" },
  ko: { name: "한국어", tag: "ko", dir: "ltr", og: "ko_KR" },
  es: { name: "Español", tag: "es", dir: "ltr", og: "es_ES" },
  pt: { name: "Português", tag: "pt", dir: "ltr", og: "pt_BR" },
  fr: { name: "Français", tag: "fr", dir: "ltr", og: "fr_FR" },
  de: { name: "Deutsch", tag: "de", dir: "ltr", og: "de_DE" },
  ru: { name: "Русский", tag: "ru", dir: "ltr", og: "ru_RU" },
  ar: { name: "العربية", tag: "ar", dir: "rtl", og: "ar_AR" },
  hi: { name: "हिन्दी", tag: "hi", dir: "ltr", og: "hi_IN" },
  id: { name: "Bahasa Indonesia", tag: "id", dir: "ltr", og: "id_ID" },
  th: { name: "ไทย", tag: "th", dir: "ltr", og: "th_TH" },
};

export const pages = ["", "about", "contact", "privacy", "terms"] as const;
export type PageKey = (typeof pages)[number];

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Path for a page in a locale. English lives at the root without a prefix. */
export function localePath(locale: Locale, page: PageKey = ""): string {
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  const path = `${prefix}${page ? `/${page}` : ""}`;
  return path || "/";
}

/** Maps a browser language tag (e.g. "zh-TW", "pt-BR") to a supported locale. */
export function matchLocale(tag: string): Locale | null {
  const lower = tag.toLowerCase();
  if (lower.startsWith("zh")) {
    if (/(hant|tw|hk|mo)/.test(lower)) return "zh-hant";
    return "zh-hans";
  }
  const primary = lower.split("-")[0];
  return isLocale(primary) ? primary : null;
}
