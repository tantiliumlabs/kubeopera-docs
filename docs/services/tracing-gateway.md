---
sidebar_position: 13
description: "tracing-gateway: trace detail, slow and failing traces, and the service dependency map, from Jaeger."
---

import { EntityModel } from "@site/src/components/diagrams/Pictorial";

# Tracing Gateway

**Service:** `tracing-gateway` · **Port:** 8102

tracing-gateway serves **distributed traces**: the path of a request through your services, span by span. It queries [Jaeger](https://www.jaegertracing.io/) and returns normalized results for the Traces page, AI agents and scripts. It stores nothing.

To send traces, instrument your apps with OpenTelemetry. See [Monitoring your applications](../guides/monitoring.md#2-send-traces).

## Operations

<Screenshot name="service-map" alt="The service map, built from recent traces" />

| Operation | Returns |
| --- | --- |
| **Trace** | Every span of one request, with timings and errors. |
| **Service map** | Which services call which, call rates and error rates. |
| **Slow traces** | Requests slower than a threshold. |
| **Error traces** | Requests where any span failed. |

## Data model

<Screenshot name="trace-detail" alt="A trace and its spans" />

<EntityModel title="tracing-gateway data model" source={`
Trace
  ├── trace_id, duration_ms, error
  ├── services[]          unique services involved
  └── spans[]
        ├── span_id, parent_span_id, operation
        ├── service, start_ms, duration_ms
        ├── error, tags
        └── logs[]

ServiceMap
  ├── services[]
  └── edges[]
        ├── source, target
        ├── calls_per_min
        └── error_rate
`} />

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/traces/{id}` | A full trace with all spans. |
| `GET` | `/api/v1/traces/slow` | Slow traces (`?service=&min_ms=1000&limit=20`). |
| `GET` | `/api/v1/traces/errors` | Traces with errors (`?service=&limit=20`). |
| `GET` | `/api/v1/traces/search` | Search by service, operation, tags and time (`?service=&operation=&tags=&from=&to=`). |
| `GET` | `/api/v1/services/map` | The service dependency map. |
| `GET` | `/healthz` | Health check. |

Tenant users see only traces from their own services.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `JAEGER_URL` | `http://jaeger-query.monitoring:16686` | Jaeger query endpoint. |
| `AUTH_JWT_ACCESS_SECRET` | — | Validates tokens. |
| `PORT` | `8102` | HTTP port. |
