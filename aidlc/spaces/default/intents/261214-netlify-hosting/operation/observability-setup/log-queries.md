# Log Queries: Netlify hosting (US-0906)

Every search under "Supabase" was run against the live project on 2026-12-16 and works.

## Where the logs are, and for how long

| Log | Kept | Holds |
|---|---|---|
| GitHub runs | 90 days | Each deploy's steps |
| Supabase functions | 7 days on the Pro plan, by Supabase's published terms | Address, status, time, and **the reader's IP address** |
| Sign-in results, table `signal_events` | Until deleted | Kind, result and time; never an email or an IP address |

## Supabase: logs

Run these in Supabase → `riksdagsmonitor` → Logs, or ask Claude to. They cover at most 24 hours at a time.

**Requests and times for each function**

```sql
select log_attributes['request.pathname'] as address,
       log_attributes['response.status_code'] as status,
       count(*) as requests,
       round(avg(toFloat64OrZero(log_attributes['execution_time_ms']))) as avg_ms
from logs
where source = 'function_edge_logs'
group by address, status
order by address, status
```

**Errors, newest first**

```sql
select timestamp, substring(event_message, 1, 160) as message
from logs
where source = 'function_logs' and log_attributes['level'] = 'error'
order by timestamp desc
limit 50
```

**Sign-in service, including emails it could not send**

```sql
select timestamp, log_attributes['status'] as status,
       log_attributes['path'] as path, log_attributes['msg'] as msg,
       log_attributes['error'] as error
from logs
where source = 'auth_logs'
order by timestamp desc
limit 50
```

## Supabase: sign-in results

Run this in the SQL editor.

```sql
select kind, outcome, count(*) as times, max(at) as latest
from public.signal_events
where at > now() - interval '7 days'
group by kind, outcome
order by kind, outcome;
```

`failure` means the sign-in service said no: an old link, or an email it refused to send. Many failures for `sign_in_link` can therefore be a fault in the email setup. `error` means the service did not answer, or had reached its limit on requests or emails.

## What the messages mean

| Message | Meaning |
|---|---|
| `Missing required secret STRIPE_…` | Expected until the Stripe keys are set |
| `Missing required secret`, any other name | A setting has gone missing: sign-in or members' pages are down |
| `ops_alert_error_rate` | Over 5% of the recorded results in an hour were errors. Written only when someone reads `/api/ops-health` |
| `signal_store_failed` | A sign-in result could not be saved. Sign-in itself still works |
| `members_access_unavailable`, `saved_searches_unavailable` | The database did not answer |

## GitHub: deploy runs

| Looking for | Search the run's log for |
|---|---|
| A network address that was blocked | `domain not allowed` |
| Why a step failed | `❌` or `Error:` |
| The version to restore | `Restore target` |

## Sources

- `../../construction/infrastructure-design/monitoring-design.md` (Logs & Tracing), `infrastructure-specification.md`.
- `../../construction/nfr-design/security-design.md`, `reliability-design.md`, `performance-design.md`.
