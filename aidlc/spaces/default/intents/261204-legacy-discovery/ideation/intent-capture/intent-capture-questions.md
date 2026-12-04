# Intent Capture Questions

## Sources

- [desc] Initial description: "This is legacy code. We want to go through an initial scan of the relevant parts of the code (Reverse Engineering and Practices Discovery) and get a better understanding for Domain Design. But we also want to understand the scope and intent of this project so far. There is a lot of documentation and I need to analyze the structure and relevance of the docs in this repository."
- [scope] Workflow-selected scope: `bugfix`.

Context for these questions: the repository is Riksdagsmonitor, a Swedish political-intelligence website (14-language static pages, dashboards, an AI-generated newsroom, data from the Riksdag and the Citizen Intelligence Agency project). Its root alone holds about 40 Markdown documents (architecture, security, threat model, plus a set of `FUTURE_*` documents), and there is a large `docs/` folder besides. The questions below are about why you are doing this analysis and what it should give you, not about the political platform's own users.

## Q1. [Product owner] Why are you analyzing this codebase now?

We need to know what the analysis is for, because it decides which parts of the code and docs matter most.

A. We are taking over or joining the maintenance of this project
B. We forked it (or plan to) and want to build on or adapt it
C. We are evaluating it: for reuse, adoption, contribution, or as a reference
D. We want an independent assessment of its quality, architecture and documentation
E. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] What problem should this analysis solve for you?

The description says the code is legacy and the documentation is extensive; this asks which pain is the real one.

A. Nobody on our side has a reliable picture of what the system does and how it is put together
B. There are too many documents to know which ones are current, which describe plans (for example the `FUTURE_*` files), and which are outdated or duplicated
C. We need a trustworthy basis (domain model, scope) before planning any changes
D. All of the above, roughly equally
E. Not yet defined
X. Other (please specify)

[Answer]: D

## Q3. [Product owner] Who will use the results of this analysis?

A. Only me
B. My team or community (for example new contributors we onboard)
C. The original maintainers of the project
D. A client or sponsor who asked for this assessment
E. Not identified
X. Other (please specify)

[Answer]: B, C

## Q4. [Product owner] What would make this analysis a success? (select all that apply)

A. Every documentation file in the repository root and in `docs/` is classified (for example: current, aspirational/planned, outdated, duplicate, compliance-only), with no file left unclassified
B. A domain model of the core concepts (MPs, parties, votes, documents, articles and so on) that we have checked against the actual code
C. A recommended structure for the documentation: what to keep, merge, archive or delete
D. A written statement of the project's scope and intent so far that I could hand to a newcomer
E. Not yet defined
X. Other (please specify)

[Answer]: B, C, D

## Q5. [Product owner] Who decides what this analysis covers and what matters most?

A. I decide alone
B. I decide together with a team lead or colleagues
C. A client, sponsor or the original maintainers decide; I do the work
D. Not identified
X. Other (please specify)

[Answer]: A

## Q6. [Product owner] Does anyone need to receive updates or a report on this work?

A. No; the documents at each approval step are enough
B. Yes, a short summary report at the end, to share with others
C. Yes, regular updates while the analysis is running
D. Not applicable
X. Other (please specify)

[Answer]: B

## Q7. [Product owner] What should this first round of analysis leave out? (select all that apply)

This plan was chosen as analysis only. This question is about which parts of the project to leave out of the analysis.

A. Nothing in the repository is changed: findings and recommendations only, no edits to code or docs
B. The 14 translated copies of each page, and the generated news articles, are not analyzed one by one (one language and a sample are enough)
C. The security, compliance and continuity documents (ISMS, threat model, BCP, CRA assessment and similar) are only listed, not assessed in depth
D. None: everything is in
X. Other (please specify)

[Answer]: D

## Q8. [Tech lead] Which parts of the system matter most to you?

The repository combines several fairly separate parts; knowing your focus lets the code scan go deeper where it counts.

A. The data side: fetching and processing Riksdag and CIA data (`cia-data/`, `scripts/`, `data/`, `schemas/`)
B. The AI newsroom: article generation and the agentic workflows (`news/`, `analysis/`, `Article-Generation.md`, the CI workflows)
C. The public site and dashboards (the HTML pages, `src/`, `js/`, `dashboard/`)
D. All of them equally
E. Not yet defined
X. Other (please specify)

[Answer]: D. Added by the person: "4 but I want to clarify at this early stage that  the public site WILL need to change dramatically. we will have to redefine the purpose of the site and what data/information is presented to the visitors. also the current UI-design will have to change. I understand it is early in the process yet, but I want to point this out as early as possible"

## Q9. [Tech lead] What should count as a "relevant" document?

This sets the yardstick for the documentation analysis.

A. It describes what the code actually does today (checked against the code)
B. It is needed to run, change or release the system, even if it is not perfectly accurate
C. It is required by an outside obligation (for example the Hack23 ISMS policies or licensing), whatever its technical value
D. A combination of A and B; compliance documents are judged separately
E. Not yet defined
X. Other (please specify)

[Answer]: D

## Q10. [Product owner] How should this analysis treat the coming redesign of the public site?

In your answer to Q8 you said the public site will need to change dramatically: its purpose, the data shown to visitors, and its UI design. This decides whether this analysis only describes the site as it is, or also starts on what it should become.

A. Describe the current site only, but mark clearly which parts are likely to be replaced, so the redesign can start from that
B. Describe the current site, and also record the known redesign goals as open points for a later piece of work
C. Begin defining the new purpose of the site and its audience in this analysis
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q11. [Product owner] Who should the redesigned public site mainly serve? (select all that apply)

You chose in Q10 to start defining the site's new purpose and audience in this analysis. The current site positions itself as "political intelligence" for citizens, journalists, researchers and policymakers.

A. Citizens and voters who want to follow what their representatives do
B. Journalists and researchers who need reliable data and sources
C. Teachers and students (civic education)
D. Not yet defined
X. Other (please specify)

[Answer]: A, B, C

## Q12. [Product owner] What direction do you see for the site's new purpose?

Even a rough direction helps the scope and requirements stages decide which of today's data and features carry over.

A. Plain-language civic information: who represents me, how they vote, what they work on
B. An open-data and tools site: access to the underlying data for people who analyze it themselves
C. Keep publishing analysis and news, but with a different focus and design
D. Not yet defined: the analysis should help me work it out
X. Other (please specify)

[Answer]: C

## Q13. [Product owner] What should the "different focus" of the analysis and news be? (select all that apply)

In Q12 you chose to keep publishing analysis and news with a different focus and design. Today the site frames its content as "political intelligence" (intelligence tradecraft such as ACH, SWOT and risk scoring), publishes daily in 14 languages, and its articles are written by AI with no human editors.

A. A more neutral, explanatory tone instead of the "intelligence" framing, suited to citizens and classrooms
B. Fewer languages (for example Swedish and English) and fewer, deeper articles
C. A person reviews articles before they are published, instead of fully automatic publishing
D. Not yet defined: to be worked out in the scope stage
X. Other (please specify)

[Answer]: A, B

## Q14. [Product owner] How will the project offer its analysis to visitors?

You raised this yourself after Q13; it records how the redesigned site relates to its audiences.

A. Free to everyone, as today
B. Open source to run yourself, or pay us for the analysis, with different levels of analysis for different audiences
C. Not yet defined
X. Other (please specify)

[Answer]: B. In the person's words: "I want to clarify: this is an open source project (under MIT license) we want to say to users/visitors: Run it yourself or pay us for the analysis. We think that we can offer different level of analysis to different user personas based on their needs, Does that make sense?" (The license is corrected in Q15.)

## Q15. [Product owner] Which license does the project carry?

Your note in Q14 said MIT; the repository's `LICENSE` file is Apache 2.0.

A. Apache 2.0, as in the `LICENSE` file
B. MIT
C. Not yet defined
X. Other (please specify)

[Answer]: A. In the person's words: "yes. Apache 2.0 is correct. I was mistaken"

## Q16. [Product owner] How far should this analysis go into the redesign?

You chose to start defining the site's new purpose (Q10) and described the "run it yourself or pay us" model (Q14). This decides what this analysis must hand over on the redesign.

A. A first draft of the new purpose, the audiences and the levels of analysis offered to each, handed to the next stages as a deliverable of this analysis
B. Only record the redesign goals as input for the scope stage; no redesign deliverable from this analysis
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q17. [Product owner] How should the analysis handle the 14 language copies and the generated news articles?

In Q7 you chose to leave nothing out. These two sets are large and repetitive, so the depth decides much of the effort.

A. Analyze one language in depth and check the other 13 only for structure and differences; sample the generated articles
B. Analyze every language copy and every article individually
C. Leave the depth to the scope stage
X. Other (please specify)

[Answer]: X. In the person's words: "we will narrow the languages to swedish and english only"

## Q18. [Product owner] May this analysis change anything in the repository?

A. No: read-only, findings and recommendations only
B. Small fixes to documentation are allowed when found; no code changes
C. Not yet defined
X. Other (please specify)

[Answer]: X. In the person's words: "yes" (clarified in Q26)

## Q19. [Product owner] Which language copies of the site does this analysis cover?

In Q17 you said the languages will be narrowed to Swedish and English.

A. Only the Swedish and English copies
B. Swedish and English in depth; the other 12 only listed as to be removed
C. All 14 copies
X. Other (please specify)

[Answer]: B

## Q20. [Product owner] How are the generated news articles covered?

A. A sample of articles (for example the most recent per article type), enough to understand how they are made and what they contain
B. Every article individually
C. Leave the depth to the scope stage
X. Other (please specify)

[Answer]: A

## Q21. [Product owner] Who decides the redesign of the public site (its purpose, audiences and the data it shows)?

In Q5 you said you decide alone what the analysis covers; this asks about the redesign itself.

A. I decide alone
B. I decide together with my team or colleagues
C. Together with the original maintainers
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q22. [Tech lead] Given the redesign, do the three parts of the system still matter equally?

In Q8 you gave the data side, the AI newsroom and the public site equal weight, and added that the public site will change dramatically.

A. Yes, equally: understand all three as they are today
B. The public site matters most, because it is being redefined
C. The data side and the newsroom matter most, because they carry over while the site is replaced
X. Other (please specify)

[Answer]: A

## Q23. [Tech lead] By what standard are the compliance documents judged?

In Q9 you chose to judge compliance documents separately from the others.

A. Whether each one is still required by an obligation that applies to us as the new maintainers
B. Whether each one matches the Hack23 ISMS policies it refers to
C. Leave the standard to the scope stage
X. Other (please specify)

[Answer]: B

## Q24. [Product owner] How do we check that the scope-and-intent statement works for a newcomer?

A. A newcomer reads it and can answer a short set of questions (what the project does, its main parts, where its data comes from, how it is released)
B. I read it and approve it
C. Leave the check to the scope stage
X. Other (please specify)

[Answer]: B

## Q25. [Product owner] Is the "run it yourself or pay us" offering decided now, or an input for later?

In Q14 you described the offering and the different levels of analysis per audience; pricing and the exact levels are not defined yet.

A. An input for the scope stage: the direction is set, the levels and pricing are worked out later
B. Decided now, including the levels of analysis
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q26. [Product owner] You answered "yes" to changing the repository in Q18. Which changes may the analysis make?

The current plan has no stages that build or change code; code changes would come in a later piece of work.

A. Documentation only: reorganize, merge, archive or delete documents as the analysis recommends
B. Documentation, plus small code clean-ups found along the way
C. Any change, including code
X. Other (please specify)

[Answer]: A
