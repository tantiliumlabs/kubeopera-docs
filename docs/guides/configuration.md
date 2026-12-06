---
sidebar_position: 3
description: "How Tantilium CloudRunner services are configured: environment variables, ConfigMaps, secrets and the dashboard's settings."
---

# Configuration Guide

Every Tantilium CloudRunner (TCR) component, the dashboard and each backend service alike, is configured the same way: **environment variables**, supplied from a Kubernetes **ConfigMap** for ordinary settings and a **Sealed Secret** for sensitive ones. There is no central config file.

This guide covers changing configuration, the dashboard's settings, and where each service's options are documented.

## Changing a setting

Because every environment is managed with GitOps, configuration changes are commits:

1. Find the service's overlay for your environment: `fluxcd/apps/<service>/overlays/<env>/`.
2. Edit its ConfigMap patch (or re-seal its Secret; see [Setup: secrets](./setup.md#secrets)).
3. Commit and push. Flux applies the change, and the service restarts with the new configuration.

```yaml
# fluxcd/apps/analysis-agent-srv/overlays/production/config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: analysis-agent-srv-config
data:
  ANOMALY_Z_THRESHOLD_HIGH: "2.8"
  INSIGHT_PUBLISH_MIN_RISK_SCORE: "10"
```

:::tip
Keep differences between environments in their overlays, so they are visible in Git rather than set by hand on a running cluster.
:::

## Configuring the dashboard

The dashboard (`kubeopera-frontend`) reads two kinds of variable:

- **Server-side variables** are read when a request is handled. Change them and restart the pod.
- **`NEXT_PUBLIC_*` variables** are compiled into the browser bundle when the image is built. Changing them requires a rebuild.

`AUTH_APP_ID` (server-side, authoritative) and `NEXT_PUBLIC_AUTH_APP_ID` (initial value shown in the browser) must match. Set both, and rebuild after changing the public one.

### Service URLs

| Variable | Default | Service |
| --- | --- | --- |
| `NEXT_PUBLIC_AUTH_API_URL` | `http://localhost:8082` | auth-service |
| `KUBEOPERA_API_BASE_URL` | `http://kubeopera-api:8090` | kubeopera-api |
| `K8S_MONITOR_BASE_URL` | `http://k8s-monitor:8085` | k8s-monitor |
| `SECURITY_API_BASE_URL` | `http://security-api:8086` | security-api |
| `CICD_GATEWAY_BASE_URL` | `http://cicd-gateway:8087` | cicd-gateway |
| `ANOMALY_DETECTOR_BASE_URL` | `http://anomaly-detector:8088` | anomaly-detector |
| `PREDICTIVE_SCALER_BASE_URL` | `http://predictive-scaler:8089` | predictive-scaler |
| `INCIDENT_MANAGER_BASE_URL` | `http://incident-manager:8090` | incident-manager |
| `OBSERVABILITY_AGENT_SRV_BASE_URL` | `http://observability-agent-srv:8092` | observability-agent |
| `ANALYSIS_AGENT_SRV_BASE_URL` | `http://analysis-agent-srv:8093` | analysis-agent |
| `ACTION_AGENT_SRV_BASE_URL` | `http://action-agent-srv:8094` | action-agent |
| `FEEDBACK_AGENT_SRV_BASE_URL` | `http://feedback-agent-srv:8095` | feedback-agent |
| `RECOMMENDATION_AGENT_SRV_BASE_URL` | `http://recommendation-agent-srv:8096` | recommendation-agent |
| `AGENT_RUNTIME_BASE_URL` | `http://agent-runtime:8111` | agent-runtime |
| `K8S_OPTIMIZER_BASE_URL` | `http://k8s-optimizer:8097` | k8s-optimizer |
| `APP_INTERNAL_URL` | `http://localhost:3000` | The dashboard itself, for server-side calls between its own routes. |

Each service's hostname must also be on the dashboard's upstream allowlist. The defaults above are allowed; add other hostnames with `ALLOWED_UPSTREAM_HOSTS` (comma-separated).

### Metrics and observability

| Variable | Default | Description |
| --- | --- | --- |
| `METRICS_SOURCE` | `kubernetes` | Where the Dashboard's cluster metrics come from: `kubernetes`, `prometheus`, `datadog`, `newrelic` or `mock`. |
| `PROMETHEUS_URL` | `http://kube-prometheus-stack-prometheus.monitoring:9090` | Prometheus, used when `METRICS_SOURCE=prometheus` and always for latency, network and error-rate charts. |

`METRICS_SOURCE` is an environment-wide choice made by operators, not a per-user setting.

### AI

| Variable | Description |
| --- | --- |
| `AI_CREDENTIAL_INTERNAL_API_KEY` | Lets the dashboard's AI Chat resolve the caller's AI credential from auth-service. |

The AI Chat uses the same credential resolution as the agents: a tenant's own provider key if configured, otherwise the platform key. Configure the platform key under **Settings → AI Provider Key**.

## Configuring backend services

Each Go service reads its environment at startup. Most need:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Its PostgreSQL schema. |
| `RABBITMQ_URL` | The message bus, for services that publish or consume events. |
| `AUTH_JWT_ACCESS_SECRET` | Validates user access tokens. |
| `<SERVICE>_BASE_URL` | The address of each service it calls. |
| `PORT` | Its HTTP port. |

A service stops at startup with a clear error if a **required** variable is missing, so misconfiguration appears at deploy time. Each service's page under [Core Services](../services/overview.md) lists every variable it reads, its default and whether it's required.

## Where secrets live

| Secret | Where it's stored | Who manages it |
| --- | --- | --- |
| Database passwords, signing keys, service API keys | Sealed Secrets in Git | Operators, through GitOps. |
| Platform AI provider key | auth-service (encrypted) | Platform administrators, in **Settings → AI Provider Key**. |
| A tenant's own AI provider key | auth-service (encrypted) | Tenant administrators, in their settings. |
| Registry credentials | auth-service (encrypted) | Tenants, when deploying private images. |
| Cloud credentials for provisioning | auth-service (encrypted) | Platform administrators, in Cluster Management. |
| Personal access tokens | auth-service (hashed) | Each user, in **Settings → Access Tokens**. |

Credentials managed through the dashboard are encrypted at rest and not shown again after saving. Only a label and the last four characters are displayed.

## Next steps

- **[Advanced configuration](./advanced-config.md)**: resources, disruption budgets and overlays.
- **[Security](./security.md)**: authentication, authorization and hardening.
- **[Core Services](../services/overview.md)**: every service's configuration reference.
