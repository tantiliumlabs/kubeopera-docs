---
sidebar_position: 6
description: anomaly-detector evaluates your alert rules against anomaly events and runs approved self-healing actions.
---

import { EntityModel } from "@site/src/components/diagrams/Pictorial";

# Anomaly Detector

**Service:** `anomaly-detector` · **Port:** 8088 · **Database schema:** `anomaly`

anomaly-detector applies **explicit, named rules** to anomalies. It receives anomaly events from k8s-monitor and the Optimizer, checks them against the **alert rules** you define, runs the self-healing action a rule specifies (automatically, or after approval), and records everything.

It complements the [reactive AI pipeline](../agentic-ai/pipeline.mdx). The pipeline decides its response from context; an alert rule always runs the action it specifies, which suits critical workloads.

## How it works

1. An anomaly event arrives on `k8s.anomalies` (from k8s-monitor or kubeopera-ai).
2. The detector stores it and finds matching **alert rules** for its cluster and metric.
3. For each matching rule:
   - if `auto_approve` is **true**, it asks the [action agent](../agentic-ai/action-agent.md) to run the rule's action;
   - if **false**, the action waits for approval in the action queue.
4. The result is recorded as a **remediation** and published to `k8s.selfheal`, where the incident manager picks it up.

## Alert rules

```bash
POST /api/v1/alert-rules
Content-Type: application/json

{
  "cluster_id": "prod-us-east",
  "name": "High CPU on API pods",
  "metric": "cpu_usage_pct",
  "condition": "z_score_gt",
  "threshold": 2.5,
  "severity": "high",
  "namespace": "api",
  "action": "scale_up",
  "enabled": true,
  "auto_approve": false
}
```

| Field | Values |
| --- | --- |
| `condition` | `gt` (value above), `lt` (value below), `z_score_gt` (unusually high for this metric) |
| `action` | `notify`, `restart_pod`, `cordon_node`, `scale_up` |
| `namespace`, `resource` | Optional. Limit the rule to specific workloads. |
| `auto_approve` | Run the action automatically (`true`) or wait for approval (`false`). |

### Default behaviour

With no custom rules, these defaults apply.

| Anomaly | Action |
| --- | --- |
| Repeated pod restarts, severity high or above | Restart the pod. |
| Critical node memory usage | Cordon the node, after approval. |
| High CPU usage on a Deployment | Scale up by one replica. |
| Anything else | Notify only. |

:::caution
Cordoning stops new pods landing on a node but does not move existing ones. Use it for nodes under resource exhaustion, and drain the node if pods need to move.
:::

## Domain model

<EntityModel title="anomaly-detector data model" source={`
AnomalyEvent
  ├── id, cluster_id, source
  ├── metric, value, baseline, z_score
  ├── severity: low | medium | high | critical
  ├── namespace, resource, message
  ├── acknowledged, remediation_id
  └── detected_at

AlertRule
  ├── id, cluster_id, name
  ├── metric, condition, threshold, severity
  ├── namespace?, resource?
  ├── action, enabled, auto_approve

Remediation
  ├── id, anomaly_id, rule_id, action_id
  ├── action_type, target_kind, target_name, namespace
  ├── status: pending | awaiting_approval | executing | success | failed
  └── created_at, completed_at
`} />

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/anomalies` | Anomaly events (`?cluster_id=&severity=&start=&end=`). |
| `POST` | `/api/v1/anomalies/{id}/acknowledge` | Acknowledge an anomaly. |
| `GET` | `/api/v1/anomalies/stats` | Counts by severity. |
| `GET` · `POST` | `/api/v1/alert-rules` | List or create alert rules. |
| `PUT` · `DELETE` | `/api/v1/alert-rules/{id}` | Update or delete a rule. |
| `GET` | `/api/v1/remediations` | Remediation history. |
| `POST` | `/api/v1/remediations/{id}/retry` | Retry a failed remediation. |
| `GET` | `/healthz` | Health check. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `RABBITMQ_URL` | — | RabbitMQ connection. |
| `ACTION_AGENT_SRV_BASE_URL` | `http://action-agent-srv:8094` | Where actions are executed. |
| `PORT` | `8088` | HTTP port. |
