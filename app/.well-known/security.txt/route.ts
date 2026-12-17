import { owner, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** RFC 9116 allows at most one year; any production build refreshes the date. */
const EXPIRES_AFTER_DAYS = 360;

/**
 * Serves /.well-known/security.txt (RFC 9116) so people who find a security problem know where to report it.
 * The date is fixed at build time.
 */
export function GET() {
  if (!owner.contactEmail)
    return new Response("Not found\n", {
      status: 404,
      headers: { "content-type": "text/plain" },
    });
  const expires = new Date(Date.now() + EXPIRES_AFTER_DAYS * 86_400_000);
  expires.setUTCHours(0, 0, 0, 0);
  const body = [
    `Contact: mailto:${owner.contactEmail}`,
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: en, vi",
    `Canonical: ${SITE_URL}/.well-known/security.txt`,
    "",
  ].join("\n");
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
