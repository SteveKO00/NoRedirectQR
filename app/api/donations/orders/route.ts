import { createDonationOrder, InputError } from "@/lib/donations/process";
import { disabled, donationDeps, json, sameOrigin } from "@/lib/donations/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Creates a PayPal order for a voluntary donation. The amount is validated and stored server-side. */
export async function POST(req: Request) {
  const deps = donationDeps();
  if (!deps) return disabled();
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  let body: { amount?: unknown; currency?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_request" }, 400);
  }
  try {
    const { orderId } = await createDonationOrder(deps, { amount: body?.amount, currency: body?.currency });
    return json({ id: orderId });
  } catch (e) {
    if (e instanceof InputError) return json({ error: "invalid_amount" }, 400);
    console.error(JSON.stringify({ scope: "donations", event: "create_failed" }));
    return json({ error: "create_failed" }, 502);
  }
}
