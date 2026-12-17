import Link from "next/link";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { LanguageMenu } from "./LanguageMenu";
import { LogoMark } from "./LogoMark";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const home = localePath(locale);
  const links = [
    { href: `${home === "/" ? "" : home}/#generator`, label: dict.nav.generator },
    { href: `${home === "/" ? "" : home}/#guides`, label: dict.nav.guide },
    { href: `${home === "/" ? "" : home}/#faq`, label: dict.nav.faq },
    { href: localePath(locale, "about"), label: dict.nav.about },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Link href={home} className="ix-logo flex items-center gap-2 rounded-md font-semibold tracking-tight" aria-label={`NoRedirectQR — ${dict.nav.home}`}>
          <LogoMark />
          <span className="text-[1.05rem] whitespace-nowrap max-[360px]:sr-only" translate="no">
            NoRedirect<span className="text-accent">QR</span>
          </span>
        </Link>

        <nav aria-label={dict.nav.mainNav} className="ms-6 hidden md:block">
          <ul className="flex items-center gap-1 text-sm">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="rounded-md px-3 py-2 text-muted transition-colors hover:bg-soft hover:text-fg">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
          <LanguageMenu locale={locale} label={dict.nav.language} />
          <ThemeToggle toDark={dict.nav.themeToDark} toLight={dict.nav.themeToLight} />
          <details className="relative md:hidden">
            <summary
              className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-line hover:bg-soft [&::-webkit-details-marker]:hidden"
              aria-label={dict.nav.menu}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </summary>
            <nav aria-label={dict.nav.mainNav} className="card absolute end-0 z-50 mt-2 w-56 p-1.5 shadow-xl">
              <ul>
                {links.map((l) => (
                  <li key={l.href}>
                    <a href={l.href} className="block rounded-md px-3 py-2.5 text-sm hover:bg-soft">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
