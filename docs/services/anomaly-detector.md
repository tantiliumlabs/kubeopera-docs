---
sidebar_position: 6
description: anomaly-detector records anomaly events and hands high and critical ones to agent-runtime for investigation.
---

import { EntityModel } from "@site/src/components/diagrams/Pictorial";

# Anomaly Detector

**Service:** `anomaly-detector` · **Port:** 8088 · **Database schema:** `anomaly`

anomaly-detector records every anomaly published on `k8s.anomalies` and hands it to [agent-runtime](../agentic-ai/agent-runtime.md), which decides whether to investigate. It doesn't change anything on a cluster itself: any fix comes from the investigating agent, as an [approval](../agentic-ai/policy-and-approvals.md) a person decides.

See [From anomaly to approval](../agentic-ai/pipeline.mdx) for the whole path.

## How it works

<Screenshot name="analytics-anomalies" alt="Detected anomalies on the Analytics page" />

1. It consumes the queue `anomaly-detector.events`, bound to the `k8s.anomalies` topic exchange with `anomaly.#`. A message that fails to process is requeued once.
2. It stores the anomaly.
3. It picks a **suggested action**. The agent receives it as a hint only:

   | Anomaly | Hint |
   | --- | --- |
   | `crash_loop_count`, high or critical | `restart_pod` |
   | `memory_usage_pct`, critical | `cordon_node` |
   | `cpu_usage_pct`, high | `scale_deployment` |
   | Anything else | `notify` |

4. It writes a `pending` **remediation log** and calls agent-runtime's `POST /internal/v1/anomalies` with `X-Internal-Key` (15-second timeout).
5. It updates the log with the result:

   | Status | Meaning |
   | --- | --- |
   | `handed_off` | agent-runtime started a run. The log records the run ID and tenant. |
   | `skipped` | No run started, with the reason: for example the severity is below agent-runtime's minimum, or an automatic run for that cluster is already active. |
   | `failed` | The hand-off failed. The log records the error. |

6. It publishes the log to `k8s.selfheal` with routing key `heal.{action}`.

A failed hand-off is recorded rather than redelivered, so one bad anomaly can't block the queue. Retry it with `POST /api/v1/remediations/{id}/retry`, which writes a new log noted `retry of {id}`.

If `AGENT_RUNTIME_URL` or `AGENT_RUNTIME_INTERNAL_KEY` isn't set, anomalies are still recorded, and every hand-off is `skipped`.

## Alert rules

You can store named **alert rules** per cluster through the API. Agents can read them with the `get_alert_rules` tool as context. They don't trigger actions: whether an anomaly is investigated depends on its severity, and any change goes through an approval.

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
  "action": "scale_deployment",
  "enabled": true
}
```

| Field | Values |
| --- | --- |
| `condition` | `gt` (value above), `lt` (value below), `z_score_gt` (unusually high for this metric) |
| `action` | `notify`, `restart_pod`, `cordon_node`, `scale_deployment` |

## Domain model

<EntityModel title="anomaly-detector data model" source={`
AnomalyEvent
  ├── id, cluster_id
  ├── metric, value, baseline, z_score
  ├── severity: low | medium | high | critical
  ├── namespace, resource, message
  ├── acknowledged
  └── detected_at

RemediationLog
  ├── id, anomaly_id, cluster_id
  ├── action_type (the hint), target_kind, target_name, namespace
  ├── status: pending | handed_off | skipped | failed
  ├── run_id, tenant_id, note, error_msg
  └── executed_at, completed_at

AlertRule
  ├── id, cluster_id, name
  ├── metric, condition, threshold, severity
  └── action, enabled
`} />

## REST API

All endpoints need an auth-service JWT.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/anomalies` | Anomaly events (`?cluster_id=&namespace=&severity=&start=&end=&limit=`, default limit 100). |
| `POST` | `/api/v1/anomalies/{id}/acknowledge` | Acknowledge an anomaly. |
| `GET` | `/api/v1/anomalies/stats` | Counts by severity. |
| `GET` · `POST` | `/api/v1/alert-rules` | List or create alert rules. |
| `GET` · `PUT` · `DELETE` | `/api/v1/alert-rules/{id}` | Read, update or delete a rule. |
| `GET` | `/api/v1/remediations` | Remediation logs. |
| `POST` | `/api/v1/remediations/{id}/retry` | Retry a hand-off. |
| `GET` | `/health` | Health check. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8088` | HTTP port. |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `MIGRATIONS_DIR` | — | Database migrations. |
| `RABBITMQ_URL` | — | RabbitMQ connection. |
| `AGENT_RUNTIME_URL` | — | agent-runtime's base URL. |
| `AGENT_RUNTIME_INTERNAL_KEY` | — | Must match agent-runtime's `AGENT_RUNTIME_INTERNAL_KEY`. |
| `AUTH_JWKS_URL` | — | Validates user tokens. |
| `AUTH_JWT_ACCESS_SECRET` | — | Validates HS256 tokens while they're still accepted. |
