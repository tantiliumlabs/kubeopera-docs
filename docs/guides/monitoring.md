---
sidebar_position: 4
description: Instrument your applications for Tantilium CloudRunner, and monitor and alert on the platform itself.
---

# Monitoring Guide

This guide covers two things:

1. **Monitoring your applications**: instrumenting an app for Tantilium CloudRunner's dashboards, SLOs, APM, tracing and AI agents.
2. **Monitoring Tantilium CloudRunner (TCR) itself**: how the platform's own services are scraped, visualized and alerted on.

## Monitoring your applications

TCR collects cluster-level signals such as CPU, memory, restarts and pod status for every workload, and request rate, latency and errors at the ingress for every web app. For in-app detail, such as per-route metrics and traces, add the following.

<Screenshot name="tenant-performance" alt="Performance: how the apps in one environment are running" />

### 1. Expose Prometheus metrics

Serve metrics on a `/metrics` endpoint using a Prometheus client library for your language ([Go](https://github.com/prometheus/client_golang), [Python](https://github.com/prometheus/client_python), [Java](https://github.com/prometheus/client_java), [Node.js](https://github.com/siimon/prom-client)). At a minimum, record HTTP requests with the standard labels:

```text
http_requests_total{service, route, method, status}
http_request_duration_seconds_bucket{service, route, method, le}
```

To have TCR scrape it, turn on **Metrics** in the Deploy Application wizard and enter the port and path, or add the annotations:

```yaml
metadata:
  annotations:
    prometheus.io/scrape: "true"
    prometheus.io/port: "9898"
    prometheus.io/path: "/metrics"
```

Your app's latency, throughput and error rate now appear in **APM**, on the Dashboard's observability panels and in the AI agents' view of your app.

### 2. Send traces

Instrument your app with [OpenTelemetry](https://opentelemetry.io/docs/languages/) and export traces with OTLP to TCR's collector:

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector.monitoring:4317
OTEL_SERVICE_NAME=payments-api
```

<Screenshot name="tenant-traces" alt="Traces your services have sent" />

Traces appear in **Monitoring → Traces**, and the service map shows how your services call each other.

### 3. Log to standard output

Write logs to stdout/stderr, preferably as JSON with `level`, `msg` and a `trace_id`. TCR collects them with Loki; they appear on your app's **Logs** tab, and log patterns feed root-cause analysis.

<Screenshot name="tenant-logs" alt="Searching the logs of every app in an environment" />

### Define SLOs

Once your app exposes metrics, define service-level objectives in **Monitoring → SLOs**, for example *99.9% of checkout requests succeed over 30 days*. TCR tracks the error budget and burn rate and alerts before the budget runs out. See [SLOs and APM for your apps](./slos-and-apm.md).

<Screenshot name="tenant-slos" alt="SLOs for each app" />

## Monitoring Tantilium CloudRunner itself {#monitoring-kubeopera-itself}

TCR's services are monitored with the same tools as any workload: Prometheus, Grafana and Alertmanager, installed as part of every environment.

<Screenshot name="performance" alt="Performance & Health: the control plane, nodes and pods" />

### Metrics

Every TCR service exposes Prometheus metrics on `/metrics`, on the same port as its API, and ships a `ServiceMonitor` so the Prometheus Operator scrapes it:

```yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: kubeopera-api
spec:
  selector:
    matchLabels:
      app: kubeopera-api
  endpoints:
    - port: http
      interval: 30s
      path: /metrics
```

Each service reports request rate, latency and errors per route, plus metrics specific to the service, such as messages consumed and processing time for event-driven services.

:::tip
If a service's panels go flat, check that its `ServiceMonitor` port matches a port the container listens on. Prometheus's **Targets** page shows any target it cannot scrape.
:::

### Dashboards

Grafana ships with dashboards for the platform, provisioned from Git alongside the services they cover:

- **Platform overview**: health of every TCR service at a glance.
- **Per-service**: request rate, latency, errors and saturation.
- **Message bus**: RabbitMQ queue depth, publish and consume rates, and unroutable messages.
- **Data stores**: PostgreSQL and Redis.

Tenant-facing views of apps (cost, performance, security, SLOs and traces) are in the TCR dashboard itself, under **Monitoring**.

### Alerting

Alert rules are `PrometheusRule` resources in Git, evaluated by Prometheus and routed by Alertmanager. The default rules cover:

- elevated HTTP error rate or latency on any service;
- high CPU or memory per pod;
- growing RabbitMQ queues or unroutable messages;
- failed Flux reconciliations;
- certificates close to expiry.

<Screenshot name="tenant-alerts" alt="Alert rules and the channels that receive them" />

Route alerts by severity to the channels your team uses, whether Slack, PagerDuty, Opsgenie or email, by editing the Alertmanager configuration in your environment:

```yaml
route:
  receiver: slack-alerts
  routes:
    - matchers: [ severity="critical" ]
      receiver: pagerduty
receivers:
  - name: slack-alerts
    slack_configs:
      - channel: "#alerts"
  - name: pagerduty
    pagerduty_configs:
      - routing_key_file: /etc/alertmanager/secrets/pagerduty-key
```

## Next steps

- **[Advanced monitoring](./advanced-monitoring.md)**: logs, traces, SLOs and APM programmatically.
- **[Dashboards reference](./advanced-dashboards.md)**: what each Monitoring page shows.
- **[Troubleshooting](./troubleshooting.md)**: what to check when something looks wrong.
