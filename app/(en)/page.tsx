import { pageMetadata } from "@/lib/metadata";
import { HomePage } from "@/components/pages/HomePage";

export const generateMetadata = () => pageMetadata("en", "");

export default function Page() {
  return <HomePage locale="en" />;
}
