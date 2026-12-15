---
sidebar_position: 10
description: "log-gateway: search logs, extract patterns and fetch context by service and namespace, without writing LogQL."
---

# Log Gateway

**Service:** `log-gateway` · **Port:** 8099

<Screenshot name="tenant-logs" alt="The Logs page" />

log-gateway is the log read API for the dashboard, AI agents and the RCA engine. Callers ask for logs by **service**, **namespace** and **time range**; log-gateway builds the LogQL, queries [Loki](https://grafana.com/oss/loki/) and returns normalized results. It stores nothing.

## Operations

| Operation | Returns |
| --- | --- |
| **Search** | Log lines for a service or namespace in a time range, optionally filtered by text or level. |
| **Patterns** | Recurring line shapes (for example `connection refused to <_>:5432`) with counts. A new or growing pattern usually marks what changed. |
| **Context** | The most recent lines for one service, for a quick look or as AI agent context. |
| **Tail** | New lines as they arrive. |

## How queries are built

| Request | LogQL selector |
| --- | --- |
| `/search?service=payments-api` | `{app="payments-api"}` |
| `/search?namespace=prod&service=api` | `{namespace="prod", app="api"}` |
| `/search?service=api&contains=timeout` | `{app="api"} \|= "timeout"` |
| `/patterns?service=api` | `{app="api"} \| pattern` |

Tenant users only see logs from their own vClusters: log-gateway adds the tenant's namespaces to every selector from the caller's token.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/logs/search` | Search logs (`?service=&namespace=&contains=&level=&start=&end=&limit=`). |
| `GET` | `/api/v1/logs/patterns` | Recurring patterns and counts (`?service=&window=1h`). |
| `GET` | `/api/v1/logs/context` | Recent lines (`?service=&namespace=&lines=`). |
| `GET` | `/api/v1/logs/tail` | Stream new lines as they arrive (Server-Sent Events). |
| `GET` | `/healthz` | Health check. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `LOKI_URL` | `http://loki-gateway.monitoring:80` | Loki endpoint. |
| `AUTH_JWT_ACCESS_SECRET` | — | Validates tokens. |
| `PORT` | `8099` | HTTP port. |
