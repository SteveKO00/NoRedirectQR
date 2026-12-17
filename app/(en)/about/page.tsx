import { pageMetadata } from "@/lib/metadata";
import { AboutPage } from "@/components/pages/InfoPages";

export const generateMetadata = () => pageMetadata("en", "about");

export default function Page() {
  return <AboutPage locale="en" />;
}
