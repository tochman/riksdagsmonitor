# Intent Capture: Questions

## Sources

- [desc] Initial description: "UI redesign (US-0403): we need a plan that allows us to effectively work with UI design. Based on the personas that are identified as users of the system, we want to present content and navigation that suites they needs. The plan should include the Anthropic design skill, and we use it for the UI redesign (US-0403)."
- [scope] Workflow-selected scope: `bugfix`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content. [Q11; `CONTRIBUTING.md`, `.github/copilot-instructions.md`] (affirmed 2026-12-04)"
- [memory:M2] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS leave production deploys (`deploy-s3.yml`) and releases (`release.yml`) to the maintainer (repo owner) to dispatch. [Q7] (affirmed 2026-12-04)"

## Q1. [Product owner] What is wrong with today's interface? (select all that apply)

The redesign should fix real problems, so this tells us what "better" means.

A. It is cluttered: too many sections, badges and links compete for attention
B. It is hard to find things: navigation does not lead each kind of visitor to what they came for
C. The "political intelligence" framing and dense dashboards put off readers who are not experts
D. It looks dated and inconsistent from page to page
E. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] Which audience matters most for this first version?

The README names three audiences: citizens and voters, journalists and researchers, and teachers and students. When their needs conflict (for example depth versus simplicity), this decides which way the design leans.

A. Citizens and voters
B. Journalists and researchers
C. Teachers and students
D. All three equally
E. Not yet defined
X. Other (please specify)

[Answer]: D

## Q3. [Product owner] How will we know the redesign worked? (select all that apply)

These become the measurable success criteria for the work.

A. From the homepage, each audience reaches the content it came for in three clicks or fewer
B. Every redesigned page still meets WCAG 2.1 AA, and the accessibility tests and Lighthouse checks pass
C. All 14 interface languages work on every redesigned page, with Arabic and Hebrew right to left
D. The maintainer approves one visual direction and the whole site uses it, with nothing of the old interface kept for its own sake
E. Not yet defined
X. Other (please specify)

[Answer]: A, B, C

## Q4. [Product owner] Why redesign now?

Knowing the trigger helps judge what is urgent and what can wait.

A. The project has a new direction under a new maintainer: calmer, more explanatory, written for three audiences
B. The current interface is too hard for non-expert readers to use
C. To prepare the site for paid analysis offered on top of the open-source site
D. Not identified
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] Who has a stake in the redesign? (select all that apply)

We list who cares about the result and what each cares about. Readers in the three audiences are included by default.

A. The maintainer, who reviews, merges and deploys
B. Native speakers who check the 13 translated interface languages
C. Future paying customers of the analysis offering
D. Contributors and AI agents who build and maintain the pages
E. None beyond the maintainer and readers
X. Other (please specify)

[Answer]: E

## Q6. [Product owner] Who decides on design and priorities?

This settles who approves the visual direction and what gets cut when time is short.

A. The maintainer alone
B. The maintainer, after feedback from a few people from the three audiences
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q7. [Product owner] How should progress be shared?

A. Only through pull requests and the feature docs (`docs/FEATURES.md` and the epic files)
B. Also a private page with the design directions that the maintainer can share with chosen people for feedback
C. No reporting needed
X. Other (please specify)

[Answer]: B

## Q8. [Product owner] What should this first version of the redesign leave out? (select all that apply)

A. Rewriting the articles and site texts in a calmer, explanatory tone (that is story US-0404)
B. Paid analysis features
C. New dashboards or new data
D. More content languages than English and Swedish
E. None: nothing is left out on purpose
X. Other (please specify)

[Answer]: E

## Assumption Confirmation

- (converted to follow-up questions Q9 to Q11) With no exclusions set (Q8), the boundary of the first version (for example whether the calmer tone of US-0404, paid analysis features or new dashboards are in or out) is drawn in the next step, Scope Definition.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B. Convert to follow-up questions

## Q9. [Product owner] Is the calmer, explanatory tone (US-0404) part of this first version?

Earlier you chose not to leave anything out on purpose. US-0404 rewrites the site's texts and articles to explain instead of using the "political intelligence" framing; the redesign (US-0403) changes how the site looks and how visitors find things.

A. Yes: redesign the interface and rewrite the interface texts in the calmer tone together
B. Yes, but only the interface texts (headings, navigation, page intros); articles keep their current text
C. No: the first version is the visual and navigation redesign; the tone rewrite follows as its own work
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q10. [Product owner] Are paid analysis features part of this first version?

A. Yes: design and build them now
B. Only leave room for them in the design (for example a place in the navigation), without building them
C. No
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q11. [Product owner] Are new dashboards or new data part of this first version?

A. Yes: add new dashboards or data as part of the redesign
B. Only redesign the existing dashboards (their layout, labels and how visitors reach them)
C. Not applicable: dashboards keep their current design
D. Not yet defined
X. Other (please specify)

[Answer]: A
