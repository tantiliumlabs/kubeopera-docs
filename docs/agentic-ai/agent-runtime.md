---
sidebar_position: 4
description: "The agent runtime: agents, tools, durable runs, tenant scoping, the chat, the model gateway, spend caps, API and configuration."
---

# Agent Runtime

**Service:** `agent-runtime` · **Port:** 8111 · **Database schema:** `agents`

agent-runtime runs **Agent Core**, the engine behind every AI agent in Tantilium CloudRunner (TCR). It starts runs on request and for anomalies, executes them durably, gates every change behind a person's approval, routes model calls across providers, and meters every call against spend caps. The dashboard's AI pages, the chat sidebar and the AI spend console all read from it.

## How an agent works

Agents follow the **ReAct** loop: reason, call a tool, read the result, repeat.

1. The agent receives a **goal** (the prompt) and its scope: a host cluster, or a tenant's vCluster.
2. It **thinks** about what it needs. Its reasoning streams to the run view.
3. It **calls tools**, several in parallel if it needs to.
4. It reads the results and decides the next step, until it can answer or reaches its iteration limit.
5. Its **final answer** is stored as the run's summary.

## Agents

| Agent (`agent_type`) | Model tier | Max iterations | Default autonomy | Tools |
| --- | --- | --- | --- | --- |
| `sre_orchestrator` | standard | 20 | propose | All |
| `incident_responder` | standard | 15 | propose | Incidents, anomalies, cluster health, pod and node metrics, runbooks, post-incident reports, app versions, `drain_node_action`, `rollback_deployment`, `restart_deployment` |
| `node_ops` | standard | 15 | propose | Node pools and claims, scheduling decisions, spot market, consolidation, placement, health, incidents, anomalies, `drain_node_action` |
| `app_advisor` | standard | 12 | observe | App profile, advice and live metrics, health, pod metrics, anomalies |
| `load_test_analyst` | standard | 10 | observe | Load-test analysis, optimization status, health, pod and node metrics, forecasts, anomalies |
| `security_auditor` | fast | 10 | observe | Security posture, clusters, anomalies, incidents |
| `cost_optimizer` | fast | 10 | observe | Cost, optimization report, scaling forecasts, clusters, multi-cluster overview |

Autonomy decides whether an agent can propose changes; see [Policy and approvals](./policy-and-approvals.md).

### What each agent focuses on

- **SRE Orchestrator**: starts broad and correlates signals across services. It reports a situation summary, key findings, root cause analysis, recommended actions and monitoring checkpoints. Every automatic investigation uses it.
- **Incident Responder**: works an incident with the OODA loop (observe, orient, decide, act). It assesses blast radius, finds the cause, proposes runbooks, and drafts the post-incident review.
- **Node Operations**: reviews node pools, placement, spot use and consolidation, explains pending pods, and proposes drains within PodDisruptionBudgets.
- **App Advisor**: reviews one application in its business context and gives prioritized advice.
- **Load Test Analyst**: compares load-test results with baselines and live metrics to find performance bottlenecks and capacity limits.
- **Security Auditor**: separates immediate threats from technical debt across vulnerabilities, RBAC, network policy and compliance.
- **Cost Optimizer**: finds short-term and structural savings in rightsizing, idle capacity and scaling.

## Tools

Downstream calls time out after 15 seconds. Services that need a JWT get a short-lived service token. **Tenant-safe** tools can be pinned to a tenant's vCluster: agent-runtime overwrites the scoping argument before the call.

| Tool | Source | Effect | Tenant-safe |
| --- | --- | --- | --- |
| `get_cluster_health`, `get_node_metrics`, `get_cluster_cost`, `get_multi_cluster_overview` | k8s-monitor | read | No (host-wide) |
| `get_pod_metrics`, `get_optimization_report` | k8s-monitor | read | Yes (`namespace`) |
| `get_cluster_list` | kubeopera-api | read | No |
| `get_anomaly_events`, `get_alert_rules` | anomaly-detector | read | Yes (`cluster_id`) |
| `get_incidents` | incident-manager | read | Yes (`cluster_id`) |
| `get_runbook_execution`, `generate_post_incident_report` | incident-manager | read | No |
| `get_security_posture` | security-api | read | Yes (`cluster_id`) |
| `get_pipeline_status` | cicd-gateway | read | Yes (`cluster_id`) |
| `get_scaling_forecasts` | predictive-scaler | read | Yes (`cluster_id`) |
| `get_scheduling_decisions` | nodes-manager | read | Yes (`cluster_id`) |
| `get_node_pools`, `get_node_claims`, `get_spot_market`, `get_workload_placement`, `get_consolidation_plan` | nodes-manager | read | No |
| `get_optimization_status`, `get_load_test_analysis` | kubeopera-ai | read | No |
| `get_resource_optimizer_status`, `get_resource_optimizer_recommendations` | k8s-optimizer | read | No |
| `get_app_profile`, `get_app_advice`, `get_app_live_metrics` | app-advisor-srv, with the caller's token | read | Tenant chat only |
| `drain_node_action` ✎ | nodes-manager: cordon the node, then evict its pods | write | No (shared host) |
| `get_deployment_revisions` | kubeopera-api: an app's versions | read | Yes (`namespace`) |
| `rollback_deployment` ✎ | kubeopera-api: put an app back to an earlier version | write | Yes (`namespace`) |
| `restart_deployment` ✎ | kubeopera-api: restart one of the platform's deployments | write | No (shared host) |
| `execute_runbook` ✎ | incident-manager: run a runbook | write | No |

✎ = change tool, gated by [policy](./policy-and-approvals.md).

:::note
`rollback_deployment` restores the image, port, environment variables and resources of the revision it names. The change goes through Git, like a [rollback in the dashboard](../services/kubeopera-api.md#deployment-history-and-rollback). It works on customers' apps. The platform's own services are rolled back by reverting the change in the GitOps repository.
:::

External MCP servers listed in `MCP_SERVERS` add their **read-only** tools to platform runs.

## Runs

A run is one agent working on one goal. It has an agent type, a scope, a trigger (`manual` or `auto`), a prompt, a status, a summary, token counts, cost and the model that answered.

### Durable execution

- Creating a run inserts the run and a job on the `agent_runs` queue in Postgres in **one transaction**, so a run is never lost between the two. The queue uses [River](https://riverqueue.com).
- Each replica runs `AGENT_RUN_WORKERS` workers (default 4). An attempt is limited to `AGENT_RUN_TIMEOUT` (default 20 minutes), and a run gets at most 3 attempts.
- If a replica dies, another one picks up its runs. On shutdown, running runs go back to `pending` and are retried.
- Retried: provider unavailable, temporary errors, interruption by shutdown. Not retried: refusals, a missing AI credential, an exhausted spend cap, invalid requests, timeouts.
- A reaper fails runs stuck in `pending` or `running` for longer than any run could take.
- Status is `pending`, `running`, `completed` or `failed`. A failed run's summary starts with `failed:`.

### Streaming

`GET /api/v1/runs/{id}/stream` is a Server-Sent Events stream of `thinking`, `text`, `tool_call`, `tool_result`, `tool_error` and `retry` events, ending with `done` or `error`. Clients that connect late receive the stored events first, and any number of clients can watch one run. Browsers pass the token as `?token=`, because EventSource can't set headers.

### Automatic runs

anomaly-detector posts high and critical anomalies to `POST /internal/v1/anomalies`. agent-runtime starts an `sre_orchestrator` run with `trigger: auto`, one per cluster or vCluster at a time. See [From anomaly to approval](./pipeline.mdx).

## Tenant scoping

A run with a `target_namespace` (a tenant vCluster's host namespace) is a **tenant run**.

- A tenant user can only start runs on their own Ready vClusters. agent-runtime checks this with auth-service and kubeopera-api, using the user's token.
- A tenant run gets only the tenant-safe tools. Its namespace is written into every call, and a tool that can't be scoped fails closed.
- Runs, tool calls and approvals are filtered by the caller's tenant. Another tenant's run returns `404`.
- A tenant run's model calls use the tenant's AI credential and count against the tenant's cap.

## Chat

`POST /api/v1/chat` answers questions in the dashboard's chat sidebar. It streams newline-delimited JSON events (`text`, `tool_start`, `tool_end`, then `done` or `error`). It uses the standard tier, at most 8 model turns per answer, and **never** has change tools. Staff get the read-only catalogue; tenant users get the three app tools, called with their own token.

## MCP server

`/mcp` serves the read-only tool catalogue over the Model Context Protocol (streamable HTTP), for staff and their own assistants. Change tools are not served, because there is no run to bind an approval to. Each tool carries `tantilium/effect` and `tantilium/scope` metadata.

## Models

Every model call goes through the **model gateway**. An agent requests a tier, and the gateway uses the first available model in that tier's list. A list can mix Claude, OpenAI-compatible and local models.

| Tier | Default model | Override |
| --- | --- | --- |
| fast | `anthropic/claude-haiku-5-5` | `LLM_TIER_FAST` |
| standard | `anthropic/claude-sonnet-5-5` | `LLM_TIER_STANDARD` |
| deep | `anthropic/claude-opus-5-5` | `LLM_TIER_DEEP` |

- An override is a comma-separated list of `provider/model` references. Providers are `anthropic`, `openai`, and `local` for any OpenAI-compatible server.
- The gateway tries a tier's models in order. It moves to the next only for a retryable error, before anything has streamed. Models without tool support are skipped for requests that use tools.
- Extended thinking and prompt caching are on for agent runs.
- **AI credentials:** for Anthropic, each run uses its tenant's own key if one is configured, or else the platform key within the tenant's quota. agent-runtime asks auth-service for it on every run.

## Metering and spend caps

- Every model call writes one row to `agents.llm_usage`: provider, model, input and output tokens, cache reads and writes, cost, and who it was for (tenant, run, agent).
- Cost comes from a built-in price table. Override it with `LLM_PRICES`.
- Before each call, the gateway checks the month-to-date spend against the **monthly cap** of the tenant, or of the platform for staff and platform runs. Over the cap, the call fails and isn't retried. If the usage store can't be read, calls are allowed.
- Staff set caps in the AI Spend console (`/api/v1/usage/limits`). A tenant's cap comes from its own setting, then the default-tenant setting, then `AGENT_MONTHLY_BUDGET_USD`. The platform cap comes from its setting, then `AGENT_PLATFORM_MONTHLY_BUDGET_USD`. `0` means no cap.
- Other services that call models (rca-engine, incident-manager, kubeopera-ai, app-advisor-srv, the support chat) meter through `POST /internal/v1/usage` and check caps with `POST /internal/v1/budget/check`, which answers `402` when a cap is used up. All AI spend is in one table under the same caps.

## Tracing

With `OTEL_EXPORTER_OTLP_ENDPOINT` set, agent-runtime exports OpenTelemetry spans: one per run attempt (agent, run, tenant, trigger, attempt), one per model call (GenAI semantic conventions), and one per tool call (tool and effect).

## REST API

User endpoints need an auth-service JWT.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/runs` | Create a run: `agent_type`, `prompt`, and `cluster_id` or, for tenants, `target_namespace`. |
| `GET` | `/api/v1/runs` | The newest 50 runs, filtered by `?agent_type=&status=&cluster_id=&trigger=`. |
| `GET` | `/api/v1/runs/{id}` | One run, with its summary, tokens and cost. |
| `GET` | `/api/v1/runs/{id}/stream` | Server-Sent Events stream. |
| `GET` | `/api/v1/runs/{id}/tool-calls` | Stored tool calls. |
| `POST` | `/api/v1/chat` | Chat answer, streamed as NDJSON. |
| `GET` | `/api/v1/approvals`, `/api/v1/approvals/{id}` | Approvals; see [Policy and approvals](./policy-and-approvals.md#api). |
| `POST` | `/api/v1/approvals/{id}/approve`, `/reject` | Decide an approval. |
| `GET` | `/api/v1/usage` | Spend by tenant, agent, model and day (`?from=&to=&group_by=&tenant_id=`). |
| `GET` | `/api/v1/usage/limits` | Monthly caps (staff). |
| `PUT` · `DELETE` | `/api/v1/usage/limits/{scope}` | Set or clear a cap (staff). `scope` is a tenant ID, the default tenant or the platform. |
| `GET·POST` | `/mcp` | Read-only tools over MCP (staff). |
| `GET` | `/healthz` | Health check. |
| `GET` | `/metrics` | Prometheus metrics. |

Internal endpoints take `X-Internal-Key`:

| Method | Path | Key | Description |
| --- | --- | --- | --- |
| `POST` | `/internal/v1/anomalies` | `AGENT_RUNTIME_INTERNAL_KEY` | Start an automatic run for an anomaly. |
| `POST` | `/internal/v1/usage` | `AI_USAGE_INTERNAL_KEY` | Record another service's model usage. |
| `POST` | `/internal/v1/budget/check` | `AI_USAGE_INTERNAL_KEY` | Check a cap before a model call. |

## Data model

| Table | Holds |
| --- | --- |
| `agents.runs` | Runs: agent, scope, tenant, trigger, prompt, status, summary, tokens, cost, model, attempts, times. |
| `agents.tool_calls` | Every tool call, with its input after tenant scoping, output and duration. |
| `agents.approvals` | Proposed changes and their decisions. |
| `agents.llm_usage` | One row per model call. |
| `agents.spend_limits` | Monthly caps by scope. |
| River tables | The durable run queue. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8111` | HTTP port. |
| `DATABASE_URL` | — | PostgreSQL: runs, approvals, usage and the run queue. |
| `AUTH_JWKS_URL` | — | Validates user tokens. |
| `AUTH_JWT_ACCESS_SECRET` | — | Mints short-lived service tokens for downstream calls. |
| `AUTH_SERVICE_BASE_URL`, `AI_CREDENTIAL_INTERNAL_API_KEY` | — | AI credential and quota lookups. |
| `KUBEOPERA_API_BASE_URL`, `KUBEOPERA_INTERNAL_API_KEY` | — | Clusters, namespace owners, app versions, rollbacks and restarts. Without the key, anomalies in tenant namespaces don't start runs. |
| `AGENT_RUNTIME_INTERNAL_KEY` | — | Turns on `/internal/v1/anomalies`; must match anomaly-detector's. |
| `AI_USAGE_INTERNAL_KEY` | — | Turns on `/internal/v1/usage` and `/internal/v1/budget/check`. |
| `AGENT_ANOMALY_MIN_SEVERITY` | `high` | Lowest anomaly severity that starts an automatic run. |
| `AGENT_POLICY_FILE` | built-in | Policy document. |
| `AGENT_RUN_WORKERS` | `4` | Run workers per replica. |
| `AGENT_RUN_TIMEOUT` | `20m` | Time limit per attempt. |
| `AGENT_MONTHLY_BUDGET_USD` | `0` | Tenant cap when none is set in the console. `0` = no cap. |
| `AGENT_PLATFORM_MONTHLY_BUDGET_USD` | `0` | Platform cap when none is set in the console. |
| `LLM_TIER_FAST`, `LLM_TIER_STANDARD`, `LLM_TIER_DEEP` | see [Models](#models) | Models per tier. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` | — | Anthropic provider. |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL` | — | OpenAI provider. |
| `LLM_LOCAL_BASE_URL`, `LLM_LOCAL_API_KEY` | — | OpenAI-compatible local provider. |
| `LLM_PRICES` | built-in | Price overrides. |
| `MCP_SERVERS` | — | External MCP servers, as `name=url,…`. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | — | OpenTelemetry traces. |
| `K8S_MONITOR_BASE_URL`, `ANOMALY_DETECTOR_BASE_URL`, `INCIDENT_MANAGER_BASE_URL`, `SECURITY_API_BASE_URL`, `CICD_GATEWAY_BASE_URL`, `PREDICTIVE_SCALER_BASE_URL`, `NODES_MANAGER_BASE_URL`, `KUBEOPERA_AI_BASE_URL`, `K8S_OPTIMIZER_BASE_URL`, `APP_ADVISOR_BASE_URL` | localhost | Tool endpoints. |
