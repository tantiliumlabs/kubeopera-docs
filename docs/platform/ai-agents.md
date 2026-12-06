---
sidebar_position: 7
description: Monitor the AI pipeline, launch reasoning agents and follow their work as it happens.
---

# AI Agents UI

The **AI Agents** section shows the activity of Tantilium CloudRunner's AI: the reactive pipeline, which runs continuously, and the reasoning agents that users or the platform start to investigate problems. For how the agents work, see [AI Agents](../agentic-ai/overview.mdx).

## Agent overview (`/agents`)

A status card for each service in the reactive pipeline, updated continuously from its health endpoint.

The **observability agent** collects telemetry snapshots, the **analysis agent** detects anomalies and makes decisions, and the **action agent** carries out approved remediations. The **feedback agent** measures whether those actions helped, and the **recommendation agent** turns insights into recommendations.

Below the cards, a flow diagram shows how events move between them, as described in [Reactive AI Pipeline](../agentic-ai/pipeline.mdx).

## Each agent's page

Every pipeline agent has its own page with its latest output:

| Page | Shows |
| --- | --- |
| `/agents/observability` | Recent telemetry snapshots per cluster. |
| `/agents/analysis` | Analysis results: anomalies, risk scores and decisions. |
| `/agents/actions` | Actions taken, their reasons and outcomes. |
| `/agents/feedback` | Feedback signals and how thresholds have adapted per cluster. |
| `/agents/recommendations` | Recommendations, by priority and category. |

## Agent runs (`/agents/runs`)

An **agent run** is one session of a reasoning agent working on a goal. The runs list shows each run's agent type, cluster, prompt, status (with a spinner while running), duration, trigger (manual or automatic) and start time.

### Start a run

1. Select **New Run**.
2. Choose an **agent type**.

   | Agent | Use for |
   | --- | --- |
   | SRE Orchestrator | Open-ended investigation across all areas |
   | Security Auditor | Security posture, findings and RBAC |
   | Cost Optimizer | Spend, waste and rightsizing |
   | Incident Responder | Triage and resolution of an active incident |
   | App Advisor | Review of one application against best practices |
   | Load Test Analyst | Performance and load-test results |
   | NodeOps | Node pools, capacity and consolidation |

3. Choose the **cluster**.
4. Describe the task in the **prompt**, including the symptom and the time frame.
5. Select **Start Run**. The run's page opens immediately.

The same request through the API:

```bash
POST /api/agents/runtime/api/v1/runs
Content-Type: application/json

{
  "agent_type": "sre_orchestrator",
  "cluster_id": "prod-us-east",
  "prompt": "Investigate why memory usage has been climbing for the last 2 hours"
}
```

Runs also start **automatically**: when the analysis agent's risk score for a cluster exceeds 70, an SRE Orchestrator run is launched with the analysis as context.

## Run detail (`/agents/runs/{id}`)

The run view streams the agent's work as it happens.

**Left, the reasoning trace:**

- **Thinking** (purple, collapsible): the agent's reasoning between steps.
- **Tool calls** (blue): each tool the agent calls, with its input.
- **Tool results** (green): the result and how long it took.
- **Tool errors** (red): calls that failed, and how the agent recovered.

**Right, the output:** the agent's findings and recommendations, streamed as they are written.

If the connection drops, the view reconnects and catches up. The run continues on the server, and its full history is saved.

### How streaming works

The page subscribes to a Server-Sent Events stream:

```text
GET /api/agents/runtime/api/v1/runs/{id}/stream
Content-Type: text/event-stream
```

Each event is a JSON object:

```json
{ "type": "thinking", "run_id": "abc-123", "payload": "Let me start by checking..." }
{ "type": "tool_call", "run_id": "abc-123", "payload": { "tool": "get_cluster_health", "input": "{}" } }
{ "type": "tool_result", "run_id": "abc-123", "payload": { "tool": "get_cluster_health", "duration_ms": 143 } }
{ "type": "text", "run_id": "abc-123", "payload": "The cluster health score is 72/100..." }
{ "type": "done", "run_id": "abc-123", "payload": null }
```

The stream ends with `done` or `error`. The same endpoint can be used for integrations, for example posting run results to a chat channel.

## Next steps

- **[Your first AI investigation](../tutorials/ai-investigation.md)**: a step-by-step tutorial.
- **[Agent runtime](../agentic-ai/agent-runtime.md)**: agents, tools and models in depth.
