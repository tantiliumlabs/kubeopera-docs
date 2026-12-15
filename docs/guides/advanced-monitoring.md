---
sidebar_position: 7
description: "Work with logs, traces, SLOs and APM data programmatically: through the API and scripts."
---

# Advanced Monitoring

Tantilium CloudRunner (TCR) exposes its observability data through four services that scripts and CI jobs can query directly.

| Service | Gives you | Backed by |
| --- | --- | --- |
| [log-gateway](../services/log-gateway.md) | Logs for a service or namespace, plus extracted patterns. | Loki |
| [tracing-gateway](../services/tracing-gateway.md) | Trace detail, slow and failing traces, and the service map. | Jaeger |
| [apm-gateway](../services/apm-gateway.md) | Request rate, p99 latency and error rate per service. | Prometheus |
| [slo-manager](../services/slo-manager.md) | SLO compliance, error budget and burn rate. | Prometheus |

Each takes simple parameters, such as a service, a namespace or a time range, and builds the LogQL, PromQL or Jaeger query.

## Example: a deploy gate in CI

Block a deploy of the platform API if its error budget is nearly spent. slo-manager serves platform SLOs and needs a platform staff token; tenant SLOs are described in [SLOs and APM for your apps](./slos-and-apm.md).

```bash
BUDGET=$(curl -s -H "Authorization: Bearer $KUBEOPERA_TOKEN" \
  "https://kubeopera.example.com/api/slos/v1/slos/$SLO_ID/status" \
  | jq -r .error_budget_remaining)

if (( $(echo "$BUDGET < 0.1" | bc -l) )); then
  echo "Error budget below 10% — holding the deploy."
  exit 1
fi
```

## Sending your own traces

TCR runs an OpenTelemetry collector that forwards to Jaeger. Point your apps' OTLP exporter at it (see [Monitoring your applications](./monitoring.md#2-send-traces)) and their traces appear in tracing-gateway, the Traces page and AI investigations.

<Screenshot name="trace-detail" alt="One request followed across four services" />

## Next steps

- **[Dashboards reference](./advanced-dashboards.md)**: the same data in the UI.
