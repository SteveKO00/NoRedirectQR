"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { localeInfo, localePath, matchLocale, type Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { LANG_BANNER_KEY, LANG_KEY, pageFromPathname, rememberLocale } from "./paths";

export type BannerTexts = Record<Locale, { text: string; switch: string; dismiss: string }>;

/**
 * Suggests (never forces) another language: the saved choice first, otherwise the
 * browser language on first visit. Crawlers and users always get the URL they asked for.
 */
export function LanguageBanner({ locale, texts }: { locale: Locale; texts: BannerTexts }) {
  const pathname = usePathname() ?? "/";
  const [suggested, setSuggested] = useState<Locale | null>(null);

  useEffect(() => {
    let target: Locale | null = null;
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved) {
        target = matchLocale(saved);
        if (target === locale) return;
      }
      if (!target && localStorage.getItem(LANG_BANNER_KEY)) return;
    } catch {
      /* storage unavailable: still allow a browser-language suggestion */
    }
    if (!target) {
      for (const tag of navigator.languages ?? [navigator.language]) {
        const m = matchLocale(tag);
        if (m) {
          target = m;
          break;
        }
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (target && target !== locale) setSuggested(target);
  }, [locale]);

  if (!suggested) return null;
  const t = texts[suggested];
  const info = localeInfo[suggested];

  function dismiss() {
    try {
      localStorage.setItem(LANG_BANNER_KEY, "1");
      localStorage.setItem(LANG_KEY, locale);
    } catch {
      /* ignore */
    }
    setSuggested(null);
  }

  return (
    <div lang={info.tag} dir={info.dir} className="border-b border-line bg-soft" role="region" aria-label={info.name}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6">
        <p className="flex-1">{format(t.text, { language: info.name })}</p>
        <div className="flex items-center gap-2">
          <a
            href={localePath(suggested, pageFromPathname(pathname))}
            hrefLang={info.tag}
            onClick={() => rememberLocale(suggested)}
            className="btn-primary rounded-md px-3 py-1.5 font-medium"
          >
            {t.switch}
          </a>
          <button type="button" onClick={dismiss} className="rounded-md px-3 py-1.5 text-muted hover:bg-bg hover:text-fg">
            {t.dismiss}
          </button>
        </div>
      </div>
    </div>
  );
}
