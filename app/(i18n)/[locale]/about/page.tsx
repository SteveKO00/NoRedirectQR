import type { Locale } from "@/lib/i18n/config";
import { pageMetadata } from "@/lib/metadata";
import { AboutPage } from "@/components/pages/InfoPages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return pageMetadata(locale as Locale, "about");
}

export default async function Page({ params }: Props) {
  const { locale } = (await params) as { locale: Locale };
  return <AboutPage locale={locale} />;
}
