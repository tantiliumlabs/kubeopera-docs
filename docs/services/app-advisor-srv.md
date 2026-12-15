---
sidebar_position: 18
description: "app-advisor-srv: a domain-aware AI advisor for each application, running inside every tenant's vCluster."
---

# App Advisor

**Service:** `app-advisor-srv` · **Port:** 8105

The App Advisor is an AI advisor that classifies **what each application does** and tailors its advice to that type. A checkout service, an ML training job and a nightly data pipeline get different recommendations.

Each tenant has a dedicated App Advisor inside its vCluster, deployed by [advisor-controller](./advisor-controller.md). It sees only that tenant's apps.

## Capabilities

<Screenshot name="app-detail" alt="The AI Advisor tab is on each app's management page" />

| Capability | Description |
| --- | --- |
| **Discovery** | Every 10 minutes, and on demand, finds the apps in the vCluster and builds a profile for each. |
| **Classification** | Assigns each app a domain (`ecommerce`, `api_service`, `ml_training`, `data_pipeline`, `auth`, `analytics` and others) from its image, labels and configuration. You can override it. |
| **Advice** | Recommendations with the reason each one matters for this type of app. |
| **Conversation** | A streaming chat per app about performance, reliability, scaling or cost. |
| **Change validation** | Predicts the impact of a proposed change before you apply it. |
| **Live metrics** | Request rate, latency, error rate, CPU, memory, replicas and restarts. |

## How advice is generated

1. **Profile**: discovery records each app's workload shape: replicas, resources, probes, volumes, autoscaling and traffic.
2. **Classify**: the app's domain is detected (or taken from your override).
3. **Evaluate**: the profile and live metrics are checked against best practices for that domain.
4. **Explain**: Claude writes each piece of advice with its reasoning, impact and the change to make.

Each advice item has a status: open, dismissed or implemented.

## Security

Every `/api/v1/*` route requires a valid token, and every request is checked against the tenant that owns the vCluster. The dashboard's AI Chat forwards the user's own token; agent-runtime uses a service token carrying the tenant it's working for. AI calls use the tenant's AI credential.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/discovered-apps` | Apps discovered in this vCluster. |
| `POST` | `/api/v1/discover` | Run discovery now. |
| `GET` | `/api/v1/profiles` | All app profiles. |
| `GET` · `PUT` | `/api/v1/apps/{app_id}/profile` | Read or override an app's profile (for example its domain). |
| `GET` | `/api/v1/apps/{app_id}/advice` | Advice for an app (`?status=`). |
| `POST` | `/api/v1/apps/{app_id}/advice/generate` | Generate fresh advice. |
| `POST` | `/api/v1/apps/{app_id}/advice/{advice_id}/dismiss` · `/implement` | Update an advice item's status. |
| `GET` · `POST` | `/api/v1/apps/{app_id}/sessions` | List or start conversations. |
| `POST` | `/api/v1/apps/{app_id}/sessions/{session_id}/query` | Ask a question (streams the answer). |
| `POST` | `/api/v1/apps/{app_id}/validate` | Validate a proposed change. |
| `GET` | `/api/v1/apps/{app_id}/live` | Live metrics. |
| `GET` | `/healthz` | Health check. |

## Configuration

advisor-controller configures each instance; you rarely need to change these.

| Variable | Default | Description |
| --- | --- | --- |
| `TENANT_ID` | — | The tenant this instance serves. |
| `DISCOVERY_INTERVAL` | `10m` | How often to rediscover apps. |
| `AUTH_JWT_ACCESS_SECRET` | — | Validates tokens. |
| `AUTH_SERVICE_BASE_URL` / `AI_CREDENTIAL_INTERNAL_API_KEY` | — | AI credential resolution. |
| `APM_GATEWAY_BASE_URL` | `http://apm-gateway:8101` | Source of request metrics. |
| `PORT` | `8105` | HTTP port. |
