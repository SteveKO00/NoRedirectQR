import type { Metadata } from "next";
import { defaultLocale, localeInfo, localePath, locales, type Locale, type PageKey } from "./i18n/config";
import { getDictionary } from "./i18n/dictionaries";
import type { LandingPage } from "./landing/pages";
import { adsense, SITE_NAME, SITE_URL } from "./site";

export function alternates(locale: Locale, page: PageKey): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[localeInfo[l].tag] = `${SITE_URL}${localePath(l, page)}`;
  languages["x-default"] = `${SITE_URL}${localePath(defaultLocale, page)}`;
  return { canonical: `${SITE_URL}${localePath(locale, page)}`, languages };
}

const titleKeys: Record<PageKey, ["homeTitle" | "aboutTitle" | "contactTitle" | "privacyTitle" | "termsTitle", string]> = {
  "": ["homeTitle", "homeDescription"],
  about: ["aboutTitle", "aboutDescription"],
  contact: ["contactTitle", "contactDescription"],
  privacy: ["privacyTitle", "privacyDescription"],
  terms: ["termsTitle", "termsDescription"],
};

export async function pageMetadata(locale: Locale, page: PageKey): Promise<Metadata> {
  const dict = await getDictionary(locale);
  const [titleKey, descKey] = titleKeys[page];
  const rawTitle = dict.meta[titleKey];
  const title = page === "" ? rawTitle : `${rawTitle} — ${SITE_NAME}`;
  const description = dict.meta[descKey as keyof typeof dict.meta];
  const url = `${SITE_URL}${localePath(locale, page)}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: title },
    description,
    alternates: alternates(locale, page),
    applicationName: SITE_NAME,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url,
      locale: localeInfo[locale].og,
      alternateLocale: locales.filter((l) => l !== locale).map((l) => localeInfo[l].og),
      images: [{ url: "/og.png", width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
    robots: { index: true, follow: true },
    other: adsense.client ? { "google-adsense-account": adsense.client } : undefined,
  };
}

/** Metadata for an English-only landing page: canonical only, no hreflang alternates (no translations exist). */
export function landingMetadata(page: LandingPage): Metadata {
  const url = `${SITE_URL}/${page.slug}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: url },
    applicationName: SITE_NAME,
    openGraph: {
      type: page.kind === "guide" ? "article" : "website",
      siteName: SITE_NAME,
      title: page.title,
      description: page.description,
      url,
      locale: localeInfo.en.og,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: ["/og.png"] },
    robots: { index: true, follow: true },
    other: adsense.client ? { "google-adsense-account": adsense.client } : undefined,
  };
}
