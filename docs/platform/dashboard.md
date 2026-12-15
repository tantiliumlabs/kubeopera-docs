---
sidebar_position: 10
description: Read your cluster's health, utilization, cost and observability signals at a glance.
---

# Dashboard

The Dashboard (`/dashboard`) is the first page a platform administrator sees after signing in. It shows whether the cluster is healthy and, if not, where the problem is. Tenant users start on their own home page (`/home`), described in [Your Dashboard](../tutorials/first-dashboard.md).

<Screenshot name="dashboard" alt="The Dashboard" />

The page has four sections, refreshed together every 60 seconds.

## Cluster overview

Six cards summarize the cluster:

| Card | Shows |
| --- | --- |
| **Health Score** | An overall score out of 100 and the number of active issues. See [how it's calculated](./clusters.md#how-the-health-score-is-calculated). |
| **Ready Nodes** | Ready nodes out of total nodes. |
| **Restarting Pods** | Pods that are restarting, alongside running and total pods. |
| **CPU Usage** | Average CPU utilization across nodes. |
| **Memory Usage** | Current memory utilization. |
| **Monthly Cost** | Projected monthly cost of the cluster's nodes, based on their current hourly rates. |

The header shows when the data was last refreshed.

## Active health issues

When something needs attention, it appears here as a card with:

- a **severity** badge (critical, warning or info);
- the **resource** affected;
- a **message** explaining the problem;
- a **suggested fix**, when Tantilium CloudRunner (TCR) has one.

The most important issues are shown first. Select **View all** to see every open issue.

:::tip
Issues often have a matching AI recommendation or an open incident. Follow the links on each card, or ask the AI Chat *"what should I do about this?"*.
:::

## Resource utilization

CPU and memory charts show usage over time, so trends such as a slow memory increase or a daily CPU peak are visible before they cause incidents.

## Observability

Four panels summarize your workloads:

| Panel | Shows |
| --- | --- |
| **Latency** | Request latency across instrumented services. |
| **Pod Status** | Running, pending and failed pods. |
| **Network Traffic** | Inbound and outbound traffic. |
| **Error Count** | 5xx errors across services. |

The latency, network and error panels use Prometheus metrics, so your workloads must expose them; see [Monitoring](../guides/monitoring.md) to instrument an application. An empty panel states why: there is nothing to report (for example, no errors), or the workload is not instrumented.

## Next steps

- **Unhealthy cluster:** open [Clusters](./clusters.md) for per-node detail, or [Incidents](./incidents.md) to check for an open incident.
- **Unusual charts:** [Analytics](./analytics.md) shows detected anomalies and forecasts.
- **Root cause:** launch an [AI investigation](../tutorials/ai-investigation.md).
