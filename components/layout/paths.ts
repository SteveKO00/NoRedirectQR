import { defaultLocale, isLocale, pages, type Locale, type PageKey } from "@/lib/i18n/config";

/** Works out which page a pathname refers to, independent of its locale prefix. */
export function pageFromPathname(pathname: string): PageKey {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] && isLocale(segments[0]) && segments[0] !== defaultLocale) segments.shift();
  const candidate = segments[0] ?? "";
  return (pages as readonly string[]).includes(candidate) ? (candidate as PageKey) : "";
}

export const LANG_KEY = "nrq-lang";
export const LANG_BANNER_KEY = "nrq-lang-banner-dismissed";

export function rememberLocale(locale: Locale) {
  try {
    localStorage.setItem(LANG_KEY, locale);
  } catch {
    /* ignore */
  }
}
