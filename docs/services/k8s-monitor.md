---
sidebar_position: 2
description: k8s-monitor collects health, cost and metrics from every cluster and publishes anomaly signals.
---

# K8s Monitor

**Service:** `k8s-monitor` · **Port:** 8085 · **Database schema:** `k8s_monitor`

k8s-monitor collects cluster state. On a regular cycle it reads every registered cluster from the Kubernetes API and cloud pricing APIs, and produces the **health scores**, **cost**, **metrics** and **right-sizing recommendations** shown across Tantilium CloudRunner (TCR). It also detects statistical anomalies and publishes them for the automation services.

## What happens each cycle

Every 60 seconds (by default), for each cluster:

1. **Read state**: nodes, pods, control-plane components and API latency.
2. **Score health**: compute a 0–100 health score (see below).
3. **Price it**: fetch current pricing and compute cost per node, namespace and workload.
4. **Find idle capacity**: flag over-provisioned and idle workloads.
5. **Record**: store a `MetricPoint` in the time-series history.
6. **Detect anomalies**: compare each metric with its rolling baseline.
7. **Publish**: send any anomalies to the `k8s.anomalies` exchange.

## Health score

The score starts at 100 and loses points for each problem found:

| Condition | Penalty |
| --- | --- |
| Each not-ready node | −5 |
| Each node under memory pressure | −3 |
| Each node under disk pressure | −4 |
| Each node under PID pressure | −2 |
| Each node with network unavailable | −6 |
| Each failed pod | −2 |
| Each crash-looping pod | −2.5 |
| More than 10 restarting pods | −5 |
| Control plane degraded | −30 (−15 if only the API server is affected) |
| Each unhealthy control-plane component | −8 |
| Cluster CPU ≥ 95% (≥ 80%: −5) | −10 |
| Cluster memory ≥ 95% (≥ 80%: −5) | −10 |

<Screenshot name="performance" alt="The health score and what it is built from" />

The result is kept between 0 and 100. The health response includes every issue that cost points, with a message and, where possible, a suggested fix.

## Cost

k8s-monitor prices each node from its cloud provider's on-demand or spot price (AWS, Azure, Google Cloud and Oracle Cloud), or from a configurable rate card for on-premises nodes. It allocates node cost to pods by their resource requests, then rolls it up by namespace, workload and tenant.

<Screenshot name="cost" alt="Cost Monitoring" />

## History

With `DATABASE_URL` set, metric points are stored in PostgreSQL, so history survives restarts, charts can show long time ranges, and the predictive scaler has data to forecast from. Without it, the newest points are kept in memory (`--ring-buffer-capacity`, default 1000 per cluster).

## Anomaly detection

After each cycle, a statistical detector compares the newest sample of each metric with the previous 60 (`--anomaly-window`):

```text
z = (current − mean) / standard deviation
```

It checks the health score, CPU %, memory %, failed pods, crash loops and API server latency. Detection starts once 10 samples exist. A metric that hasn't varied is skipped, and |z| below 2.5 (`--anomaly-z-threshold`) is ignored.

| \|z\| | Severity |
| --- | --- |
| 4.0 or more | `critical` |
| 3.0 or more | `high` |
| 2.5 or more | `medium` |

Each anomaly is published to the `k8s.anomalies` topic exchange with routing key `anomaly.{severity}`. The message carries `cluster_id`, `metric`, `value`, `z_score`, `baseline`, `std_dev`, `severity`, `message` and `detected_at`. The [anomaly detector](./anomaly-detector.md) hands high and critical ones to agent-runtime for an [automatic investigation](../agentic-ai/pipeline.mdx), and the [incident manager](./incident-manager.md) opens incidents from them. Without `RABBITMQ_URL`, anomalies are only logged.

Without `DATABASE_URL`, samples are kept in memory and lost on restart, so detection pauses for the first 10 samples after each restart.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health score, issues, node and control-plane status. |
| `GET` | `/api/health/namespace/{ns}` | Health for one namespace or tenant vCluster. |
| `GET` | `/api/cost` | Cost by namespace, workload and resource type. |
| `GET` | `/api/optimizer` | Over-provisioned and idle workloads, with suggested sizes. |
| `GET` | `/api/metrics/pods` | CPU and memory per pod (`?namespace=`). |
| `GET` | `/api/metrics/nodes` | CPU, memory and disk per node. |
| `GET` | `/api/history` | Metric history (`?cluster_id=&start=&end=`). |
| `GET` | `/api/anomalies` | Recent anomalies. |
| `GET` | `/api/combined` | Health, cost and metrics in one call (used by the Dashboard). |
| `GET` | `/healthz` | Health check. |

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| `--interval` | `60s` | How often to run a cycle. |
| `DATABASE_URL` | — | PostgreSQL time-series store. Optional; without it samples are kept in memory. |
| `RABBITMQ_URL` | — | RabbitMQ connection, for anomaly publishing. |
| `--anomaly-window` | `60` | Samples in the rolling window. |
| `--anomaly-z-threshold` | `2.5` | Lowest \|z\| that counts as an anomaly. |
| `--cluster-id` | hostname | Cluster ID stamped on anomaly events. |
| `ANOMALY_RABBITMQ_EXCHANGE` | `k8s.anomalies` | Exchange anomalies are published to. |
| `ONPREM_RATE_CARD` | — | Path to a rate card for pricing on-premises nodes. |
| `AUTH_JWT_ACCESS_SECRET` | — | Validates bearer tokens. |
| `PORT` | `8085` | HTTP port. |
