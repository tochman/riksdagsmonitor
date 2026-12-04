# Test Instructions: Documentation Changes

## Framework and setup

This step changes documentation only (C1). Adding a test file would add code, so the tests are 7 command-line checks. They need only `git`, `grep`, `xargs` and `ls`.

- No `npm install` is needed. `node_modules` is absent in this workspace, and no npm script is used.
- Run every command from the repository root.
- Each check states its pass condition. Run the checks on the unchanged tree first (Red, plan Step 3), then after the edits (Green, Step 12, and again in Step 13).

## Checks: this step's tests, scoped to the documents it changes

### Check 1: no cited code path is missing (B4; FR10, NFR9)

```bash
grep -ohE "(scripts|src|js|tests|cypress|dashboard|data|cia-data|schemas)/[A-Za-z0-9_./-]+\.(ts|js|mjs|cjs|json|csv|py|sh)" ARCHITECTURE.md FLOWCHART.md STATEDIAGRAM.md MINDMAP.md SWOT.md BCPPlan.md TESTING.md TRANSLATION_GUIDE.md Article-Generation.md cia-data/README.md analysis/README.md | sort -u | xargs ls -d 2>&1 >/dev/null
```

- **Pass:** no output. Each line printed is a cited path that does not exist.
- **Red:** expected to fail, listing the missing paths summarised in the plan's inventory rows.

### Check 2: no link points to an ISMS file that no longer exists (B5; FR9.3)

```bash
grep -nE "ISMS-PUBLIC/blob/main/(Incident_Response_Policy|ISO_27001_Annex_A|NIST_CSF_Mapping|CIS_Controls_v8\.1|GDPR_Compliance|EU_AI_Act_Compliance)\.md" SECURITY_ARCHITECTURE.md THREAT_MODEL.md
```

- **Pass:** no output, exit code 1.
- **Red:** 7 lines (`SECURITY_ARCHITECTURE.md:139`, `THREAT_MODEL.md:3298` to `3302` and `3337`).

### Check 3: the deleted and archived documents are gone, and nothing links to them (B2, B3; FR10.1)

```bash
ls PROJECT_DELIVERY_SUMMARY.txt docs/JSDOC_README.md cia-data/ANALYSIS_SUMMARY.md cia-data/IMPLEMENTATION_SUMMARY.md analysis/audits/headers-footers-inventory.md SwedishElection2026PoliticalAttacks.md media-framing-analysis.md
```

```bash
git grep -nE "\]\((\./)?(media-framing-analysis|SwedishElection2026PoliticalAttacks)\.md|PROJECT_DELIVERY_SUMMARY|JSDOC_README|(IMPLEMENTATION|ANALYSIS)_SUMMARY\.md|headers-footers-inventory\.md" -- ':!aidlc' ':!analysis/templates' ':!scripts/audits'
```

- **Pass:** the first command reports "No such file or directory" for all 7 paths. The second prints nothing.
  - The second command leaves out `analysis/templates/`, whose `media-framing-analysis.md` links point to the artifact template of the same name, and `scripts/audits/`, which writes the inventory file.
- **Red:** all 7 files exist.

### Check 4: the corrected facts are no longer stated (B7, Step 11; NFR9)

```bash
grep -nE "Opus 4\.8|91 skills|1-hour cache|2,669\+ files" README.md ARCHITECTURE.md WORKFLOWS.md AGENTS.md SKILLS.md
```

```bash
grep -n "14 article types" aidlc/spaces/default/intents/261204-legacy-discovery/inception/requirements-analysis/requirements.md
```

- **Pass:** both print nothing.
- **Red:** the first prints the lines found when the plan was written (README lines 23, 133, 158, 246, 270, 288 and 511, `ARCHITECTURE.md:1043`, `WORKFLOWS.md:718`, plus the `AGENTS.md` and `SKILLS.md` counts). The second prints FR4.3.
- **Manual part (no grep can show this):** `RELEASE_PROCESS.md` no longer says that a release deploys to S3. A reviewer reads its deploy section.

### Check 5: the protected documents still exist (FR9.5; `project.md` Forbidden)

```bash
ls SECURITY_ARCHITECTURE.md THREAT_MODEL.md FUTURE_SECURITY_ARCHITECTURE.md ARCHITECTURE.md
```

- **Pass:** all 4 are listed, with exit code 0. This passes before and after.

### Check 6: no new Markdown file, and nothing outside documentation changed (FR11.3, FR10.3, C1, C3)

```bash
git status --porcelain --untracked-files=all -- '*.md' ':!aidlc' ':!.claude'
```

```bash
git status --porcelain --untracked-files=all -- ':!*.md' ':!*.txt' ':!aidlc' ':!.claude' ':!.thadeus' ':!aidlc.settings.json' ':!.gitignore'
```

```bash
git diff -U0 -- Article-Generation.md
```

- **Pass:**
  - The first command shows only `M` (modified) and `D` (deleted) lines, never `??` (new).
  - The second shows nothing. The excluded paths are the AI-DLC workspace files that were already uncommitted before this work.
  - The third shows no hunk inside lines 178 to 197, the generated article-types block.
- Before the edits, all three show nothing for documentation.

### Check 7: the README carries the approved statement, and the summary report exists (FR11.1, FR11.2)

```bash
grep -c "## 🎯 What Riksdagsmonitor is" README.md
```

```bash
grep -c "Documentation review, December 2026" ARCHITECTURE.md
```

- **Pass:** each prints `1`.
- **Red:** each prints `0`.

## Coverage targets

- The project's coverage floor (lines 80, statements 80, functions 70, branches 70 in `vitest.config.js`) is measured by Build and Test on the full suite. This step changes no code or test, so coverage cannot move.
- Build and Test, and CI on the pull request (`javascript-testing.yml`), run the full suite. No check here touches the coverage threshold.

## Mocking and test data

None. The checks read the real documents in the working tree. ISMS file names were taken read-only from the public `Hack23/ISMS-PUBLIC` repository on 2026-12-04 and are listed in the plan, so the checks need no network.
