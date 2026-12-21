---
sidebar_position: 3
description: Every major Tantilium CloudRunner component and what it is responsible for.
---

# Components

Tantilium CloudRunner (TCR) is made of components that each own one job. This page lists what each component does, what it talks to, and where its full documentation is. For how they fit together, see [Architecture](./architecture.mdx).

| Group | Components |
| --- | --- |
| [Dashboard](#dashboard) | The TCR dashboard and its API gateway |
| [Platform services](#platform-services) | kubeopera-api, auth-service, k8s-monitor, security services, nodes-manager, cache service |
| [Automation services](#automation-services) | CI/CD gateway, anomaly detector, predictive scaler, incident manager |
| [Application delivery](#application-delivery) | App service, app-controller, build-service |
| [Workflows and pipelines](#workflows-and-pipelines) | workflow-manager, Argo controllers, Spark Operator, Kubeflow Training Operator, KServe, MLflow |
| [AI agents](#ai-agents) | agent-runtime, its agents, policy gate and approvals |
| [Observability services](#observability-services) | log-gateway, slo-manager, apm-gateway, tracing-gateway, rca-engine, Optimizer |

## Dashboard

### Tantilium CloudRunner UI {#kubeopera-ui}

The web dashboard, built with the Next.js App Router, TypeScript and Tailwind CSS. The main areas are:

- **Dashboard**: cluster health at a glance, with live metric cards.
- **Clusters**: provision, connect and compare clusters.
- **Apps**: create, deploy and observe applications.
- **Pipelines**: CI/CD runs with stage-by-stage timelines.
- **Workflows**: every Argo Workflow run across the fleet, plus data pipelines, ML pipelines and the model registry.
- **Analytics**: forecasts with confidence bands, anomalies and scaling approvals.
- **Incidents**: incident list, detail and timeline.
- **AI Agents**: automatic investigations (**Analysis**), their conclusions (**Recommendations**), proposed changes (**Approvals**), and **Runs** with a live view of each agent's reasoning and tool calls.
- **Monitoring**: cost, performance, security, SLOs, APM and distributed traces.
- **Nodes**: nodes, node groups and Karpenter node pools, with the autopilot feed and savings.
- **AI Chat**: a streaming assistant that can query every service.

<Screenshot name="dashboard" alt="The administrator dashboard" />

Every backend call goes through the dashboard's server-side API routes (`/api/*`), which authenticate the caller, enforce the service allowlist and forward to the right microservice. See [Architecture](../platform/system-architecture.mdx#2-api-gateway).

## Platform services

### kubeopera-api

The core application and cluster API. It manages cluster registration and lifecycle, application CRUD, deployments, pipelines and builds. Creating an app creates a `KubeOperaApp` custom resource for [app-controller](#app-controller) to deliver. → [kubeopera-api](../services/kubeopera-api.md)

### auth-service

Identity for the whole platform: sign-in with OAuth2 providers (Google, GitHub, Keycloak) or email and password, JWT issuance, sessions and role-based access control. → [auth-service](../services/auth-service.md)

### k8s-monitor

Polls the Kubernetes API and cloud provider APIs on a regular cycle and produces:

- a cluster health score (0–100) from node readiness, pod health and control-plane status;
- cost per namespace and workload for each cloud and for on-premises clusters;
- right-sizing recommendations for over-provisioned and idle workloads;
- node and pod metrics.

→ [k8s-monitor](../services/k8s-monitor.md)

### Security services

A three-part scanning pipeline:

- **security-cron** schedules scans;
- **security-collector** scans cluster resources for vulnerabilities and misconfigurations and publishes findings to `security.posture`;
- **security-api** stores findings and serves posture summaries, findings and compliance scores.

→ [Security](../services/security.mdx)

### nodes-manager

Node management built on Karpenter, on every cluster: node pool profiles, provisioning and consolidation, rightsizing, placement scoring, spot analysis, the node health autopilot and savings reporting. It publishes scaling events to `nodes.events`. → [nodes-manager](../services/nodes-manager.md)

### Cache service

A Redis-backed cache for frequently read data, which reduces load on PostgreSQL. → [Cache service](../services/cache-service.md)

## Automation services

<Screenshot name="analytics" alt="Forecasts from the predictive scaler, on the Analytics page" />

### CI/CD gateway

Receives GitHub and GitLab webhooks (verified with HMAC-SHA256), records pipelines, runs and stages, and publishes pipeline events to `cicd.events` for other services to react to. → [CI/CD gateway](../services/cicd-gateway.md)

### Anomaly detector

Stores the anomalies published to `k8s.anomalies`, hands each one to agent-runtime to investigate, and logs what came of it. It changes nothing itself. → [Anomaly detector](../services/anomaly-detector.md)

### Predictive scaler

Forecasts load from historical metrics using Holt-Winters smoothing, with 95% confidence bands, and proposes scaling decisions that you approve from the Analytics page or through an AI agent. It needs at least 24 data points before its first forecast. → [Predictive scaler](../services/predictive-scaler.md)

### Incident manager

Manages incidents from detection to resolution:

- consumes anomalies, hand-off results and security findings;
- groups related events (same cluster, category and namespace within five minutes) into one incident to prevent alert storms;
- runs runbooks (kubectl, HTTP, notify and wait steps);
- notifies Slack and PagerDuty;
- tracks MTTR, MTBF and SLA compliance.

→ [Incident manager](../services/incident-manager.md)

## Application delivery

<Screenshot name="apps" alt="Apps on the Workloads page" />

### App service

The manifest generator. Given an app definition (name, image, ports, resources, autoscaling, ingress), it produces Kubernetes manifests. → [App lifecycle](../services/app-lifecycle.mdx)

### app-controller

The operator that reconciles `KubeOperaApp` resources: it resolves the tenant's vCluster, generates manifests through the app service, commits them to the fleet Git repository, and configures Flux inside the vCluster to deploy them. Deleting the app removes everything it created. → [app-controller](../services/app-controller.md)

### build-service

Builds container images from a Git repository with Kaniko, so apps can be deployed from source code. → [build-service](../services/build-service.md)

## Workflows and pipelines

<Screenshot name="workflows" alt="Workflow runs across clusters" />

### workflow-manager

Records every Argo Workflow run on every cluster TCR manages, and runs tenants' data and ML pipelines. It compiles each pipeline into an Argo workflow template, provisions each tenant's isolated namespace and storage, and runs the ML pipeline stages that tenant code is not allowed to run: registering a model version, applying the promotion gate, and deploying the model as a canary that rolls back automatically. → [workflow-manager](../services/workflow-manager.md)

### Argo Workflows, Argo Events and the Spark Operator

Tenants' pipelines run on a dedicated Argo Workflows controller on the host cluster, separate from the one that runs CI/CD builds. Argo Events turns webhooks, S3 notifications and Kafka messages into pipeline runs, and the Spark Operator runs pipelines' Spark applications. → [Data Pipelines](../platform/data-pipelines.md)

### Training, serving and tracking

- The Kubeflow Training Operator runs distributed PyTorch training.
- A GPU node pool that scales from zero provides GPUs for training and serving.
- KServe on Knative serves each tenant's models, with canary releases and scale to zero.
- A shared MLflow server records every experiment; each tenant sees only its own. → [ML Pipelines](../platform/ml-pipelines.md)

## AI agents

TCR has nine AI agents, each with a specific purpose and its own ID and version, listed in the Agent Registry. They run on **Agent Core** (the agent-runtime service). Every model call goes through the LLM gateway, which works with Claude, OpenAI-compatible models and local models. → [AI Agents](../agentic-ai/overview.mdx)

<Screenshot name="agents" alt="The AI Agents page" />

The **SRE Orchestrator** runs end-to-end investigations with access to every tool. The others each cover one area: the **Security Auditor** looks at posture, findings and RBAC; the **Cost Optimizer** at spend, waste and right-sizing; the **Incident Responder** triages and remediates incidents; the **App Advisor** reviews one application against best practices; the **Load Test Analyst** finds performance bottlenecks in load-test results; and **Node Operations** handles node pools, capacity and consolidation.

When k8s-monitor detects a high or critical anomaly, anomaly-detector hands it to agent-runtime, which starts an SRE Orchestrator investigation automatically. → [From anomaly to approval](../agentic-ai/pipeline.mdx)

Agents read freely, but every change they want becomes an **approval**: the exact payload and a dry-run plan, executed only after a person approves it. A versioned policy sets each agent's autonomy and denies changes in system namespaces outright. → [Policy and approvals](../agentic-ai/policy-and-approvals.md)

Every tool call is streamed to the UI and stored, so each run has a complete, reviewable history. Every model call is metered by the LLM gateway against monthly spend caps. → [LLM gateway](../agentic-ai/llm-gateway.md)

## Observability services

Four services give the rest of TCR one interface to telemetry. **log-gateway** translates service and namespace queries into LogQL and returns log lines and extracted patterns from Loki. **slo-manager** stores SLO definitions, evaluates them against Prometheus, and reports error budget and burn rate. **apm-gateway** serves per-service request rate, p99 latency and error rate from Prometheus, and **tracing-gateway** serves trace detail, service dependency maps and slow or failing trace search from Jaeger.

<Screenshot name="traces" alt="Searching traces" />

Two services build on them. **rca-engine** gathers anomalies, logs and incidents in parallel and asks Claude for a structured root cause, with contributing factors and a confidence score. The **Optimizer** (kubeopera-ai) continuously assesses cluster health, offers on-demand optimization and load-test analysis, and publishes degradation signals to `k8s.anomalies` for the anomaly detector.

→ [Observability services](../services/log-gateway.md)
