---
sidebar_position: 1
description: "How Tantilium CloudRunner's backend services are built and connected: conventions, service catalog, ports and event exchanges."
---

# Core Services

Tantilium CloudRunner's backend is a set of Go services. Each owns one domain, its own database schema and its own API, and they communicate through REST calls and RabbitMQ events. This page lists the services, their shared conventions, and the events they exchange.

## Service catalog

| Group | Service | Port | What it does |
| --- | --- | --- | --- |
| **Platform** | [kubeopera-api](./kubeopera-api.md) | 8090 | Apps, deployments, builds, CloudSpaces, clusters, federation. |
| | [auth-service](./auth-service.md) | 8081 | Identity, tokens, SSO, RBAC and credential storage. |
| | [k8s-monitor](./k8s-monitor.md) | 8085 | Health scores, cost, metrics and anomaly signals. |
| | [Security](./security.mdx) | 8086 | Vulnerability scanning, posture and compliance. |
| | [cicd-gateway](./cicd-gateway.md) | 8087 | CI/CD webhooks, pipelines and runs. |
| | [workflow-manager](./workflow-manager.md) | 8120 | Cross-cluster Argo workflows, data and ML pipelines, model registry. |
| | [nodes-manager](./nodes-manager.md) | 8115 | Karpenter node pools, rightsizing, node health autopilot and savings. |
| | [cache-service](./cache-service.md) | 8080 | Shared caching and rate-limit counters. |
| **Automation** | [anomaly-detector](./anomaly-detector.md) | 8088 | Alert rules and self-healing. |
| | [predictive-scaler](./predictive-scaler.md) | 8089 | Load forecasts and scaling decisions. |
| | [incident-manager](./incident-manager.md) | 8090 | Incidents, correlation, runbooks and notifications. |
| **App delivery** | [App lifecycle](./app-lifecycle.mdx) | 8112 | Manifest generation from an app schema. |
| | [app-controller](./app-controller.md) | — | Reconciles `KubeOperaApp` resources through GitOps. |
| | [build-service](./build-service.md) | 8098 | Container image builds from source. |
| | [app-advisor-srv](./app-advisor-srv.md) | 8105 | Per-app profiles, advice and live metrics. |
| | [advisor-controller](./advisor-controller.md) | — | Runs an App Advisor in each tenant's vCluster. |
| **Observability** | [log-gateway](./log-gateway.md) | 8099 | Logs and log patterns (Loki). |
| | [slo-manager](./slo-manager.md) | 8100 | SLOs, error budgets and burn rates. |
| | [apm-gateway](./apm-gateway.md) | 8101 | Application performance metrics (Prometheus). |
| | [tracing-gateway](./tracing-gateway.md) | 8102 | Traces and service maps (Jaeger). |
| | [rca-engine](./rca-engine.md) | 8103 | AI root-cause analysis. |
| **Optimization** | [kubeopera-ai (Optimizer)](./kubeopera-ai.md) | 8113 | Continuous AI health and optimization analysis. |
| | [k8s-optimizer](./k8s-optimizer.md) | 8097 | ML-based resource right-sizing. |
| **Infrastructure** | [tenant-controller](./tenant-controller.md) | — | Reconciles `Tenant` resources into CloudSpaces. |
| | [host-cluster-controller](./host-cluster-controller.md) | — | Reconciles `HostCluster` resources. |
| | [cluster-provisioner](./cluster-provisioner.md) | — | Provisions cloud clusters with Terraform. |
| | [gitops-scaffolder](./gitops-scaffolder.md) | — | Generates GitOps environments for new clusters. |

The reactive AI pipeline and agent runtime are documented in [AI Agents](../agentic-ai/overview.mdx): observability-agent-srv (8092), analysis-agent-srv (8093), action-agent-srv (8094), feedback-agent-srv (8095), recommendation-agent-srv (8096) and agent-runtime (8111).

### Service port reference

Use these ports with `kubectl port-forward` to reach a service directly:

```bash
kubectl port-forward -n kubeopera-core svc/k8s-monitor 8085:8085
curl localhost:8085/healthz
```

Two services share port 8090 (kubeopera-api and incident-manager); they have different Service names, so forward each to a different local port.

## How every service is built

Services follow **hexagonal architecture**: business logic in the core, and adapters for HTTP, messaging and storage around it. Every service has the same layout:

```text
cmd/server/main.go                   Entry point: wire dependencies, start the server
internal/
  core/
    domain/                          Domain types
    ports/                           Interfaces: repositories, publishers, clients
    services/                        Business logic (depends only on ports)
  adapters/
    http/                            Router, handlers, auth middleware, DTOs
    messaging/rabbitmq/              Consumers and publishers
    repository/postgres/             Database repositories
migrations/                          SQL migrations for the service's own schema
deployments/
  base/                              Kubernetes manifests
  overlays/{development,staging,production}/
Dockerfile
```

### Shared conventions

| Concern | Convention |
| --- | --- |
| **HTTP** | `chi` router; JSON APIs under `/api/v1`; `GET /healthz` for liveness and readiness; `GET /metrics` for Prometheus; OpenAPI at `/openapi.json`. |
| **Auth** | Every API requires authentication through the shared auth middleware: user or service tokens issued by auth-service. |
| **Data** | Each service owns a PostgreSQL schema; no foreign keys or queries across schemas. Migrations run on startup and must succeed before the service reports ready. |
| **Messaging** | Durable RabbitMQ `topic` exchanges; queue names `{consumer}.{exchange}`; failed messages retried, then dead-lettered to `{queue}.dlq`. |
| **Configuration** | Environment variables; required variables are validated at startup. |
| **Observability** | Structured JSON logs, Prometheus metrics, OpenTelemetry traces. |

## Events

Services publish events to RabbitMQ topic exchanges, and any service can subscribe. A new capability subscribes to existing events without changes to the services that publish them.

| Exchange | Routing keys | Publisher | Consumers |
| --- | --- | --- | --- |
| `observability.telemetry` | `telemetry.{cluster}` | observability-agent-srv | analysis-agent-srv |
| `analysis.decisions` | `decision.{type}` | analysis-agent-srv | action-agent-srv |
| `analysis.insights` | `insight.{severity}` | analysis-agent-srv | recommendation-agent-srv, agent-runtime |
| `action.outcomes` | `outcome.{status}` | action-agent-srv | feedback-agent-srv |
| `feedback.signals` | `signal.{type}` | feedback-agent-srv | analysis-agent-srv |
| `k8s.anomalies` | `anomaly.{source}.{severity}` | k8s-monitor, kubeopera-ai | anomaly-detector, incident-manager |
| `k8s.selfheal` | `selfheal.{status}` | anomaly-detector | incident-manager |
| `security.posture` | `posture.{severity}` | security-collector | incident-manager |
| `cicd.events` | `cicd.{provider}.{event}` | cicd-gateway | observability-agent-srv, incident-manager |
| `incidents.events` | `incident.{event}` | incident-manager | kubeopera-api (webhooks), agent-runtime |
| `nodes.events` | `nodes.{event}` | nodes-manager | incident-manager, observability-agent-srv |

Routing keys start with a fixed segment per exchange, and consumers bind with a pattern such as `anomaly.#`, so every publisher's messages reach every consumer of that exchange.

## Next steps

- **[Configuration](../guides/configuration.md)**: how services are configured.
- **[Monitoring](../guides/monitoring.md#monitoring-kubeopera-itself)**: watching the services themselves.
- **[Overall Perspective](../platform/system-architecture.mdx)**: how the services fit into the platform.
