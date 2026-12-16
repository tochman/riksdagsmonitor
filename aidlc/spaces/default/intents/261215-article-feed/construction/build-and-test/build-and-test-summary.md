# Build and Test Summary: article feed (US-0210)

The site builds, all tests that ran passed, and every target is met. Details are in `test-results.md`.

## Tests by type

- Unit tests, with fakes for the receiver and the site: `tests/article-feed/`, `tests/newsroom/`
- Tests of the deploy workflow's content: `tests/workflows/deploy-netlify.test.ts`
- No separate integration, performance or security instructions, as the test strategy is Minimal

The coverage floor applies to the whole project. This work has no floor of its own.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1 | requirements.md | Secrets of at least 32 characters, and no secret or address in code, log or feed | Shorter secrets are refused; the log names only the subscriber's name | `tests/article-feed/notify.test.ts`, full suite | build-and-test | Met |
| NFR2 | requirements.md | The site build fails if the feed cannot be built | The feed is the last command of `postbuild`, and it throws on faulty input | `tests/article-feed/build.test.ts`, `package.json` | build-and-test | Met |
| NFR3 | requirements.md | No article file over 1 MB | The largest is 61,014 bytes; a larger file stops the build | Built feed | build-and-test | Met |
| NFR4 | requirements.md | At most 5 minutes in all and 10 seconds per try | No try starts after 4.5 minutes; 10 seconds per try | `tests/article-feed/notify.test.ts` | build-and-test | Met |
| NFR5 | requirements.md | Tests first, and coverage at or above 80/80/70/70 | 93.5% lines, 92.08% statements, 95.05% functions, 83.13% branches | `npm run test:coverage`, exit code 0 | build-and-test | Met |
| NFR6 | requirements.md | Existing pages unchanged, and existing tests pass | 1,049 pages and 392 texts identical apart from build times; 0 failed tests | Comparison and full suite in `test-results.md` | build-and-test | Met |
| SUITE | Testing Contract | The existing suite stays green | 0 failed | `test-results.md` | build-and-test | Met |
| CI | team.md | Tests run in CI before merge | Not applicable here | The plan runs no CI Pipeline; the project's existing checks run on the pull request | none | N/A |

## Readiness

- **Build and tests:** ready.
- **Deployment:** the code is ready for a pull request. A deploy also needs the Netlify settings in GitHub to be right: the deploy of 2026-12-15 was refused with "Project not found".

## Shown only by a real deploy

- That Netlify applies the headers of `netlify.toml`. The deploy checks this on the test address and publishes nothing if a header is missing.
- That the changed deploy steps run on GitHub with Node 26. Their content is tested, but they have not been run.
- Real notifications. None are sent until a subscriber is added.
