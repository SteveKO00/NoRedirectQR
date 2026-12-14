import { pageMetadata } from "@/lib/metadata";
import { ContactPage } from "@/components/pages/InfoPages";

export const generateMetadata = () => pageMetadata("en", "contact");

export default function Page() {
  return <ContactPage locale="en" />;
}
