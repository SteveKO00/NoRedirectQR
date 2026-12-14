import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** All crawlers (search engines and AI crawlers alike) are allowed; nothing is blocked. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
