import type { MetadataRoute } from "next";
import { defaultLocale, localeInfo, localePath, locales, pages } from "@/lib/i18n/config";
import { CONTENT_LAST_UPDATED, SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.flatMap((page) => {
    const languages: Record<string, string> = {};
    for (const l of locales) languages[localeInfo[l].tag] = `${SITE_URL}${localePath(l, page)}`;
    languages["x-default"] = `${SITE_URL}${localePath(defaultLocale, page)}`;
    return locales.map((locale) => ({
      url: `${SITE_URL}${localePath(locale, page)}`,
      lastModified: CONTENT_LAST_UPDATED,
      alternates: { languages },
    }));
  });
}
