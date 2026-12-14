import "../../globals.css";
import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { RootDocument } from "@/components/layout/RootDocument";
import { defaultLocale, isLocale, locales } from "@/lib/i18n/config";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.filter((l) => l !== defaultLocale).map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffaf2" },
    { media: "(prefers-color-scheme: dark)", color: "#06080f" },
  ],
};

export default async function LocaleRootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || locale === defaultLocale) notFound();
  return <RootDocument locale={locale}>{children}</RootDocument>;
}
