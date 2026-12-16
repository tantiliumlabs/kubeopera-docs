---
sidebar_position: 2
description: "The Tantilium CloudRunner REST API by area (apps, CloudSpaces, clusters, pipelines, incidents, AI and more), with examples."
---

# REST API Reference

This page maps the Tantilium CloudRunner (TCR) REST API by area and shows the most common calls. Each service page has the complete endpoint list, and the [OpenAPI descriptions](./overview.md#openapi) have every request and response schema.

All paths below are relative to your API base URL (`https://<your-domain>/api`) and require a bearer token; see [API Overview](./overview.md#authentication).

## Endpoints by area

| Area | Gateway prefix | Service reference |
| --- | --- | --- |
| Apps, deployments, builds, CloudSpaces, clusters | `/kubeopera` | [kubeopera-api](../services/kubeopera-api.md) |
| Users, roles, tokens, SSO | `/auth` | [auth-service](../services/auth-service.md) |
| Health, cost, metrics | `/k8s-monitor` | [k8s-monitor](../services/k8s-monitor.md) |
| Security posture | `/security` | [Security](../services/security.mdx) |
| Pipelines and runs | `/cicd` | [cicd-gateway](../services/cicd-gateway.md) |
| Anomalies and alert rules | `/anomalies` | [anomaly-detector](../services/anomaly-detector.md) |
| Forecasts and scaling decisions | `/forecasts` | [predictive-scaler](../services/predictive-scaler.md) |
| Incidents and runbooks | `/incidents` | [incident-manager](../services/incident-manager.md) |
| Nodes, node pools, rightsizing, autopilot, savings | `/nodes` | [nodes-manager](../services/nodes-manager.md) |
| Workflows, data and ML pipelines, models | `/kubeopera` | [workflow-manager](../services/workflow-manager.md) |
| AI pipeline | `/agents/{observability,analysis,action,feedback,recommendation}` | [AI Agents](../agentic-ai/overview.mdx) |
| Agent runs | `/agents/runtime` | [agent-runtime](../agentic-ai/agent-runtime.md) |
| Logs, traces, APM, SLOs | `/logs`, `/tracing`, `/apm`, `/slos` | [Observability services](../services/log-gateway.md) |

## Common tasks

The examples use:

```bash
export TCR_API=https://cloudrunner.example.com/api
export AUTH="Authorization: Bearer $TCR_TOKEN"
```

### Deploy an app

```bash
curl -X POST $TCR_API/kubeopera/api/v1/apps -H "$AUTH" -H "Content-Type: application/json" -d '{
  "name": "hello",
  "cloudspace_id": "b1f0…",
  "source": { "type": "image", "image": "ghcr.io/stefanprodan/podinfo:6.7.0" },
  "port": 9898,
  "resources": { "cpu_request": "100m", "memory_request": "64Mi" },
  "tls": true
}'
```

Poll until it is reachable:

```bash
curl $TCR_API/kubeopera/api/v1/apps/{id}/deploy-status -H "$AUTH"
# { "phase": "Verifying", "gitops": "Synced", "ready_replicas": 1, "reachable": false }
```

### Scale an app

```bash
curl -X POST $TCR_API/kubeopera/api/v1/apps/{id}/scale -H "$AUTH" \
  -H "Content-Type: application/json" -d '{ "replicas": 3 }'
```

### Roll back an app

```bash
curl $TCR_API/kubeopera/api/v1/apps/{id}/deployments -H "$AUTH"   # revision history
curl -X POST $TCR_API/kubeopera/api/v1/apps/{id}/rollback -H "$AUTH" \
  -H "Content-Type: application/json" -d '{ "revision": 4 }'
```

### Check a cluster's health

```bash
curl $TCR_API/k8s-monitor/api/health -H "$AUTH"
# { "healthScore": 87, "readyNodes": 5, "totalNodes": 5, "issues": [ … ] }
```

### List open incidents

```bash
curl "$TCR_API/incidents/api/v1/incidents?status=open" -H "$AUTH"
```

### Approve a pending action

```bash
curl $TCR_API/agents/action/api/v1/actions/pending -H "$AUTH"
curl -X POST $TCR_API/agents/action/api/v1/actions/{id}/approve -H "$AUTH"
```

### Start an AI investigation and stream it

```bash
RUN=$(curl -s -X POST $TCR_API/agents/runtime/api/v1/runs -H "$AUTH" \
  -H "Content-Type: application/json" -d '{
    "agent_type": "sre_orchestrator",
    "cluster_id": "prod-us-east",
    "prompt": "Why did the health score drop in the last hour?"
  }' | jq -r .run_id)

curl -N $TCR_API/agents/runtime/api/v1/runs/$RUN/stream -H "$AUTH"
```

### Report a CI run

Pipelines also accept a per-pipeline **reporting token**, so CI does not need a user token. See [Pipelines](../platform/pipelines.md#option-2-report-from-your-ci-job).

## Next steps

- **[Webhooks](./webhooks.md)**: get notified instead of polling.
- **[kubeopera-api](../services/kubeopera-api.md)**: the complete app and cluster API.
