---
sidebar_position: 7
description: "The AI Agents screens: automatic investigations, recommendations, approvals, runs, usage and the chat sidebar."
---

# AI Agents UI

The **AI Agents** section shows what Tantilium CloudRunner's AI is doing. It covers the investigations it starts on its own, what they concluded, the changes waiting for your approval, and any run you start yourself. For how the agents work, see [AI Agents](../agentic-ai/overview.mdx).

Every screen calls [agent-runtime](../agentic-ai/agent-runtime.md) through the dashboard's proxy, `/api/agents/runtime/*`, with your own token. You see only what your role allows: staff see every run and approval; tenant users see their own tenant's.

| Screen | Path | Shows |
| --- | --- | --- |
| [AI Agents](#ai-agents) | `/agents` | The agents, what each one does and its latest activity. |
| [Analysis](#analysis) | `/agents/analysis` | Automatic investigations of anomalies. |
| [Recommendations](#recommendations) | `/agents/recommendations` | What those investigations concluded, and the changes waiting. |
| [Approvals](#approvals) | `/agents/approvals` | Proposed changes to approve or reject. |
| [Runs](#runs) | `/agents/runs` | Every run; start a new one. |
| [Run detail](#run-detail) | `/agents/runs/{id}` | One run's reasoning, tool calls and answer, live. |
| [Usage](#usage) | `/agents/usage` | AI spend. |
| [Observability](../agentic-ai/observability.md) | `/agents/observability` | The health of the platform or your vCluster. |

## AI Agents

Choose an agent and ask it to look into something. The screen refreshes every 30 seconds.

<Screenshot name="agents" alt="Choosing an agent" />

- **Counters:** runs in progress, changes waiting for approval, and recent automatic investigations.
- **Agents:** one card each, with its purpose and latest run. Agents that can propose changes are listed apart from those that only advise.
- **Services behind the agents** (staff only): whether Agent Core and the telemetry collector are running.

## Analysis

Automatic investigations: one row for each run agent-runtime started for a high or critical anomaly. Any change a run proposes waits in [Approvals](#approvals).

<Screenshot name="agent-analysis" alt="Automatic investigations and what triggered them" />

**Where the data comes from:** `GET /api/v1/runs?trigger=auto`, the newest 50 automatic runs. Tenant users choose a vCluster with the vCluster selector, and the list is filtered to it (`&cluster_id={vCluster namespace}`). Staff see every automatic run, platform and tenant.

**Refresh:** on load, every 30 seconds, and with **Refresh**.

**Counters:** running, completed, failed and pending, over the loaded runs.

**Each row:**

| Column | Content |
| --- | --- |
| Started | When the run started. |
| Anomaly | Read back from the run's prompt: a severity chip, then *metric* on *resource*, then the value, baseline and z-score. If the prompt doesn't follow the [automatic-run format](../agentic-ai/pipeline.mdx#starting-the-investigation), its first line is shown instead. |
| Status | Pending, running, completed or failed. |
| | **View run** opens the [run detail](#run-detail). |

With no runs you see *"No automatic investigations yet. One starts when a high or critical anomaly is detected in your workloads."*

## Recommendations

What automatic investigations concluded, and the changes they proposed that are waiting for a person.

<Screenshot name="agent-recommendations" alt="What the investigations found and recommend" />

**Where the data comes from:** two requests in parallel:

1. The same automatic runs as Analysis, keeping those that are **completed** and have a **summary** (the agent's final answer).
2. `GET /api/v1/approvals?status=pending`, keeping approvals from automatic runs that can still be decided (pending and not expired). For tenant users, only those from the listed runs.

**Banner:** when approvals are waiting, *"N proposed changes are waiting for approval. Nothing changes until someone approves it."* **Review** opens Approvals.

**Each card:**

- The anomaly headline, its severity and when the run finished.
- **View run**.
- The **recommendation**: the last 600 characters of the run's summary. The SRE agent ends its answer with root cause analysis, recommended actions and monitoring checkpoints, so this is where the cause and the actions are.

**Refresh:** on load and with **Refresh**. This page doesn't poll.

With no finished investigations you see *"No recommendations yet. They appear when an automatic investigation of an anomaly finishes."*

## Approvals

Every proposed change, from automatic and manual runs. Each approval shows:

- the tool, and the rule and reason that sent it here
- the **payload**: the exact arguments, as canonical JSON
- the **plan** from the tool's dry run, for example the pods a drain would evict
- when it expires

**Approve** sends back the hash of the payload you saw, so agent-runtime executes exactly that and nothing else. **Reject** takes an optional note. See [Policy and approvals](../agentic-ai/policy-and-approvals.md) for the checks behind each decision.

<Screenshot name="agent-approvals" alt="Proposed changes waiting for approval" />

## Runs

The list of runs, with agent type, scope, status, trigger (manual or automatic), duration and start time.

<Screenshot name="agent-runs" alt="Every run, manual and automatic" />

### Start a run

1. Select **New Run**.
2. Choose an **agent type**:

   | Agent | Use for |
   | --- | --- |
   | SRE Orchestrator | Open-ended investigation across all areas |
   | Incident Responder | Triage and resolution of an incident |
   | NodeOps | Node pools, capacity and consolidation |
   | Security Auditor | Security posture, findings and RBAC |
   | Cost Optimizer | Spend, waste and rightsizing |
   | App Advisor | One application against best practices |
   | Load Test Analyst | Performance and load-test results |

3. Staff choose a **cluster**; tenant users choose one of their **vClusters**.
4. Describe the task in the **prompt**: the symptom, where, and since when.
5. Select **Start Run**. The run's page opens.

The same request through the API:

```bash
POST /api/agents/runtime/api/v1/runs
Content-Type: application/json

{
  "agent_type": "sre-orchestrator",
  "cluster_id": "prod-us-east",
  "prompt": "Investigate why memory usage has been climbing for the last 2 hours"
}
```

Tenant users send `target_namespace` (their vCluster's namespace) instead of `cluster_id`.

## Run detail

The run view streams the agent's work as it happens:

- **Thinking**: the agent's reasoning between steps.
- **Tool calls**: each tool and its input.
- **Tool results**: the result and how long it took.
- **Tool errors**: failed calls, and how the agent carried on.
- **Retry**: the run is being retried after a temporary failure.
- **Output**: the agent's answer, written as it goes.

<Screenshot name="agent-run" alt="The request, the answer and each tool call" />

When the stream ends, the page reloads the run for its final status, tokens, cost and model. The run continues on the server if you close the page, and its full history is kept.

### How streaming works

```text
GET /api/agents/runtime/api/v1/runs/{id}/stream?token={jwt}
Content-Type: text/event-stream
```

```json
{ "type": "thinking", "run_id": "abc-123", "payload": "Let me start by checking..." }
{ "type": "tool_call", "run_id": "abc-123", "payload": { "tool": "get_cluster_health", "input": "{}" } }
{ "type": "tool_result", "run_id": "abc-123", "payload": { "tool": "get_cluster_health", "duration_ms": 143 } }
{ "type": "text", "run_id": "abc-123", "payload": "The cluster health score is 72/100..." }
{ "type": "done", "run_id": "abc-123", "payload": null }
```

The stream ends with `done` or `error`. The token is passed as a query parameter because browsers' EventSource can't set headers.

## Usage

Spend on AI by tenant, agent, model and day, from every model call agent-runtime metered. Staff also set monthly **spend caps** in the staff console's AI Spend page. See [Metering and spend caps](../agentic-ai/agent-runtime.md#metering-and-spend-caps).

<Screenshot name="agent-usage" alt="AI spend by tenant" />

## Chat sidebar

Ask questions about your clusters or apps from any page. Answers stream as they are written, with each tool the assistant uses shown inline. The chat never changes anything. Staff can use the read-only platform tools; tenant users can ask about their apps' profile, advice and live metrics.

<Screenshot name="ai-chat" alt="The chat sidebar opens on any page" />

## Next steps

- **[Your first AI investigation](../tutorials/ai-investigation.md)**: a step-by-step tutorial.
- **[From anomaly to approval](../agentic-ai/pipeline.mdx)**: what happens before a row appears on Analysis.
