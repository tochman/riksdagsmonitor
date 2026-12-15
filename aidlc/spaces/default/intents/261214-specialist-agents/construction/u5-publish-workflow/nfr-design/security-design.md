# Security Design: U5 `u5-publish-workflow`

Upstream: `nfr-requirements/security-requirements.md` (security-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

## Refinements

Where the design differs from a settled file, the code plan follows the design. These are all the places:

| Settled text | Refined to | Why |
|---|---|---|
| W2 and the state machine: the branch and the open pull request are read before the articles are prepared | They are read at the start of the push step, after preparing and before anything is pushed (§2) | The token must not be there while the renderer runs (NFR4.3) |
| BR3.2, tech-stack-decisions: the comparison lists the changed files, with a failure at 250 commits or 300 files | It gives only the common starting commit; the files are listed locally, without a limit, so that failure falls away (§4) | No answer can be cut short |
| NFR4.6, tech-stack-decisions: the pull request's text goes in through a file | Through standard input (§3). The test looks at the recorded input and arguments | No file to clean up; still no argument |
| NFR3.4: network error or 5xx | Unchanged for `gh api`. For `git ls-remote` and `git fetch`, which give no such code, every failure counts as a network error (reliability-design) | `git` has one exit code |
| BR2.3: ids by position | Given to the Swedish rendering before its own ids and links are made (§5) | The links on headings must match |
| functional-spec, changes to earlier units | One more: U1's redaction keeps a list of secrets instead of one (§2) | The token has two forms |

## 1. The workflow file (NFR4.1, NFR4.2, NFR4.4, NFR4.5, NFR4.9)

- `permissions: {}` at the top; `contents: read` for collect and analyse; `contents: write` and `pull-requests: write` for publish.
- The steps of every job: harden-runner, checkout (`ref: ${{ github.sha }}`, `fetch-depth: 1`, `persist-credentials: false`), setup-node 26, `npm ci --ignore-scripts`, download of the folder of the job before (not in collect), the command, upload with `if: always()`.
- `--ignore-scripts` is used in all three jobs. The builder checks first that `tsx` and the renderer work without install scripts; if one does not, that job runs `npm ci` and the workflow's comment says why. The key and the token are not there in either case.
- `secrets.ANTHROPIC_API_KEY` stands in the analyse command's step, `github.token` in the push step. `environment: newsroom` stands on analyse only.
- Inputs stand under `env:` of the collect command. `on: workflow_dispatch` gives `NEWSROOM_TRIGGER: manual`. The expression for the later schedule, `github.event_name == 'schedule' && 'scheduled' || 'manual'`, is in place now, and the test reads it.
- Each job has `if: github.ref == 'refs/heads/main'`, and publish also `github.event_name` as it is. The environment's branch rule is the lock (NFR4.9).
- The storage hosts stand once, in the workflow's `env:` as `STORAGE_HOSTS`, and each job's list is `${{ env.STORAGE_HOSTS }}` followed by its own hosts. They were read on 2026-12-15 from `https://api.github.com/meta` (`domains.actions_inbound.full_domains`), which names 140 storage hosts one by one besides its wildcards. The comment says how to renew the list. The hosts of collect are `ALLOWED_HOSTS` in `collect/hosts.ts`; the workflow test compares the two.

## 2. Two steps in the publish job (NFR4.3, NFR4.8; refines W2)

| Step | Command | Has the token | Does |
|---|---|---|---|
| Prepare | `npx tsx scripts/newsroom/publish/prepare.ts` | no | W2 steps 1 and 2, W3 for every article, the check that only allowed paths changed, the plan file `publish-plan.json` in the run folder |
| Push | `npx tsx scripts/newsroom/publish/push.ts` | yes | Where the branch stands, the open pull request, articles to keep, the commit, the push, the pull request, the final report |

- Push runs only when prepare wrote `ready=true`, one of two fixed words, to `GITHUB_OUTPUT`.
- "The start of the job" in BR3.4 is the start of push: the branch is read once there, before anything is written. An open pull request by someone else is then found after the articles were prepared, and still before anything is pushed.
- Push imports only `node:` modules, its own folder, `analyse/outcome.ts`, `analyse/summary.ts`, the run log and the shared types, and what these import. A test follows every import from `push.ts` and fails on any package, anything in `scripts/render-lib/`, `claude/client.ts`, `claude/gateway.ts` and `translate/translator.ts`. The run log's own imports of `claude/limits.ts` and `claude/prices.ts` are allowed. The one package in that process is `tsx`, which loads TypeScript.
- At its start, push copies the token to a local value and deletes it from `process.env`. `git` gets `GIT_CONFIG_COUNT=1`, `GIT_CONFIG_KEY_0=http.https://github.com/.extraheader` and `GIT_CONFIG_VALUE_0=AUTHORIZATION: basic <base64 of x-access-token:TOKEN>`; `gh` gets `GH_TOKEN`. Other child processes get neither. The token, that base64 text and the whole header value go into U1's redaction, which keeps one secret today and is extended to a list.
- `git` runs with `core.hooksPath=/dev/null`, so that a file left in `.git/hooks` does not run with the token.
- Push checks the plan again with its own guard: types from the fixed list, the date, and that each changed path is allowed. It does not trust that prepare did.

## 3. Commands (NFR4.5, NFR4.6, NFR4.8, NFR4.13)

- `runCommand(file, args, { input, env, timeoutMs })` uses `execFile` without a shell. It is the only use of `child_process` in `publish/`.
- `git` arguments are fixed words, the date, types, commit names that match 40 hexadecimal characters, and paths built in §4 of `logical-components.md`. Paths stand after `--`.
- `gh api` gets its body as JSON on standard input (`--input -`). Titles and text are never arguments.
- The only push is `push origin HEAD:refs/heads/newsroom/<date> --force-with-lease=refs/heads/newsroom/<date>:<commit or empty>`. An empty value means that the branch must not exist. A test reads every command the module can make: none has `main` as target, `merge`, `auto-merge` or `reviews`.
- Console lines go through U1's `safeConsole` and a function that makes one line of a text and puts a space in front of `::`. Error messages name the step from a fixed list.

## 4. Paths and the open pull request (NFR4.7, NFR4.11)

- `readRunDate(value)` accepts `YYYY-MM-DD` of a real day only. Every path, branch name and address is built by one module from that date and a type from the fixed list.
- Files are copied only when `lstat` says regular file and the resolved path is inside the outcome's folder, which itself must be `articles/<type>` in the run folder.
- **Comparison (BR3.2)**: GitHub's comparison gives only the common starting commit. Push then fetches that commit and the branch's commit with depth 1 and lists the differing paths itself with `git diff --name-only --no-renames -z`, so that a moved file shows at both places. If GitHub gives no common commit, the job fails before the push.
- For a type to keep, the folder and pages are taken with `git checkout <commit> -- <paths>`, or removed when they are gone there. First `git ls-tree` must show regular files only; a link or submodule fails the job, naming the path.
- The existing text of the pull request is split only at whole lines that are exactly `<!-- newsroom-run:<digits> -->` and `<!-- /newsroom-run:<digits> -->`. A start without its end, or a double mark, is kept as ordinary text.

## 5. Pages (NFR4.12, NFR9.1; refines BR2.2, BR2.3)

- `renderArticleHtml` gets one new input, `translatedMarkdown`, the whole text of `article.sv.md`. When it is there:
  1. The headings of both Markdown bodies are compared, and the two sections are cut from both (BR2.3).
  2. The English body is rendered as for the English page, and the ids and texts of its headings are read in order.
  3. The Swedish body is rendered with `renderMarkdownToHtml(body, { headingIds })`. A step after `rehype-raw` sets the n-th id on the n-th heading, and fails when the numbers differ. `rehypeSlugWithPrefix` leaves a heading with an id alone, `rehype-autolink-headings` then links to the English id, and the sanitising comes last as always.
- `applyScannabilityTransforms(html, lang, { hiddenTexts: false })` makes the table of contents and the footer and leaves out the three steps that add hidden English texts. `transformProgressiveDisclosure(html, { matchTitles })` gets the English level 2 titles by position for deciding what to fold; the summary shows the Swedish title. Icons go by id already. A test checks that every `href="#…"` of a Swedish page has its id.
- For such a page `renderArticlePages` passes neither `englishBriefMarkdown` nor `localizedBriefMarkdown`, so nothing can come from a brief. Title and description are handed to `computeArticleHeadMetadata` in the place of the brief's, from the Swedish front matter. `mergeLocalizedWithEnglish`, `localizeExecutiveBriefLead`, `enrichArticleMarkdownWithPoliticalContext` and `renderPoliticalContext` are not called. A test uses an English sample whose title, description, keywords and headings are unlike the Swedish ones, and finds none of them in the Swedish page.
- Title and description go the way of every other title and description: the existing length limits, `escapeHtml`, and the existing escape in JSON-LD, which writes the less-than sign as a backslash followed by `u003c`. Keywords come from the Swedish front matter when it has them; otherwise only the page type's own Swedish keywords are used.
- `checkPage(html, language)` reads the finished page with happy-dom, which is installed for the tests already. The window is made with script evaluation, script files, style files and frames turned off, and is closed after use; a test page with a script proves it. Besides BR2.4 it applies NFR4.12 to the article's text: the header and the `rm-article-body` elements. Scripts of the page frame are outside these and are compared with a page made from harmless text in the test.
- HTMLHint is called as a function with the rules in `.htmlhintrc`.
- The hostile sample article goes through the whole way in a test, in both languages.

## 6. What is said about oversight (NFR5.1, NFR6.1, NFR6.2, NFR4.10)

- The pull request's first lines say: written by AI, a person must read it before it is merged, change class Normal, nothing merges on its own.
- Texts from outcomes go through `markdownCell`: in a code span, names notify nobody, links are no links and marks are not whole lines.
- `checkOrigin(record)` in prepare looks at the two marks only when an article is ready (BR1.5). Both entry points pass their factory and its `origin` to their jobs; a test run passes a fake without it.

## 7. Tests (NFR7.1 to NFR7.3)

- `push` is tested against a bare git repository in a temporary folder, reached as `origin`, and a fake for `gh api` that keeps pull requests in memory.
- `prepare` is tested on a temporary copy of the needed folders, with the real aggregator, renderer and HTMLHint.
- Reference pages for NFR7.3 are made first, before any change in `scripts/render-lib/`, and stored gzipped under `tests/fixtures/newsroom/archive-pages/`. Time stamps are replaced by a fixed one on both sides.

## What this design does not cover

- A taken-over package that changes files between the two steps. Splitting publish into two jobs would close it, but needs a fourth job and a fourth handover; the risk is accepted as described in the requirements.
- A rule on GitHub that protects `main`. It is the maintainer's decision, since releases push there.
