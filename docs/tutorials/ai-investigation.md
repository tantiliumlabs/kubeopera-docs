---
sidebar_position: 4
description: Launch an SRE agent, watch it reason through a real problem, and act on its findings.
---

# Your First AI Investigation

This tutorial runs Tantilium CloudRunner's SRE Orchestrator agent on a performance problem, shows how to read its reasoning, and acts on its findings.

**Time:** about 10 minutes · **You'll need:** a Tantilium CloudRunner (TCR) account with a registered cluster and at least one running app. (Tenant users can follow along with the App Advisor agent.)

## The scenario

`payments-api` has had high CPU for 30 minutes and users report slow checkout. You need the cause and the fix.

## Step 1: Open Agent Runs

In the sidebar, open **AI Agents → Agent Runs**. Each run in the list shows a status:

| Icon | Status |
| --- | --- |
| Gray clock | Pending |
| Blue spinner | Running |
| Green check | Completed |
| Red cross | Failed |

<Screenshot name="agent-runs" alt="The Agent Runs page" />

## Step 2: Start a run

Select **New Run** and fill in:

- **Agent type:** `SRE Orchestrator`, the generalist, with access to every tool and extended thinking.
- **Cluster:** the cluster your app runs in, for example `prod-us-east`.
- **Prompt:** be specific about the symptom and the time frame:

  ```text
  The payments-api deployment has had elevated CPU for the last 30 minutes
  and checkout is slow. Find the root cause, check anomalies and incidents,
  and recommend immediate action.
  ```

Select **Start Run**. The run opens immediately.

:::tip Writing good prompts
Say **what** you're seeing, **where** (namespace, app), and **since when**. "Checkout slow since 14:00 in `production`" beats "something is wrong".
:::

## Step 3: Watch the agent think

The run view has two panels.

<Screenshot name="agent-run" alt="A finished run: the answer, and each tool the agent called" />

**Left, the reasoning trace:**

- **Purple: thinking.** The agent planning its next step.
- **Blue: tool calls.** What it's asking for, and with which parameters.
- **Green: tool results.** What came back, and how long it took.
- **Red: tool errors.** A failed call, and how the agent continues.

**Right, the output.** The agent's findings, written as it goes.

A typical investigation has four parts:

**1. Plan.**

```text
I need to investigate elevated CPU on payments-api. I'll check overall cluster
health, then pod-level metrics, recent anomalies and open incidents, then look
at forecasts before recommending anything.
```

**2. Gather evidence.** Each result shapes the next call:

```text
get_cluster_health
  → health_score 72, 4 pods failed, API latency 340ms
get_pod_metrics (namespace: production)
  → payments-api pods at 92%, 96%, 88% CPU — all three saturated
get_anomaly_events (cluster_id: prod-us-east, severity: high)
  → cpu_usage_pct z-score 3.8 (critical); crash_loop_count z-score 2.6
get_incidents (status: open)
  → INC-4421 "High CPU on payments-api", opened 28 minutes ago
get_scaling_forecasts
  → 97% CPU forecast in 15 minutes; scaling decision to 5 replicas pending
get_pipeline_status (cluster_id: prod-us-east)
  → payments-api v2.14 deployed at 14:01: "retry fraud-check calls on timeout"
```

**3. Synthesize.**

```text
All three replicas are saturated, and the CPU climb began right after v2.14,
which retries fraud-check calls on timeout: a retry storm. Scaling will relieve pressure
now; the retry storm is the underlying cause. The HPA's maxReplicas of 4 is
too low for the forecast.
```

**4. Report.**

```markdown
## payments-api investigation — prod-us-east

### Root cause
v2.14 (deployed 14:01) retries fraud-check calls on timeout; the resulting
retry storm is multiplying request volume, and
all three payments-api replicas are CPU-saturated (88–96%).

### Immediate actions
1. Approve the pending scaling decision: payments-api 3 → 5 replicas.
2. Raise the HPA's maxReplicas from 4 to 8.
3. Add backoff to payments-api's fraud-check client; check fraud-check health.

### Watch
CPU is forecast to reach 97% within 15 minutes without action.
```

## Step 4: Act on the findings

The agent recommends; you decide. There are two ways a change happens:

- **You make it.** Approve the pending scaling decision under **Analytics → Scaling Decisions**, and raise the HPA limit in your GitOps repository.
- **The agent proposes it.** When an agent with `propose` autonomy calls a change tool, such as `rollback_deployment` (back to an earlier version) or `drain_node_action`, nothing runs yet. The call becomes an approval on **AI Agents → Approvals**, with the exact payload and a dry-run plan. Select **Approve** to execute exactly what you reviewed, or **Reject**.

<Screenshot name="approval-review" alt="Reviewing the change the agent proposed" />

Either way the decision is recorded. Then watch the Dashboard: CPU drops, and no new anomaly is raised on the next samples.

## Step 5: Link it to the incident

Open **Incidents → INC-4421**. The agent run is linked on the incident's timeline, and once you resolve it you can **Generate review** to draft a post-incident review that draws on the investigation.

<Screenshot name="incidents" alt="The incident and its timeline" />

## Automatic investigations

When k8s-monitor detects a high or critical anomaly, TCR starts an SRE Orchestrator run on its own. Open **AI Agents → Analysis** to see these investigations, and **Recommendations** for what they concluded and any changes waiting for approval. An automatic run can only propose changes; it never makes them itself. See [From anomaly to approval](../agentic-ai/pipeline.mdx).

## Stream a run from the API

Every run is a standard Server-Sent Events stream you can consume from your own tools:

```bash
curl -N -H "Authorization: Bearer $KUBEOPERA_TOKEN" \
  https://kubeopera.example.com/api/agents/runtime/api/v1/runs/{run_id}/stream
```

```text
data: {"type":"thinking","run_id":"run-abc","payload":"I need to check cluster health first..."}
data: {"type":"tool_call","run_id":"run-abc","payload":{"tool":"get_cluster_health","input":{}}}
data: {"type":"tool_result","run_id":"run-abc","payload":{"tool":"get_cluster_health","duration_ms":42}}
data: {"type":"text","run_id":"run-abc","payload":"## payments-api investigation\n\n"}
data: {"type":"done","run_id":"run-abc","payload":null}
```

| Event | Meaning |
| --- | --- |
| `thinking` | The agent's reasoning between steps. |
| `tool_call` | A tool call, with its input. |
| `tool_result` | A tool's result, with its duration. |
| `tool_error` | A failed tool call. |
| `retry` | The run is being retried after a temporary failure. |
| `text` | Part of the agent's written output. |
| `done` / `error` | The run finished or failed. |

## What you learned

- How to launch an agent with a focused prompt.
- How to read the reasoning trace: plan → evidence → synthesis → report.
- How to act on findings: yourself, or by approving a change the agent proposed.
- That high and critical anomalies start investigations automatically.

## Next steps

- **[Agent runtime](../agentic-ai/agent-runtime.md)**: every agent type and tool.
- **[From anomaly to approval](../agentic-ai/pipeline.mdx)**: what happens before an automatic investigation starts.
- **[Policy and approvals](../agentic-ai/policy-and-approvals.md)**: how proposed changes are gated.
- **[Incidents](../platform/incidents.md)**: manage the incident end to end.
