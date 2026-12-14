import type { Locale } from "@/lib/i18n/config";
import { pageMetadata } from "@/lib/metadata";
import { HomePage } from "@/components/pages/HomePage";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return pageMetadata(locale as Locale, "");
}

export default async function Page({ params }: Props) {
  const { locale } = (await params) as { locale: Locale };
  return <HomePage locale={locale} />;
}
