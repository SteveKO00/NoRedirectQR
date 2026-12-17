import { LandingPage } from "@/components/pages/LandingPage";
import { landingPage } from "@/lib/landing/pages";
import { landingMetadata } from "@/lib/metadata";

const page = landingPage("safe-private-qr");

export const generateMetadata = () => landingMetadata(page);

export default function Page() {
  return <LandingPage page={page} />;
}
