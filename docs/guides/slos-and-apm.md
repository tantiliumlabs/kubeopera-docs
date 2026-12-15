---
sidebar_position: 5
description: "SLOs and APM for your apps: what each objective measures, how the error budget and burn alerts work, and what the APM page shows."
---

# SLOs and APM for your apps

**Monitoring → SLOs** and **Monitoring → APM** show how reliable and how fast your web apps are for the people using them. Both are measured where requests enter the platform, so **apps need no instrumentation**.

## SLOs

An SLO (service level objective) is a target for an app, measured over a period. Every running web app gets two:

| Objective | Default | What counts as bad |
| --- | --- | --- |
| **Availability** | 99.5% of requests succeed, over 30 days | A server error (5xx) |
| **Speed** | 95% of requests are answered within 500 ms, over 30 days | A slower answer |

<Screenshot name="tenant-slos" alt="The SLO list, with the error budget left for each app" />

Either can be changed or deleted, and **New SLO** adds more. Choose the app, availability or speed, a target between 90% and 99.99%, and a period of 7, 28 or 30 days. The form shows what the target allows. For example, 99.5% over 30 days allows about 3.6 hours of complete failure.

Speed thresholds round up to the steps response times are recorded in: 5, 10, 25, 50, 100, 250 or 500 ms, then 1, 2.5, 5 or 10 s.

### Quiet apps

An availability SLO normally counts requests. In an hour with fewer than 100 requests, it counts the platform's address checks instead (one a minute). This stops a single failure among three requests from consuming the budget. The page shows which one was used.

### Error budget

The **error budget** is the failure the target allows. 99.5% leaves 0.5%. The page shows how much of it is left over the period:

- **Healthy:** within target, with a quarter or more of the budget left.
- **At risk:** under a quarter left, or failing more than twice as fast as allowed over the last 6 hours.
- **Breaching:** below the target over the period.
- **No data yet:** nothing to count. A new app, or an app with no visitors.

Hours when the app was not running, such as during scheduled shutdown, do not count.

### Burn rate and alerts

The **burn rate** is how fast the budget is being used. At 1× it lasts exactly the period; at 10× it lasts a tenth of it. When an SLO burns fast, TCR:

- opens or updates an **incident** for the app, so it appears in **Incidents** with what happened before it;
- **emails** the SLO's contact (by default, whoever created it).

| Alert | When |
| --- | --- |
| Critical | 14.4× over both the last hour and the last 5 minutes |
| High | 6× over both the last 6 hours and the last 30 minutes |

At most one email is sent per SLO per severity every 6 hours.

## APM

The APM page lists every web app in the selected environment with:

- **Traffic:** requests per second, compared with the period before.
- **p95 response:** 95% of requests are answered at least this fast.
- **Server errors:** the share of 5xx responses.
- **Apdex:** a 0 to 1 score. Answers within 500 ms satisfy, up to four times that are tolerated, and slower ones frustrate.

<Screenshot name="tenant-apm" alt="APM: traffic, response times and errors for each app" />

Select an app for p50, p95 and p99 response times, traffic and errors over 1 hour to 7 days, with deploys marked on the charts. Below the charts:

- **Routes** are ordered by busiest, slowest or most failing. A route is a path in the app's address rules, such as `/` or `/api`, not each individual URL.
- **Responses by status** break the period down by status class.

Workers and scheduled jobs do not take web traffic, so they do not appear on the APM page.
