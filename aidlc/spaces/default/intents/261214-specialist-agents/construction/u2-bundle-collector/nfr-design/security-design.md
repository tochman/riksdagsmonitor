# Security Design: U2 `u2-bundle-collector`

Upstream: `nfr-requirements/security-requirements.md` (security-requirements: NFR4.5 to NFR4.7, NFR5.3, NFR5.4), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec). U1's security design (redaction, process guard) is reused unchanged.

## 1. Public data only (NFR5.3)

- **Field projection.** `toBundleDocument(row, details)` builds the BundleDocument from a fixed list of fields. It never spreads the source object. Any other field is dropped, and a test feeds a row with extra fields to prove it.
- **No Supabase.** The merged ESLint block (§6) forbids imports matching `@supabase/*` and `**/supabase/**` in `scripts/newsroom/collect/**` and `scripts/newsroom/bundle/**`. A unit test greps those folders for `SUPABASE_` as a second check.

## 2. Fetched text is data (NFR5.4)

- Fetched text goes only into JSON string fields, written with `JSON.stringify`.
- File names come only from a fixed table (`bundle.json`, the four type folders, `context/<name>.json`, `election-cycle/...`).
- A `dokId` is checked against `^[A-Za-z0-9_-]+$` before it is used anywhere, and a row with a bad `dokId` is dropped and noted.
- No fetched text is ever passed to a shell, `eval`, or a template that runs code.

## 3. Host allow-list for every request (NFR4.6)

The existing clients call `globalThis.fetch` themselves with default redirect handling, so a wrapper around collect's own calls would not cover them (review-01 R-04). Collect's entry point therefore replaces `globalThis.fetch` for the collect process, once and before any client is built, with `installGuardedFetch(allowList)` from `scripts/newsroom/collect/guarded-fetch.ts`. For **every** request in the process, made by collect or by any client, it:

1. parses the URL and requires `https:`;
2. requires the hostname to be exactly one of the allow-list in `hosts.ts`;
3. sets `redirect: 'manual'`, and treats a 3xx reply as an error `RedirectRefused`, so an allowed host cannot forward a request elsewhere;
4. merges the current phase signal (performance-design §1);
5. wraps the response body so that reading more than 5 MB throws `ResponseTooLarge` (scalability-design).

A refused request throws `HostNotAllowed` before any network access. Further rules:

- **MCP address.** Collect builds the MCP client with the fixed `DIRECT_MCP_SERVER_URL` (`https://riksdag-regering-ai.onrender.com/mcp`) and never with the `http://` gateway address. Environment overrides of the MCP, IMF or SCB address are not read by collect. Even if a client reads one internally, the guarded fetch refuses any host that is not on the list.
- **Node https fallback.** The MCP transport's Node `https.request` fallback (performance-design §1) uses the same URL. Collect checks that URL against the allow-list when it builds the client, so the fallback can only reach the allowed host.
- **Arbitrary-URL methods.** The MCP client's `fetchExternalUrlContent` and `fetchGovernmentDocumentContent` take any address. They are banned in `scripts/newsroom/collect/**` with `no-restricted-syntax` on those member names, and the guarded fetch would refuse an unlisted host anyway.
- **Contract test.** A contract test reads the clients' configured addresses (`DIRECT_MCP_SERVER_URL`, the IMF and SCB defaults, the Riksbank target check) and checks each host is on the list.

## 4. No secrets, read-only (NFR4.5)

Collect reads no secret. The collect job has `permissions: contents: read` and has no `ANTHROPIC_API_KEY`. Both are checked by U5's workflow contract test, which reads the workflow file. Collect itself does **not** read `ANTHROPIC_API_KEY`, not even to check that it is absent, because U1's ESLint rule allows that variable only in `claude/client.ts` (review-01 R-05). The import-graph test in performance-design §3 makes sure collect cannot reach the Claude client.

## 5. Inputs (NFR4.7)

`parseRunRequest(env, clock)` reads `NEWSROOM_TRIGGER`, `NEWSROOM_DATE` and `NEWSROOM_ELECTION`, and returns a checked `RunRequest` or throws `InvalidRunRequest`. Collect throws before the wake-up, so a bad input makes no network call. There is one test per bad input.

## 6. ESLint blocks (review-01 R-06)

ESLint flat config replaces a rule's options when a later block names the same rule. It does not merge them. So the new block for `scripts/newsroom/collect/**` and `scripts/newsroom/bundle/**` repeats U1's restricted paths and patterns (`@anthropic-ai/*`, the `ANTHROPIC_API_KEY` syntax rule, dynamic import) in the same lists as the new ones (`@supabase/*`, `**/supabase/**`, `**/newsroom/claude/**`, the arbitrary-URL methods). The shared lists are kept in one constant inside `eslint.config.js`, so the two blocks cannot drift apart. A lint test runs ESLint on small fixture files and checks that each banned item is still reported in the collect folders.
