import { captureDonation, isOrderId, toPublicStatus } from "@/lib/donations/process";
import { disabled, donationDeps, json, sameOrigin } from "@/lib/donations/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Captures an approved order and returns the server-verified status. The browser shows a thank-you
 * message only when this returns "completed".
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const deps = donationDeps();
  if (!deps) return disabled();
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  if (!isOrderId(id)) return json({ status: "not_found" }, 404);
  try {
    const result = await captureDonation(deps, id);
    const status = toPublicStatus(result.status);
    return json({ status }, status === "not_found" ? 404 : 200);
  } catch {
    console.error(JSON.stringify({ scope: "donations", event: "capture_route_failed", orderId: id }));
    return json({ status: "unknown" }, 502);
  }
}
