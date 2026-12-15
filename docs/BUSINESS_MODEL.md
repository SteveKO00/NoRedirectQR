# Business model

NoRedirectQR is free to use. There are no paid plans, accounts or feature limits.

## Income sources

| Source | Status | Notes |
| --- | --- | --- |
| Google AdSense | Implemented, **not configured** | Off until the owner adds a publisher ID and slot IDs. Approval is not guaranteed. Two slots, kept away from the tool's buttons and the donation section. |
| Voluntary donations (PayPal.Me link `mrkopaypal`) | Implemented, on by default in code | Optional; unlocks nothing. Payments are not verified by the site. Verified checkout exists but is not configured. See `PAYMENT_FLOW.md`. |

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
- The donation text says the site lacks funds and may have to shut down without support. This is the owner's
  statement (2026-12-15); it must stay true — update `messages/*.json → donate.text` if funding changes.
- Public contact: noredirectqr@gmail.com. No company name, address or financial details are published unless the
  owner provides them.
