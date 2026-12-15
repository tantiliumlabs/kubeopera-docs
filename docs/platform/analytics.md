---
sidebar_position: 5
description: Forecast load, review detected anomalies and approve scaling decisions.
---

# Analytics

The Analytics page (`/analytics`) shows load **forecasts**, detected **anomalies**, and **scaling decisions** based on the forecasts. Its data comes from the [predictive scaler](../services/predictive-scaler.md) and the [anomaly detector](../services/anomaly-detector.md).

## Summary cards

- **Active Forecasts**: workloads with a current forecast.
- **Critical Anomalies**: unacknowledged anomalies at critical severity.
- **Pending Decisions**: scaling decisions waiting for approval.
- **Total Anomalies**: anomalies in the selected time range.

Filters at the top of the page narrow all sections by **cluster**, **namespace** and **time range**.

## Forecasts

Each workload with enough history has a forecast card: a line for expected load and a shaded band for the 95% confidence range.

<Screenshot name="analytics" alt="Forecasts for each workload, with the predicted range" />

### How forecasting works

The predictive scaler uses **Holt's linear trend method** (double exponential smoothing). It tracks the metric's current **level** and **trend** and projects them forward:

```text
Level:    L(t) = α·y(t) + (1-α)·(L(t-1) + T(t-1))
Trend:    T(t) = β·(L(t) - L(t-1)) + (1-β)·T(t-1)
Forecast: ŷ(t+h) = L(t) + h·T(t)          (h steps ahead)
```

- **α (alpha)** controls how quickly the level reacts to new data; **β (beta)** does the same for the trend. The defaults are 0.3 and 0.1, and can be tuned per deployment; see [predictive-scaler configuration](../services/predictive-scaler.md#configuration).
- The confidence band is **±1.96 × RMSE** of the model's recent errors.
- A workload needs at least **24 data points** before its first forecast. Until then, its card shows that data is still being collected.

## Anomalies

A table of anomalies detected across your clusters, newest first.

<Screenshot name="analytics-anomalies" alt="The Anomalies tab" />

| Column | Description |
| --- | --- |
| **Metric** | What was measured, for example `cpu_usage_pct` or `crash_loop_count`. |
| **Resource** | The affected resource or namespace. |
| **Value / Z-score** | The observed value, and how many standard deviations it was from normal. |
| **Baseline** | The rolling average the value was compared against. |
| **Severity** | Low, medium, high or critical. |
| **Investigation** | Whether an AI agent is investigating, and the outcome. |
| **Detected** | How long ago it was detected. |

Filter by severity, and select an anomaly to see its detail, the AI investigation (if any), and links to related incidents. **Acknowledge** marks it as seen; acknowledged anomalies are removed from the critical count.

## Scaling decisions

When a forecast shows a workload needs more or less capacity, the predictive scaler proposes a **scaling decision**. Each card shows:

- the workload (namespace and name);
- current → recommended replicas, with an up or down indicator;
- the reason and the model's confidence;
- the status: pending, approved, applied or rejected.

**Approve** applies the recommendation: if the workload has a HorizontalPodAutoscaler, Tantilium CloudRunner (TCR) raises its minimum replicas so the HPA and the forecast work together; otherwise it scales the Deployment directly. **Reject** records the rejection and leaves the cluster unchanged. Both actions are recorded with the user who took them.

<Screenshot name="analytics-decisions" alt="Scaling decisions waiting for approval" />

The **Cost Optimizer** agent can review pending decisions with the `get_scaling_forecasts` tool and recommend which to approve. Only a person approves or rejects them.

## Next steps

- **[Predictive scaler](../services/predictive-scaler.md)**: configuration and API.
- **[Anomaly detector](../services/anomaly-detector.md)**: alert rules and automatic investigations.
- **[From anomaly to approval](../agentic-ai/pipeline.mdx)**: how anomalies start automatic investigations.
