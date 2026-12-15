import { isOrderId, syncOrder, toPublicStatus } from "@/lib/donations/process";
import { disabled, donationDeps, json } from "@/lib/donations/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Re-checks an order with PayPal (used while a payment is pending). Returns only a status. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const deps = donationDeps();
  if (!deps) return disabled();
  const { id } = await ctx.params;
  if (!isOrderId(id)) return json({ status: "not_found" }, 404);
  try {
    const result = await syncOrder(deps, id);
    const status = toPublicStatus(result.status);
    return json({ status }, status === "not_found" ? 404 : 200);
  } catch {
    return json({ status: "unknown" }, 502);
  }
}
