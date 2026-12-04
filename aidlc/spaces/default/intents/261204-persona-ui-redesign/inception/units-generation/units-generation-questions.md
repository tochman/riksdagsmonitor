# Units Generation: questions

Proposed split, by area and deployment target (from `components.md`):
- u1-accounts (AccountSession, OpsSignals), service
- u2-design-foundation (DesignSystem, InterfaceI18n, SiteFrame), ui
- u3-parliament-analytics (ParliamentAnalytics, SiteSearch), library
- u4-public-pages (HomePage, NewsCatalogue, ContentPages, LearnSection), ui
- u5-dashboards (DashboardFramework, Dashboards), ui
- u6-billing (Subscription), service
- u7-email-and-alerts (Notifier, SavedSearchAlerts, BriefingPublisher), service
- u8-members-area (MembersAccessGate, MembersContentBuilder, MembersArea, PersonalDataRequests), service

The free site stays one static deploy, and the subscription parts run as separate server pieces.

## Q1. [Architect] How fine should the split be?

A. The eight units above
B. Coarser, four units: design foundation; free site (pages, dashboards, analytics); accounts and billing; members (email, alerts, members area)
C. Finer, one unit per component (22 units)
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Where should the server pieces run (Stripe webhooks, the nightly jobs, the access check)?

A. Supabase Edge Functions for webhooks and account actions, scheduled GitHub Actions for the nightly jobs, and a CloudFront edge function for the access check
B. AWS Lambda for everything, next to the existing S3 and CloudFront
C. Supabase for everything (Edge Functions, scheduled functions, Storage for members files)
X. Other (please specify)

[Answer]: A
