---
sidebar_position: 6
description: How Tantilium CloudRunner measures whether each automated action actually helped, and feeds the result back into detection.
---

# Feedback Agent

**Service:** `feedback-agent-srv` · **Port:** 8095

The feedback agent is the last stage of the [reactive pipeline](./pipeline.mdx). After every automated action it measures the affected metric before and after, and sends the result to the analysis agent as a **feedback signal**. The analysis agent uses it to tune detection for that cluster and metric, so Tantilium CloudRunner (TCR) does not repeat actions that do not help.

## How it works

For each `ActionOutcome` consumed from `action.outcomes`, the agent:

1. **Records** the outcome, for the trend history on `/agents/feedback`.
2. **Finds the metric** the action is meant to affect (see [metric mapping](#metric-mapping)). Actions without a mapped metric are recorded but produce no signal.
3. **Takes the baseline**: the metric's value in the snapshot just before the action.
4. **Waits for the next snapshot** after the action has settled, and reads the metric again.
5. **Compares** the two. If the action succeeded and the metric improved, the result is a **reinforcement**; if the action failed, or the metric did not improve, it is a **correction**.
6. **Publishes** a `FeedbackSignal` to `feedback.signals`, with a `magnitude` reflecting how much the metric changed.

## Metric mapping

Each action is judged against the metric it is meant to improve:

| Action | Metric | "Improved" means |
| --- | --- | --- |
| `scale_deployment` | `cpu_usage_pct` | CPU utilization went down. |
| `restart_pod` | `crash_loop_count` | Fewer pods are crash-looping. |
| `cordon_node` | `memory_usage_pct` | Memory pressure went down. |
| `notify` | `health_score` | The health score went up. |

## Signal types

**Reinforcement**: the action succeeded and its metric improved against the baseline. The analysis agent lowers the threshold for that metric slightly (−0.05 × magnitude), so it detects similar problems sooner.

**Correction**: the action failed, or it succeeded but the metric did not improve. The analysis agent raises the threshold (+0.10 × magnitude), so it detects later and acts less often.

The result is based on **measured telemetry**, not on whether the Kubernetes API call succeeded. A scale-up that executes but does not bring CPU down is a correction.

## FeedbackSignal schema

```go
type FeedbackSignal struct {
    ClusterID string  `json:"cluster_id"`
    Metric    string  `json:"metric"`
    Signal    string  `json:"signal"`    // "reinforcement" | "correction"
    Magnitude float64 `json:"magnitude"` // 0–1: how strongly the metric responded
    ActionID  string  `json:"action_id"` // the action being judged
}
```

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/outcomes` | Outcome history with before/after values and the resulting signal (`?cluster_id=&limit=`). |
| `GET` | `/api/v1/signals` | Published feedback signals (`?cluster_id=&metric=`). |
| `GET` | `/healthz` | Health check. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `SETTLE_SNAPSHOTS` | `1` | How many snapshots to wait after an action before measuring. |
| `IMPROVEMENT_MIN_PCT` | `5` | The minimum relative change that counts as an improvement. |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `RABBITMQ_URL` | — | RabbitMQ connection. |
| `PORT` | `8095` | HTTP port. |
