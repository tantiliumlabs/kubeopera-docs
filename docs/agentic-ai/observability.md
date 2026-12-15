---
sidebar_position: 5
description: "The current health of your clusters and environments, measured every 30 seconds and kept as history."
---

# Observability

The **Observability** screen (**AI Operations → Observability**) shows the health of a cluster or environment right now. Tantilium CloudRunner (TCR) measures it every 30 seconds and keeps every measurement, so you can also look back at earlier ones through the [API](#rest-api).

Staff see the health of the platform. Tenant users choose one of their vClusters and see only that one.

## What it shows

<Screenshot name="agent-observability" alt="The Observability page" />

| Measure | Meaning | Platform | Tenant vCluster |
| --- | --- | --- | --- |
| **Health score** | Overall health, from 0 to 100. | Yes | Yes |
| **Pods** | All pods, in any state. | Yes | Yes |
| **Failed pods** | Pods that stopped with an error. | Yes | Yes |
| **Crash loops** | Pods that keep restarting. | Yes | Yes |
| **CPU and memory usage** | Share of the cluster's capacity in use. | Yes | — |
| **Nodes ready** | Nodes able to run pods, out of all nodes. | Yes | — |
| **Kubernetes API response** | How long the cluster's API takes to answer. | Yes | — |
| **Security score** | Security posture, from 0 to 100. | Yes | — |
| **Estimated cost** | Current spend per hour. | Yes | Yes |

A measure that isn't available is left out.

## Where to look next

| To find out… | Use |
| --- | --- |
| Why a score dropped | An [AI agent](./overview.mdx), such as the SRE Orchestrator. |
| What changed before a problem | [Incidents](../platform/incidents.md). |
| How one app is doing | [Monitoring your applications](../guides/monitoring.md). |

## How it works

The **telemetry collector** (the `observability-agent-srv` service, port 8092) does the measuring:

1. It lists the registered clusters and every `Ready` tenant vCluster. The list refreshes every five minutes.
2. Every 30 seconds it reads the health and cost of each one from k8s-monitor, and the platform's security score from security-api.
3. It saves the result as a **snapshot** in the `observability` database schema.

A new vCluster appears within five minutes of becoming ready.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/telemetry/latest` | The newest snapshot of one target (`?cluster_id=`). |
| `GET` | `/api/v1/telemetry/history` | Earlier snapshots (`?cluster_id=&start=&end=&limit=`). |
| `GET` | `/api/v1/telemetry/clusters` | The targets you can ask for. |
| `GET` | `/healthz` | Health check. |

`cluster_id` is a cluster ID, or a tenant vCluster's namespace. Tenant users get only their own vClusters.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `COLLECTION_INTERVAL` | `30s` | How often to measure. |
| `TARGET_REFRESH_INTERVAL` | `5m` | How often to refresh the list of targets. |
| `K8S_MONITOR_BASE_URL` | `http://k8s-monitor:8085` | k8s-monitor address. |
| `SECURITY_API_BASE_URL` | `http://security-api:8086` | security-api address. |
| `SECURITY_API_KEY` | — | Shared secret for security-api. |
| `KUBEOPERA_API_BASE_URL` | — | Used to find clusters and vClusters. |
| `AUTH_SERVICE_BASE_URL` | — | Used to obtain the service's own access token. |
| `SERVICE_CLIENT_ID` / `SERVICE_CLIENT_SECRET` | — | The service's identity, with read-only platform scope. |
| `AUTH_JWT_ACCESS_SECRET` | — | Validates bearer tokens on the REST API. |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `RABBITMQ_URL` | — | RabbitMQ connection. |
| `PORT` | `8092` | HTTP port. |

## Troubleshooting

- **A vCluster has no data.** Check that its CloudSpace is `Ready`, then wait five minutes.
- **The figures stopped updating.** Check that the collector can reach k8s-monitor: `kubectl logs deploy/observability-agent-srv -n kubeopera-core`.
