"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { localeInfo, localePath, locales, type Locale } from "@/lib/i18n/config";
import { pageFromPathname, rememberLocale } from "./paths";

export function LanguageMenu({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? "/";
  const page = pageFromPathname(pathname);
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function onPointer(e: PointerEvent) {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        className="flex h-10 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-2.5 sm:gap-2 sm:px-3 text-sm font-medium transition-colors hover:border-line-strong hover:bg-soft [&::-webkit-details-marker]:hidden"
        aria-label={`${label}: ${localeInfo[locale].name}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
        <span className="hidden max-w-[7rem] truncate sm:inline">{localeInfo[locale].name}</span>
        <span className="font-mono text-xs uppercase sm:hidden">
          {locale === "zh-hans" ? "简" : locale === "zh-hant" ? "繁" : locale}
        </span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 opacity-70" fill="currentColor">
          <path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.6" fill="none" />
        </svg>
      </summary>
      <ul
        className="card absolute end-0 z-50 mt-2 grid max-h-[70vh] w-[min(18rem,calc(100vw-2rem))] grid-cols-1 gap-0.5 overflow-auto p-1.5 shadow-xl sm:w-[22rem] sm:grid-cols-2"
        aria-label={label}
      >
        {locales.map((l) => (
          <li key={l}>
            <a
              href={localePath(l, page)}
              hrefLang={localeInfo[l].tag}
              lang={localeInfo[l].tag}
              aria-current={l === locale ? "true" : undefined}
              onClick={() => rememberLocale(l)}
              className={`block rounded-md px-3 py-2 text-sm transition-colors hover:bg-soft ${
                l === locale ? "bg-accent-soft font-semibold text-accent" : ""
              }`}
            >
              {localeInfo[l].name}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
