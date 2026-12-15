# Business model

NoRedirectQR is free to use. There are no paid plans, accounts or feature limits.

## Income sources

| Source | Status | Notes |
| --- | --- | --- |
| Google AdSense | Implemented, **not configured** | Off until the owner adds a publisher ID and slot IDs. Approval is not guaranteed. Two slots, kept away from the tool's buttons and the donation section. |
| Voluntary donations (PayPal) | Implemented, **not configured** | Optional; unlocks nothing; the site does not depend on or promise anything for a donation. See `PAYMENT_FLOW.md`. |

No other ad networks, affiliate links, tracking or data sales. Adding any of these requires an explicit decision by
the owner and updates to the Privacy Policy and these docs.

## Costs (known)

- Vercel: project on the owner's team; plan and limits are whatever that account has (not verified here).
- Domain `noredirectqr.com`: owner's registrar.
- Donations (only if enabled): a Postgres database. Neon's Free plan (per Neon docs at the time of writing: no credit
  card, 1 GB storage per project, compute suspended when limits are exceeded) is sufficient for this volume.
  **Not provisioned; needs the owner's approval.** PayPal charges its own transaction fees on donations; Telegram is
  free.

## Principles

- The tool always stays usable without paying, donating or seeing a payment prompt first.
- No false urgency, no claims that the site will shut down without donations.
- Public contact: noredirectqr@gmail.com. No company name, address or financial details are published unless the
  owner provides them.
