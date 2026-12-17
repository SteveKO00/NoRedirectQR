import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { localeInfo, locales, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { adsense } from "@/lib/site";
import { AdSenseScript } from "@/components/ads/AdSenseScript";
import { HashSectionOpener } from "@/components/content/HashSectionOpener";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { LanguageBanner, type BannerTexts } from "./LanguageBanner";
import { themeInitScript } from "./ThemeToggle";

const inter = Inter({
  subsets: ["latin", "latin-ext", "vietnamese", "cyrillic", "greek"],
  display: "swap",
  variable: "--font-inter",
});

async function bannerTexts(): Promise<BannerTexts> {
  const entries = await Promise.all(locales.map(async (l) => [l, (await getDictionary(l)).langBanner] as const));
  return Object.fromEntries(entries) as BannerTexts;
}

export async function RootDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  const dict = await getDictionary(locale);
  const info = localeInfo[locale];
  return (
    <html lang={info.tag} dir={info.dir} className={inter.variable} suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element -- App Router root layout */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {adsense.client ? <AdSenseScript client={adsense.client} /> : null}
      </head>
      <body className="bg-bg text-fg antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-elev focus:px-4 focus:py-2"
        >
          {dict.nav.skip}
        </a>
        <LanguageBanner locale={locale} texts={await bannerTexts()} />
        <Header locale={locale} dict={dict} />
        <main id="main">{children}</main>
        <Footer locale={locale} dict={dict} />
        <HashSectionOpener />
      </body>
    </html>
  );
}
