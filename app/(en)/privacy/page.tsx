import { pageMetadata } from "@/lib/metadata";
import { LegalPage } from "@/components/pages/InfoPages";

export const generateMetadata = () => pageMetadata("en", "privacy");

export default function Page() {
  return <LegalPage locale="en" kind="privacy" />;
}
