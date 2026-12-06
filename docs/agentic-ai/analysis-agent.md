---
sidebar_position: 4
description: How the analysis agent detects anomalies with adaptive Z-scores, scores risk and decides what to do.
---

# Analysis Agent

**Service:** `analysis-agent-srv` · **Port:** 8093

The analysis agent makes the decisions in the [reactive pipeline](./pipeline.mdx). For every telemetry snapshot it produces:

1. **Anomalies**, detected with adaptive Z-scores.
2. A **risk score** from 0 to 100.
3. **Decisions** for the action agent, and **insights** for the recommendation agent and agent runtime.

It adjusts each cluster's thresholds from the outcomes of its decisions.

## Detecting anomalies

For each metric of each target, the agent keeps a **rolling window** of recent values (60 by default, about 30 minutes at the default collection interval). When a new value arrives it computes how unusual it is:

```text
z = (current_value − rolling_mean) / rolling_std_dev
```

A large `z` means the value is far from normal for this metric on this cluster. If `z` passes the threshold, the agent records an **anomaly** with the observed value, the baseline (mean), the Z-score and a severity.

**Starting thresholds** (each cluster's thresholds then adapt; see [below](#learning-from-feedback)):

| Z-score | Severity |
| --- | --- |
| ≥ 3.5 | critical |
| ≥ 2.5 | high |
| < 2.5 | normal, no anomaly |

:::note Z-scores
A fixed rule such as "CPU above 80%" suits some workloads and not others. A Z-score measures deviation from the metric's own baseline, so a batch cluster that always runs hot is not flagged, and a quiet API that suddenly doubles its CPU is.
:::

## Scoring risk

Each snapshot produces one `AnalysisResult`:

```go
type AnalysisResult struct {
    ID        string
    ClusterID string
    RiskScore float64    // 0–100
    Anomalies []Anomaly
    Decisions []Decision
    Summary   string
    CreatedAt time.Time
}
```

The risk score weights anomalies by severity:

```text
risk_score = min(100,
    25 × critical_count +
    10 × high_count     +
     5 × medium_count   +
     1 × low_count)
```

A single critical anomaly scores 25; three critical anomalies together push the score past 70, which launches an automatic SRE investigation.

## Decisions

For each anomaly the agent chooses a **decision** based on the metric and severity, and whether it may run automatically (`AutoApprove`). The defaults are:

| Metric | Condition | Decision | Runs automatically? |
| --- | --- | --- | --- |
| `cpu_usage` | severity ≥ high | `scale` | When critical; otherwise waits for approval |
| `crash_loop` | severity ≥ high | `restart` | Yes |
| `memory_usage` | severity = critical | `cordon` | No, always waits for approval |
| anything else | any | `notify` | Yes (no cluster change is made) |

Decisions that do not run automatically appear in the approval queue on `/agents/actions`. **Decision rules** change which decisions run automatically, per cluster:

```bash
PUT /api/v1/decision-rules/prod-us-east
Content-Type: application/json

{
  "rules": [
    { "metric": "cpu_usage",    "min_severity": "high",     "decision": "scale",   "auto_approve": true },
    { "metric": "memory_usage", "min_severity": "critical", "decision": "cordon",  "auto_approve": false }
  ]
}
```

## Publishing results

| Exchange | Message | When |
| --- | --- | --- |
| `analysis.decisions` | `DecisionPublishMessage`: the decisions for the action agent. | Every cycle with at least one decision. |
| `analysis.insights` | `InsightPublishMessage`: risk score, summary and anomalies. | When there is at least one anomaly and the risk score reaches `INSIGHT_PUBLISH_MIN_RISK_SCORE` (default 5). |

The insight threshold limits downstream AI work: the recommendation agent and agent runtime run only when the risk score reaches it.

## Learning from feedback

The analysis agent consumes `FeedbackSignal` messages from `feedback.signals` and adjusts the threshold for the signal's cluster and metric:

```go
// reinforcement — the action improved the metric
threshold[clusterID][metric] -= 0.05 * magnitude

// correction — the action failed or did not improve the metric
threshold[clusterID][metric] += 0.10 * magnitude

// thresholds are kept between 1.5 and 5.0
```

`magnitude` (0–1) reflects how strongly the metric responded, so a decisive result moves the threshold more than a marginal one. Thresholds are persisted, and each cluster's current thresholds are shown on `/agents/feedback`.

A cluster whose automatic actions help gets faster detection. A cluster whose actions do not help gets fewer detections, so an ineffective action is not repeated.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/results` | Recent analysis results (`?cluster_id=&limit=`). |
| `GET` | `/api/v1/results/latest` | The most recent result for a cluster. |
| `GET` | `/api/v1/thresholds` | Current adaptive thresholds (`?cluster_id=`). |
| `GET` / `PUT` | `/api/v1/decision-rules/{cluster_id}` | Read or change a cluster's decision rules. |
| `GET` | `/healthz` | Health check. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `ANOMALY_WINDOW_SIZE` | `60` | Rolling window size, in data points. |
| `ANOMALY_Z_THRESHOLD_HIGH` | `2.5` | Starting Z-score for high severity. |
| `ANOMALY_Z_THRESHOLD_CRITICAL` | `3.5` | Starting Z-score for critical severity. |
| `THRESHOLD_MIN` / `THRESHOLD_MAX` | `1.5` / `5.0` | Bounds for adaptive thresholds. |
| `INSIGHT_PUBLISH_MIN_RISK_SCORE` | `5` | Minimum risk score to publish an insight. |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `RABBITMQ_URL` | — | RabbitMQ connection. |
| `PORT` | `8093` | HTTP port. |
