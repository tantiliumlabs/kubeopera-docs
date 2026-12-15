---
sidebar_position: 6
description: Triage, remediate and learn from incidents with timelines, runbooks and post-incident reviews.
---

# Incidents

The Incidents page (`/incidents`) is where incidents are triaged and resolved. Its data comes from the [incident manager](../services/incident-manager.md). Tantilium CloudRunner (TCR) opens incidents automatically from anomalies and security findings, and users can open them manually.

## Layout

<Screenshot name="incidents" alt="Incident Response: the list on the left, the selected incident on the right" />

- **Left:** the incident list, with status and severity filters and search.
- **Right:** the selected incident, with its overview, timeline, runbooks, actions and review.

Four cards at the top summarize reliability:

| Card | Meaning |
| --- | --- |
| **Open Incidents** | Incidents not yet resolved (open, investigating or mitigating). |
| **Critical** | Unresolved incidents at critical severity. |
| **Avg MTTR** | Mean time to resolve, over incidents resolved in the last 30 days. |
| **Total Resolved** | All incidents resolved to date. |

## The incident list

Each row shows:

- **Severity:** critical (red), high (orange), medium (amber), low (blue).
- **Status:** open, investigating, mitigating, resolved.
- The title and affected service, cluster and namespace.
- Age, and time to resolve once resolved.

## Event grouping

The incident manager groups events with the same **cluster, category and namespace** within a **five-minute window** into one incident. Ten pod crashes in three minutes in the `payments` namespace become one incident with ten source events, and one notification.

## Incident detail

<Screenshot name="incident-detail" alt="An incident as a tenant user sees it, with the cause and a proposed fix" />

### Overview

Title, description, category (`node_failure`, `pod_crash`, `security`, `performance`), affected service, and the source events that opened it.

### Timeline

Every change to the incident is recorded:

| Event | Meaning |
| --- | --- |
| **created** | The incident was opened, by TCR or by a person. |
| **acknowledged** | Someone took ownership. |
| **runbook_started** | An automated runbook began. |
| **escalated** | Severity was raised or the incident was escalated to another responder. |
| **resolved** | The incident was closed. |

### Runbooks

Runbooks are automated response steps that run when an incident matches their conditions. Each step is one of `kubectl`, `http`, `notify` or `wait`, and shows its status (pending, executing, success, failed) and output as it runs. See [Incident manager](../services/incident-manager.md#runbooks) to write runbooks.

### Actions

**Acknowledge** takes ownership of the incident, and its notifications stop escalating. **Escalate** raises the severity or hands the incident to the next responder. **Investigate with AI** launches an Incident Responder agent with the incident as context, and **Resolve** closes the incident and records the time it took to resolve.

## Post-incident review

When an incident is resolved, select **Generate review** to create a post-incident review (PIR): a summary of what happened, the timeline, contributing factors, what was done, and follow-up actions. The review can be edited and shared, and stays attached to the incident.

## Open an incident manually

Select **New Incident**, or use the API:

```bash
POST /api/incidents/api/v1/incidents
Content-Type: application/json

{
  "cluster_id": "prod-us-east",
  "title": "Elevated error rate on payments-api",
  "description": "5xx rate above 2% for 10+ minutes",
  "severity": "high",
  "category": "performance",
  "affected_service": "payments-api",
  "namespace": "payments"
}
```

## Next steps

- **[Incident manager](../services/incident-manager.md)**: correlation, runbooks, notifications and API.
- **[Your first AI investigation](../tutorials/ai-investigation.md)**: have an agent diagnose an incident.
