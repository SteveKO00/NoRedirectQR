import type { MetadataRoute } from "next";
import { defaultLocale, localeInfo, localePath, locales, pages } from "@/lib/i18n/config";
import { LANDING_LAST_UPDATED, landingPages } from "@/lib/landing/pages";
import { CONTENT_LAST_UPDATED, SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const localized = pages.flatMap((page) => {
    const languages: Record<string, string> = {};
    for (const l of locales) languages[localeInfo[l].tag] = `${SITE_URL}${localePath(l, page)}`;
    languages["x-default"] = `${SITE_URL}${localePath(defaultLocale, page)}`;
    return locales.map((locale) => ({
      url: `${SITE_URL}${localePath(locale, page)}`,
      lastModified: CONTENT_LAST_UPDATED,
      alternates: { languages },
    }));
  });
  // English-only landing pages: no hreflang alternates.
  const landing = landingPages.map((p) => ({ url: `${SITE_URL}/${p.slug}`, lastModified: LANDING_LAST_UPDATED }));
  return [...localized, ...landing];
}
