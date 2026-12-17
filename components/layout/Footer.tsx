import Link from "next/link";
import { localeInfo, localePath, locales, type Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/types";
import { landingPages, landingUi } from "@/lib/landing/pages";
import { LogoMark } from "./LogoMark";

export function Footer({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const info = [
    { href: localePath(locale, "about"), label: dict.meta.aboutTitle },
    { href: localePath(locale, "contact"), label: dict.meta.contactTitle },
    { href: localePath(locale, "privacy"), label: dict.meta.privacyTitle },
    { href: localePath(locale, "terms"), label: dict.meta.termsTitle },
  ];
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.2fr_1fr_1.6fr] lg:grid-cols-[1.2fr_1fr_1.2fr_1.6fr]">
        <div>
          <Link
            href={localePath(locale)}
            className="ix-logo inline-flex items-center gap-2 rounded-md font-semibold tracking-tight"
          >
            <LogoMark className="h-6 w-6" />
            <span translate="no">
              NoRedirect<span className="text-accent">QR</span>
            </span>
          </Link>
          <p className="mt-3 max-w-xs text-sm text-muted">{dict.footer.tagline}</p>
        </div>
        <nav aria-label={dict.footer.info}>
          <h2 className="text-sm font-semibold">{dict.footer.info}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {info.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-muted hover:text-fg">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {locale === "en" ? (
          // The guides exist in English only, so they are listed in the English footer only.
          <nav aria-label={landingUi.footerHeading}>
            <h2 className="text-sm font-semibold">{landingUi.footerHeading}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {landingPages.map((p) => (
                <li key={p.slug}>
                  <Link href={`/${p.slug}`} className="text-muted hover:text-fg">
                    {p.navLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <nav aria-label={dict.footer.languages}>
          <h2 className="text-sm font-semibold">{dict.footer.languages}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            {locales.map((l) => (
              <li key={l}>
                <a
                  href={localePath(l)}
                  hrefLang={localeInfo[l].tag}
                  lang={localeInfo[l].tag}
                  aria-current={l === locale ? "true" : undefined}
                  className={l === locale ? "font-medium text-accent" : "text-muted hover:text-fg"}
                >
                  {localeInfo[l].name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-muted sm:px-6 md:flex-row md:justify-between">
          <p>{format(dict.footer.rights, { year: new Date().getFullYear() })}</p>
          <p>{dict.footer.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
