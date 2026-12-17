import { adsense } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Serves /ads.txt only when a valid AdSense publisher ID is configured.
 * f08c47fec0942fa0 is Google's published certification authority ID for ads.txt.
 */
export function GET() {
  if (!adsense.client) return new Response("Not found\n", { status: 404, headers: { "content-type": "text/plain" } });
  const pub = adsense.client.replace(/^ca-/, "");
  return new Response(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
