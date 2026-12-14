import { pageMetadata } from "@/lib/metadata";
import { LegalPage } from "@/components/pages/InfoPages";

export const generateMetadata = () => pageMetadata("en", "terms");

export default function Page() {
  return <LegalPage locale="en" kind="terms" />;
}
