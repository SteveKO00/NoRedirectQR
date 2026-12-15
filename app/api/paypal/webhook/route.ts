import { handleWebhook } from "@/lib/donations/process";
import { disabled, donationDeps, json } from "@/lib/donations/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PayPal webhook receiver. Every delivery is signature-verified with PayPal, then the order is
 * re-fetched from PayPal and compared with the server's own record before anything is notified.
 * Non-2xx responses make PayPal retry the delivery.
 */
export async function POST(req: Request) {
  const deps = donationDeps();
  if (!deps) return disabled();
  const raw = await req.text();
  try {
    const result = await handleWebhook(deps, req.headers, raw);
    return json({ outcome: result.outcome }, result.httpStatus);
  } catch {
    console.error(JSON.stringify({ scope: "donations", event: "webhook_failed" }));
    return json({ outcome: "error" }, 500);
  }
}
