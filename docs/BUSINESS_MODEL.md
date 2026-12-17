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
- Domain `noredirectqr.com`: bought by the owner at Cloudflare (price not recorded here).
- Donations (only if enabled): a Postgres database. Neon's Free plan (per Neon docs at the time of writing: no credit
  card, 1 GB storage per project, compute suspended when limits are exceeded) is sufficient for this volume.
  **Not provisioned; needs the owner's approval.** PayPal charges its own transaction fees on donations; Telegram is
  free.

## Principles

- The tool always stays usable without paying, donating or seeing a payment prompt first.
- The donation text describes an independent, free project with no accounts and no paid tier (owner's request,
  2026-12-16). Keep it true: update `messages/*.json → donate.text` if a paid tier, accounts or ads change that. The
  copy deliberately does not say "ad-free" (AdSense is implemented, only not configured) or "open source" (no
  license in the repo).
- Public contact: noredirectqr@gmail.com. No company name, address or financial details are published unless the
  owner provides them.
