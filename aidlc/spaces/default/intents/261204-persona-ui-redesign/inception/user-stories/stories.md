# User Stories: Persona-led interface redesign (US-0403)

There is one story per user goal [Q2], grouped by backlog area in build order: frame first, then pages, then the subscription and Learn (`intent-backlog.md`, foundations first). The personas are in `personas.md`.

**Priority:** every story is **Must Have**. The maintainer decided on one release in which nothing slips (`scope-document.md`, scope Q5 and Q8). Delivery Planning can still sequence the work, but no story is optional.

**INVEST:** each story delivers one goal for one persona and can be tested on its own through its acceptance criteria. Dependencies are listed where a story needs the frame (US1) or the subscription's sign-in (US8.3) to exist first.

## US1 Page frame and design

### US1.1 Find my way from any page
As **Anna** (P1), I want the same clear menu on every page, so that I always know where I am and how to get to news, dashboards and lessons.
- **Requirements:** FR1.3, FR1.4
- **Depends on:** none
- **AC1.1.1** Given any page, when it loads, then the header shows the name, News, Dashboards, Learn, the language picker, the theme switch and Subscribe.
- **AC1.1.2** Given I am on a page in News, Dashboards or Learn, when I look at the menu, then that section is marked as current (`aria-current="page"`) and no other item is (a test covers all three sections).
- **AC1.1.3** Given any page, when I scroll to the end, then the same footer is shown.

### US1.2 Use the site with a keyboard and a screen reader
As **Maria** (P3), I want every page to work with a keyboard and a screen reader, so that my student who uses a screen reader can follow the lesson like everyone else.
- **Requirements:** FR1.3, NFR1
- **Depends on:** US1.1
- **AC1.2.1** Given any page, when I press Tab once, then a "Skip to content" link appears, and activating it moves focus to the `main` landmark.
- **AC1.2.2** Given I move through a page with the keyboard, when each link, button or field receives focus, then it shows a visible outline with at least 3:1 contrast.
- **AC1.2.3** Given a phone-width screen (360 px), when any link, button or field is measured, then its touch target is at least 44 × 44 px.
- **AC1.2.4** Given the automated accessibility tests, when they run on every page type, then they report no WCAG 2.1 AA violations.

### US1.3 See one calm design everywhere
As **Anna** (P1), I want every page to share the same look, so that the site feels trustworthy and I don't have to relearn it on each page.
- **Requirements:** FR1.1, FR1.2
- **Depends on:** none
- **AC1.3.1** Given any page, when it renders, then it uses Direction A's colours, Source Serif 4 headings and Public Sans text, as on the canvas.
- **AC1.3.2** Given the page styles, when they are checked, then colours, type sizes and spacing come from shared CSS custom properties, and no page sets colours inline.
- **AC1.3.3** Given body text and links in the light theme, when contrast is measured, then text is at least 4.5:1 and interface borders at least 3:1.

### US1.4 Choose my interface language
As **Noor** (P5), I want to pick Arabic once and have the site remember it, so that I don't have to switch on every visit.
- **Requirements:** FR1.6, FR7.2
- **Depends on:** US1.1
- **AC1.4.1** Given the language picker, when I open it, then it lists all 14 interface languages, each in its own language.
- **AC1.4.2** Given I pick Arabic, when I go to another page or come back later on the same device, then the interface is still in Arabic.
- **AC1.4.3** Given no `?lang=` and no saved choice, when I open the site with my browser set to Arabic, then the interface is in Arabic; with a browser language the site doesn't offer, it is in English.
- **AC1.4.4** Given a link with `?lang=de`, when I open it, then the interface is in German, whatever I saved before.

### US1.5 Read the site right to left
As **Noor** (P5), I want the whole site mirrored correctly in Arabic, so that it reads naturally.
- **Requirements:** FR1.7, NFR4
- **Depends on:** US1.4
- **AC1.5.1** Given the interface is in Arabic or Hebrew, when any page loads, then the document direction is right to left, and the header, menu, cards and tables are mirrored.
- **AC1.5.2** Given the interface is right to left, when the name "Riksdagsmonitor" and numbers are shown, then they read left to right.
- **AC1.5.3** Given German or Finnish labels, when they are longer than English, then they wrap without overlapping at 360 px wide.

### US1.6 Switch to a dark theme
As **Anna** (P1), I want a dark theme I can turn on, so that reading in the evening is comfortable.
- **Requirements:** FR1.5, NFR1
- **Depends on:** US1.3
- **AC1.6.1** Given no saved choice, when I open the site, then it shows the light theme.
- **AC1.6.2** Given I press the theme switch, when the dark theme turns on, then the switch's pressed state is announced (`aria-pressed="true"`) and the choice is kept on my device.
- **AC1.6.3** Given the dark theme, when contrast is measured, then text is at least 4.5:1 and interface borders at least 3:1.

### US1.7 Use the site on my phone without waiting
As **Anna** (P1), I want pages to load fast and fit my phone, so that I can read during a short break.
- **Requirements:** NFR2, NFR3
- **Depends on:** US1.3
- **AC1.7.1** Given any redesigned page, when Lighthouse runs on mobile, then it scores at least 90 for performance and at least 90 for accessibility, and stays within `budget.json`.
- **AC1.7.2** Given a screen from 360 px to 1440 px wide, when any page loads, then there is no sideways scrolling of the page. Wide tables scroll inside their own box.
- **AC1.7.3** Given a screen narrower than 600 px, when a page has a side panel, then the panel stacks below the main content.

## US2 Homepage

### US2.1 See what parliament decided this week
As **Anna** (P1), I want the homepage to lead with this week's decisions, so that I know what happened without searching.
- **Requirements:** FR2.1, FR7.1
- **Depends on:** US1.1
- **AC2.1.1** Given the homepage, when it loads, then a headline about this week's decisions comes first, followed by "This week in the chamber" with the latest decisions.
- **AC2.1.2** Given a decision in the list, when I select it, then its article opens.
- **AC2.1.3** Given a week with no decisions (for example a recess), when the homepage loads, then the list says that the chamber has no decisions this week and shows the most recent ones instead.

### US2.2 See who sits in parliament
As **Anna** (P1), I want to see how the 349 seats are divided between the parties, so that I understand the balance of power at a glance.
- **Requirements:** FR2.1, FR2.3
- **Depends on:** US2.1
- **AC2.2.1** Given the homepage, when it loads, then the seats are drawn as a hemicycle coloured by party, with a seat list giving each party's number as text.
- **AC2.2.2** Given a screen reader, when it reaches the hemicycle, then it reads a text alternative that summarises the seat split.
- **AC2.2.3** Given the seat list, when the numbers are added up, then they match the current seat data, and any seat that is vacant at that moment is shown as such.

### US2.3 Reach an article in two clicks
As **Anna** (P1), I want to reach an article from the homepage in two clicks or fewer, so that I find answers quickly.
- **Requirements:** FR2.2, FR2.4
- **Depends on:** US2.1, US3.3
- **AC2.3.1** Given the homepage, when I follow the shortest path to any of the latest articles, then it takes two clicks or fewer (a Cypress test checks this).
- **AC2.3.2** Given the homepage sections, when I read their headings, then none of them names an audience such as "For journalists".

### US2.4 Reach downloadable data in three clicks
As **Erik** (P2), I want a direct route from the homepage to the data, so that I can verify and analyse figures fast.
- **Requirements:** FR2.1, FR2.2
- **Depends on:** US4.3
- **AC2.4.1** Given the homepage, when I use the search or the dashboards and open-data links, then I reach a CSV download in three clicks or fewer (a Cypress test checks this).
- **AC2.4.2** Given the homepage search, when I search for a member's name, a vote's title or a document number, then the results include that member's page, that vote and that document respectively.
- **AC2.4.3** Given a search with no matches, when the results load, then they say that nothing matched and link to the dashboards and open data.

### US2.5 Reach a lesson in two clicks
As **Maria** (P3), I want a clear route from the homepage to the lessons, so that I can open one in class without hunting for it.
- **Requirements:** FR2.1, FR2.2
- **Depends on:** US9.1
- **AC2.5.1** Given the homepage, when I select "How a bill becomes law" or Learn, then I reach a lesson in two clicks or fewer (a Cypress test checks this).

## US3 News and articles

### US3.1 Browse and search the news
As **Anna** (P1), I want to filter and search the news, so that I find articles on what I care about.
- **Requirements:** FR3.1, FR3.2
- **Depends on:** US1.1
- **AC3.1.1** Given the news list in English or Swedish, when it loads, then it shows articles in that language, newest first, each with a date, a kind, a headline and a one-line summary.
- **AC3.1.2** Given I choose a kind, when the list updates, then only articles of that kind are shown.
- **AC3.1.3** Given I search for a word or a name with no matches, when the list updates, then it says that nothing matched and offers to clear the search.

### US3.2 Be told clearly when articles aren't in my language
As **Noor** (P5), I want the news list to tell me that articles are in English and Swedish, so that I'm not left looking at an empty page.
- **Requirements:** FR3.3
- **Depends on:** US3.1, US1.4
- **AC3.2.1** Given the interface is in one of the 12 other languages, when the news list loads, then it shows an empty state in that language, saying that articles are written in English and Swedish.
- **AC3.2.2** Given the empty state, when I look at it, then it links to the English and Swedish lists, each with its article count.
- **AC3.2.3** Given a direct link to an English article while my interface is in Arabic, when I open it, then the article shows in English inside the Arabic interface, with a note in Arabic saying that the article is in English.

### US3.3 Read an article that shows how parties voted
As **Anna** (P1), I want each article to show how every party voted, so that I can see where my party stood.
- **Requirements:** FR3.4
- **Depends on:** US1.3
- **AC3.3.1** Given an article page, when it loads, then it shows the headline, date and kind, summary, body, how each party voted, and a link to a related dashboard, in that order.
- **AC3.3.2** Given the party vote section, when it is read without colour, then each party's yes, no and abstain counts are given as text.

## US4 Dashboards

### US4.1 See the finding first
As **Erik** (P2), I want each dashboard to state its main finding, so that I understand the point before reading the chart.
- **Requirements:** FR4.1
- **Depends on:** US1.3
- **AC4.1.1** Given the hub, any of the nine dashboards or the politician dashboard, when it loads, then it shows, in order: a heading that states the finding, a period control, key figures with their change, the main chart with a "What this shows" panel, and a table.
- **AC4.1.2** Given I change the period, when the dashboard updates, then the heading, figures, chart and table all reflect the new period.

### US4.2 Read every chart value as text
As **Erik** (P2), I want every value in a chart available as text, so that I can quote it exactly and read it without colour.
- **Requirements:** FR4.2, NFR1
- **Depends on:** US4.1
- **AC4.2.1** Given any chart, when I look for its values, then each one is in a label or the table below it.
- **AC4.2.2** Given the page in greyscale, when I compare series, then they can be told apart without colour (labels, patterns or position).

### US4.3 Download the data behind a dashboard
As **Erik** (P2), I want to download the CSV behind each dashboard, so that I can do my own analysis.
- **Requirements:** FR4.3, FR8.10
- **Depends on:** US4.1
- **AC4.3.1** Given any dashboard, when I select the download, then the same CSV the dashboard uses is downloaded, without signing in.

### US4.4 Know when data is missing
As **Erik** (P2), I want a dashboard to say when it has no data for a period, so that I don't mistake a gap for a zero.
- **Requirements:** FR4.4
- **Depends on:** US4.1
- **AC4.4.1** Given a period with no data, when the dashboard loads, then the heading falls back to a descriptive title, and a message says that data for this period is missing.
- **AC4.4.2** Given the data file fails to load, when the dashboard loads, then no empty chart is drawn, and the message says that the data could not be loaded and suggests trying again.

## US5 New dashboard views

### US5.1 See how often each party votes with the government
As **Erik** (P2), I want a view of how often each party votes with the government, so that I can report on who supports the government in practice.
- **Requirements:** FR5.1, FR4.1–FR4.4
- **Depends on:** US4.1
- **AC5.1.1** Given the view, when it loads, then it shows each party's share of votes with the government, for the current session and for the whole term.
- **AC5.1.2** Given the existing CIA vote data, when the shares are computed in a unit test against a known fixture, then they match the expected values.

### US5.2 See the closest votes
As **Anna** (P1), I want to see the session's closest votes, so that I know which decisions nearly went the other way.
- **Requirements:** FR5.2, FR4.1–FR4.4
- **Depends on:** US4.1
- **AC5.2.1** Given the view, when it loads, then it lists the closest votes of the session, smallest margin first, each with yes, no and the margin.
- **AC5.2.2** Given a vote in the list, when I select it, then its article or vote details open.

### US5.3 See attendance
As **Anna** (P1), I want to see attendance by party and by member, so that I know whether my representatives turn up.
- **Requirements:** FR5.3, FR4.1–FR4.4
- **Depends on:** US4.1
- **AC5.3.1** Given the view, when it loads, then it shows attendance as a percentage by party, and lets me look up any member.
- **AC5.3.2** Given a member with no recorded votes in the period, when I look them up, then the view says so instead of showing 0%.

### US5.4 See committee workload
As **Johan** (P4), I want to see each committee's workload and output, so that I can tell clients where work is piling up.
- **Requirements:** FR5.4, FR4.1–FR4.4
- **Depends on:** US4.1
- **AC5.4.1** Given the view, when it loads, then it shows, for each committee, the number of matters received and reports delivered in the chosen period.
- **AC5.4.2** Given the view, when it loads without signing in, then it is free to use.

## US6 Long pages

### US6.1 Read long pages easily
As **Erik** (P2), I want the political-intelligence and sitemap pages to have a contents list and a readable text width, so that I can jump to the part I need.
- **Requirements:** FR6.1
- **Depends on:** US1.3
- **AC6.1.1** Given a political-intelligence or sitemap page, when it loads, then it shows a heading, a contents list that links to each section, and sections no wider than the site's text width.

## US7 Interface texts

### US7.1 Understand every label without jargon
As **Anna** (P1), I want headings, menus and messages written plainly, so that I understand them without knowing political vocabulary.
- **Requirements:** FR7.1
- **Depends on:** none
- **AC7.1.1** Given the English and Swedish interface texts, when an automated check runs, then every heading and menu item is in sentence case.
- **AC7.1.2** Given the project's banned-jargon list (a file added by this story, starting with "political intelligence", "intelligence products" and "OSINT"), when the automated check runs over the English and Swedish interface texts, then none of them contains a listed term.
- **AC7.1.3** Given the release is prepared, when the release check runs, then every changed English and Swedish text key has a recorded maintainer approval, and the check fails, naming the keys, if any is missing.

### US7.2 Get new texts in my language, checked by a native speaker
As **Noor** (P5), I want every new interface text in Arabic, checked by a native speaker, so that the site reads correctly in my language.
- **Requirements:** FR7.2, FR7.3
- **Depends on:** US7.1
- **AC7.2.1** Given the translation files, when the translation check runs, then every new or changed key exists in all 14 languages.
- **AC7.2.2** Given each of the 13 non-English languages, when the release is prepared, then a native-speaker check is recorded for it.
- **AC7.2.3** Given a language without a recorded check, when the release is prepared, then the release check fails and names that language.

## US8 Subscription and members' area

### US8.1 Compare plans and choose one
As **Johan** (P4), I want to see what subscribers get compared with the free site, and choose monthly or yearly, so that I know what I'm paying for.
- **Requirements:** FR8.1
- **Depends on:** US1.1
- **AC8.1.1** Given the Subscribe page, when it loads, then it compares the free features with the subscriber features, and offers a monthly and a yearly plan with their prices.
- **AC8.1.2** Given I choose a plan, when I continue, then I am taken to the payment step for that plan.

### US8.2 Pay securely from anywhere
As **Johan** (P4), I want to pay on a trusted payment page with the right tax for my country, so that my card is safe and my receipt is correct.
- **Requirements:** FR8.2, NFR6, NFR7
- **Depends on:** US8.1
- **AC8.2.1** Given the payment step, when it opens, then payment happens on the payment provider's page, and no card details are sent to or stored by the site.
- **AC8.2.2** Given addresses in Sweden, Germany and the United States, when the price is shown at payment, then the sales tax shown matches each country's rules as applied by the provider.
- **AC8.2.3** Given I cancel on the payment page, when I return to the site, then a message says that no payment was made, with a way to try again.

### US8.3 Come back signed in and open the members' area
As **Johan** (P4), I want to be signed in automatically after paying, so that I can start using what I paid for straight away.
- **Requirements:** FR8.3, FR8.5
- **Depends on:** US8.2
- **AC8.3.1** Given a confirmed payment, when I return to the site, then I am signed in and the members' area opens.
- **AC8.3.2** Given I am signed in, when any page loads, then the header shows my account link instead of Subscribe, and the menu shows "Members' area".
- **AC8.3.3** Given I return before the provider confirms the payment, when the page loads, then it says the payment is being confirmed, and opens the members' area once it is.

### US8.4 Keep members' content for subscribers only
As **Johan** (P4), I want members-only content kept from non-subscribers, so that what I pay for has value.
- **Requirements:** FR8.4, NFR5
- **Depends on:** US8.3
- **AC8.4.1** Given I'm not signed in, when I request a members-only page or file by its address, then I don't get its content, and I'm sent to sign in or subscribe.
- **AC8.4.2** Given my subscription has lapsed, when I request members-only content, then I don't get it, and I'm told the subscription has ended, with a way to renew.
- **AC8.4.3** Given I sign out, when I go back to a members-only page, then I don't get its content.
- **AC8.4.4** Given I signed in and have not used the site for 30 days, when I request members-only content, then my session has expired and I'm asked to sign in again.

### US8.5 Get the weekly briefing
As **Johan** (P4), I want the weekly briefing by email and in the members' area, so that I'm up to date without having to look.
- **Requirements:** FR8.6, FR8.7
- **Depends on:** US8.4
- **AC8.5.1** Given a new briefing is published, when publishing completes, then it appears in the members' area, and an email is sent to every active subscriber.
- **AC8.5.2** Given a subscriber whose subscription lapsed before publishing, when the briefing is sent, then they don't receive it.
- **AC8.5.3** Given an email fails to send, when the send finishes, then the failure is logged with the subscriber and the reason.

### US8.6 Look up any member's full voting history
As **Johan** (P4), I want the full voting history of any member for the whole term, so that I can brief clients on how a member really votes.
- **Requirements:** FR8.6
- **Depends on:** US8.4
- **AC8.6.1** Given the members' area, when I open any member's voting history, then it lists every vote of the whole term, newest first, each with the date, the matter and the member's vote.
- **AC8.6.2** Given a member who joined during the term, when I open their history, then it starts at their first vote and says when they took their seat.

### US8.11 See what each committee is expected to deliver next
As **Johan** (P4), I want a forecast of each committee's next reports, so that I can prepare clients before a matter reaches the chamber.
- **Requirements:** FR8.6
- **Depends on:** US8.4
- **AC8.11.1** Given the members' area, when I open committee forecasts, then each committee lists the matters it has received but not yet reported on.
- **AC8.11.2** Given a listed matter, when the forecast is shown, then it gives an expected report week, worked out from that committee's median handling time this term in the existing data, and says that this is the basis.
- **AC8.11.3** Given a fixture of received and reported matters, when the forecast is computed in a unit test, then the expected weeks match the fixture's precomputed values.
- **AC8.11.4** Given a committee with fewer than five reported matters this term, when the forecast is shown, then it says there is too little data to estimate instead of giving a week.

### US8.12 Save a search and get alerts
As **Johan** (P4), I want to save searches and be emailed when something new matches, so that I follow my topics without searching every day.
- **Requirements:** FR8.6
- **Depends on:** US8.4, US2.4
- **AC8.12.1** Given I'm signed in and have run a search, when I choose "Save search", then it appears in my saved searches in the members' area.
- **AC8.12.2** Given a saved search, when a new vote or document that matches it is published, then I get an email naming the new items, at most 24 hours after publication, and they're marked as new in my saved searches.
- **AC8.12.3** Given several new matches on the same day, when alerts go out, then I get one email per saved search that day, not one per item.
- **AC8.12.4** Given I delete a saved search, or my subscription lapses, when new matches are published, then no alert is sent for it.

### US8.7 Manage or cancel my plan
As **Johan** (P4), I want to see, change or cancel my plan myself, so that I stay in control of what I pay.
- **Requirements:** FR8.8
- **Depends on:** US8.3
- **AC8.7.1** Given my account page, when it loads, then it shows my plan and renewal date.
- **AC8.7.2** Given I switch from monthly to yearly, when the change is confirmed, then the account page shows the new plan.
- **AC8.7.3** Given I cancel, when the cancellation is confirmed, then I keep access until the end of the period I paid for, and the account page shows that date.

### US8.8 Get clear messages when something goes wrong
As **Johan** (P4), I want plain messages that tell me what to do when payment or sign-in fails, so that I'm never stuck.
- **Requirements:** FR8.9
- **Depends on:** US8.2, US8.3
- **AC8.8.1** Given a failed payment, an expired subscription, a failed sign-in or an email that is already subscribed, when it happens, then a message names what went wrong and gives the next step.
- **AC8.8.2** Given each of those messages, when it is shown, then it is in the chosen interface language.

### US8.9 Keep the free site free and working
As **Anna** (P1), I want news, dashboards and data downloads to stay free, and to keep working if sign-up is down, so that the site stays open to everyone.
- **Requirements:** FR8.10, NFR8
- **Depends on:** US8.1
- **AC8.9.1** Given I'm not signed in, when I open any news, dashboard or download page, then I get its full content.
- **AC8.9.2** Given the account or payment service is unavailable, when I open the free pages, then they work normally, and Subscribe says that sign-up is temporarily unavailable.

### US8.10 Know how my personal data is handled
As **Johan** (P4), I want a privacy page and control over my account data, so that I can trust the site with my details.
- **Requirements:** NFR6
- **Depends on:** US8.3
- **AC8.10.1** Given the footer, when I follow Privacy, then a page explains what data the site keeps (email, plan, status, saved searches), why, and for how long.
- **AC8.10.2** Given a new account, when the stored account record is inspected in a test, then it holds only email, plan, status and saved searches.
- **AC8.10.3** Given my account page, when I choose "Download my data", then I get a file with everything the site stores about me.
- **AC8.10.4** Given my account page, when I choose "Delete my account" and confirm, then my subscription is cancelled, my stored data is deleted, and I'm signed out.

## US9 Learn

### US9.1 Find a lesson for my class
As **Maria** (P3), I want a list of lessons with summaries and reading times, so that I can pick one that fits my lesson.
- **Requirements:** FR9.1, FR9.3
- **Depends on:** US1.1
- **AC9.1.1** Given Learn in English or Swedish, when it loads, then it lists at least five numbered lessons, each with a title, a one-line summary and a reading time.
- **AC9.1.2** Given the list, when I check the titles, then it includes: who the 349 members are, how a bill becomes law, what a committee does, how a government is formed, and reading the data yourself.

### US9.2 Teach with real votes and discussion questions
As **Maria** (P3), I want each lesson to use real votes from this term and end with discussion questions, so that my students connect theory to what actually happened.
- **Requirements:** FR9.2
- **Depends on:** US9.1
- **AC9.2.1** Given any lesson, when I read it, then it refers to at least one real vote from this term, and links to the dashboard or article it uses.
- **AC9.2.2** Given any lesson, when I reach its end, then it lists discussion questions.

### US9.3 Be told clearly when lessons aren't in my language
As **Noor** (P5), I want Learn to say that lessons are in English and Swedish, so that I can choose one of those.
- **Requirements:** FR9.4
- **Depends on:** US9.1, US1.4
- **AC9.3.1** Given the interface is in one of the 12 other languages, when Learn loads, then its menus and buttons are in that language, and it shows an empty state linking to the English and Swedish lessons.

## Coverage notes

- **NFR9 (observability):** handed to Domain Design, which chooses the providers and where the signals live.
- **NFR10 (testability) and NFR11 (change governance):** handled in Build and Test as ways of working, not reader goals.
- **Accepted review findings:** the review findings R-01 to R-07 were accepted as risk at Requirements Analysis.
  - Where a story needed a testable answer, it states one: recess (AC2.1.3), vacant seats (AC2.2.3), pending payment (AC8.3.3), lapsed access (AC8.4.2), the tone check (AC7.1.1–AC7.1.3), a language without a check (AC7.2.3), direct article links (AC3.2.3) and dark-theme contrast (AC1.6.3).
  - Also now stated: the forecast basis (AC8.11.2), alerts by email within 24 hours (AC8.12.2), a 30-day session lifetime (AC8.4.4), data download and account deletion (AC8.10.3, AC8.10.4), and touch targets (AC1.2.3).
- Left for Domain Design: which providers to use, and the prices.

## Sources

- Initial description: persona-led UI redesign [desc]
- `requirements.md`: FR1–FR9, NFR1–NFR11
- `personas.md`: P1–P5
- `intent-backlog.md`, `scope-document.md`: build order, one release, nothing slips
- `user-stories-questions.md`: five personas [Q1], one story per user goal [Q2]
- `business-overview.md`, `component-inventory.md`: existing pages and dashboards (hub, nine dashboards, politician dashboard)

## Assumptions & Open Questions

- [assumption] A 30-day session lifetime (AC8.4.4) and a 24-hour alert window (AC8.12.2) are reasonable defaults. Domain Design may tighten them, but not loosen them, without coming back to the maintainer.
- [assumption] The criteria marked as checked by Cypress (AC2.3.1, AC2.4.1, AC2.5.1) count clicks from the homepage, including the click that opens the target.
- The open points listed under "Accepted review findings" go to Domain Design.
