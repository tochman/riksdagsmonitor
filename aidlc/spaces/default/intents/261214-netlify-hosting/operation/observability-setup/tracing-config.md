# Tracing: Netlify hosting (US-0906)

No tracing is added, as `../../construction/infrastructure-design/monitoring-design.md` decides. The pages are static files. A call to `/api/*` passes through one function, which then uses the database and, for billing, Stripe.

## Following one request by hand

1. Find the request in Supabase's function log by its time and address (`log-queries.md`).
2. Take its `execution_id`. The function's own messages carry the same one; this was tried on a failed request on 2026-12-16.
3. Look in the sign-in or database log at the same second.

Netlify's part of the journey is not logged here. If Supabase has no line for a request, it stopped at Netlify or never left the browser.

## When to reconsider

When one action passes through several functions, or when slow answers cannot be explained from the function log. `performance-design.md` sets no speed target today.

## Sources

- `../../construction/infrastructure-design/monitoring-design.md`, `infrastructure-specification.md`.
- `../../construction/nfr-design/performance-design.md`, `reliability-design.md`, `security-design.md`.
