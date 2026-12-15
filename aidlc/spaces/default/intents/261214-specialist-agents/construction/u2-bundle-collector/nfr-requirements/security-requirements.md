# Security Requirements: U2 `u2-bundle-collector`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR2.3, BR3.4, BR4.1) and `inception/requirements-analysis/requirements.md` (requirements: NFR4, NFR5). U1's security requirements (secret handling, redaction, the process guard) apply unchanged and are not repeated.

## Data protection (NFR5)

- **NFR5.3** The bundle holds only public data: the BundleDocument fields from data.riksdagen.se, the val.se result files, and the IMF, SCB and Riksbank figures (BR2.3). Collect never opens a Supabase client, never reads `SUPABASE_*` variables, and reads no member or reader data. Measured: a test fails if any file under `scripts/newsroom/collect/` imports a Supabase module or reads a `SUPABASE_` variable, and a test checks that a source record with extra fields is reduced to the BundleDocument fields.
- **NFR5.4** Text fetched from outside (document text, val.se files, context responses) is data, never instructions. Collect writes it only into JSON string fields, never into a prompt template, file name or shell command. File names in the run folder come only from fixed names and the validated `dokId` pattern `^[A-Za-z0-9_-]+$`. Measured: a test with a `dokId` holding `../` or a space is refused.

## Secrets and permissions (NFR4)

- **NFR4.5** The collect job needs no secret. It has no `ANTHROPIC_API_KEY` and no write token, and runs with `permissions: contents: read`. The MCP server address and the val.se result addresses are plain configuration, not secrets. The IMF key, if the existing client uses one, is read the way that client reads it today. Measured: the workflow contract test in U5 (NFR4.3 in U1 covers that test).
- **NFR4.6** Collect fetches only from a fixed allow-list of hosts. Any other host is refused before the request.

  | Host | Used for |
  |---|---|
  | `riksdag-regering-ai.onrender.com` | the Riksdag MCP server (`DIRECT_MCP_SERVER_URL`): documents, details, votes, calendar |
  | `www.imf.org`, `api.imf.org` | the IMF client |
  | `scb-mcp.onrender.com` | the SCB client |
  | `www.riksbank.se` | the Riksbank fetch |
  | `www.val.se` | the election run's result files |

  No call goes to `data.riksdagen.se`, because all Riksdag data comes through the MCP server. The `sourceUrl` of a BundleDocument still points there for readers, but it is never fetched. Measured: a test with an address on another host is refused, and a test checks the list against the clients' configured addresses.

## Input checks

- **NFR4.7** Every workflow input is checked before use: the date (ISO, not after the run date), the election flag (a boolean), and the trigger (BR1.2, BR1.3). A bad input fails the job before any fetch. Measured: unit tests per bad input.
