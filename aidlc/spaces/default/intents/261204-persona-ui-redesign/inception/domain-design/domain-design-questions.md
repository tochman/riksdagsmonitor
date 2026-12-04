# Domain Design: questions

Settled already: outside providers for accounts and payments (requirements assumption), strict protection of members' content (FR8.4), worldwide sales (FR8.2, NFR7), briefing by email and in the members' area (FR8.7), alerts by email within 24 hours (AC8.12.2), sessions expire after 30 days (AC8.4.4), forecasts from each committee's median handling time (AC8.11.2).

## Q1. [Architect] Who should handle accounts and sign-in?

The site has no accounts today (`architecture.md`). Production runs on AWS (S3, CloudFront, GitHub OIDC).

A. Amazon Cognito, already in the AWS account; sign-in by email link or password
B. Supabase Auth, a hosted service with its own database for accounts and saved searches
C. The payment provider's customer login only (no separate account system)
X. Other (please specify)

[Answer]: B

## Q2. [Architect] Who should take payments and handle worldwide tax?

A. Paddle as merchant of record: Paddle sells on your behalf, collects and pays sales tax and VAT in every country, and you receive payouts
B. Stripe Billing with Stripe Tax: you are the seller; Stripe calculates tax, but you register and file it where required
C. Lemon Squeezy as merchant of record (similar to A, smaller)
X. Other (please specify)

[Answer]: B

## Q3. [Architect] How should the weekly briefing and alert emails be sent?

A. Amazon SES from the AWS account, with templates kept in the repo
B. A newsletter service (for example Buttondown) for the briefing, and SES for alerts
C. Postmark for both
X. Other (please specify)

[Answer]: X. Resend for both the briefing and alerts

## Q4. [Architect] Where should members' data (forecasts, full voting histories, alert matching) be worked out?

A. In a nightly build job (like today's CIA data refresh) that writes members-only files to a private store; a small check at the edge serves them only to signed-in subscribers
B. In a small always-on service that computes on request
C. In the browser from the public data, with only the result list protected
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] What are the prices?

A. €9 a month or €90 a year
B. 99 kr a month or 990 kr a year, converted for other countries
C. US$10 a month or US$100 a year
X. Other (please specify)

[Answer]: A
