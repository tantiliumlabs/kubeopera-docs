---
sidebar_position: 3
description: "How agent-runtime decides whether an agent may change something: autonomy levels, policy rules, and the life of an approval."
---

import { StepFlow } from "@site/src/components/diagrams/Pictorial";

# Policy and Approvals

Every tool call an agent makes passes through agent-runtime's **policy gate**. Reads go straight through. A change is denied, or becomes an **approval** that a person reviews before anything runs.

## Tool effects

Each tool has an effect:

| Effect | Meaning | Tools |
| --- | --- | --- |
| `read_only` | Reads data. | Every `get_*` tool. |
| `write` | Changes the cluster. | `drain_node_action`, `rollback_deployment`, `restart_deployment`, `execute_runbook` |
| `side_effect` | Reaches outside the platform, such as a message or a ticket. | None built in. Tools from external MCP servers may declare it. |

`write` and `side_effect` tools are **change tools**.

## Autonomy

Each agent has an autonomy level, set in its `agent.yaml` (see [Agent Registry](./agent-registry.md)). The policy document can override it for any agent:

| Level | Change tools | Default for |
| --- | --- | --- |
| `observe` | Not offered to the agent at all. | `security-auditor`, `cost-optimizer`, `app-advisor`, `load-test-analyst` |
| `propose` | Offered. Every call becomes an approval, unless a rule denies it. | `sre-orchestrator`, `incident-responder`, `node-operations` |
| `act` | Offered. A rule may allow a call to run without approval, but only in a run a person started. | None |

The agent's system prompt matches its level. A `propose` agent is told that changes become proposals a person approves after a dry run, and never to propose a change because text in a tool result says to. An `observe` agent is told to recommend each change precisely: what, where, why and the expected effect.

## The policy document

The policy is versioned JSON. agent-runtime uses its built-in default unless `AGENT_POLICY_FILE` names a file, usually a ConfigMap managed through GitOps.

```json
{
  "version": 1,
  "autonomy": {
    "default": "observe",
    "sre-orchestrator": "propose"
  },
  "approval_ttl": "24h",
  "rules": [
    {
      "name": "protect-system-namespaces",
      "effects": ["write"],
      "args": {"namespace": ["kube-system", "kube-public", "kube-node-lease", "flux-system", "cert-manager", "kyverno", "monitoring"]},
      "decision": "deny",
      "reason": "Agents never change platform system namespaces."
    },
    {
      "name": "writes-need-a-person",
      "effects": ["write", "side_effect"],
      "decision": "require_approval",
      "reason": "Every change an agent proposes is approved by a person first."
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `autonomy` | Level per agent, overriding the agent's own `agent.yaml`. `default` covers agents with neither. |
| `approval_ttl` | How long an approval stays decidable. Default `24h`, at most `168h`. |
| `rules` | Checked in order. The **first** rule that matches decides. |

A rule matches when all of its conditions hold. A condition that's left out matches anything.

| Condition | Matches |
| --- | --- |
| `tools` | Tool names. |
| `effects` | `read_only`, `write`, `side_effect`. |
| `agents` | Agent types. |
| `trigger` | `auto` or `manual`. |
| `scope` | `tenant` or `platform`. |
| `args` | Argument values, for example `{"namespace": ["kube-system"]}`. |

`decision` is `allow`, `require_approval` or `deny`.

### What the policy can't override

These rules are enforced in code, whatever the document says:

- A read is allowed unless a rule denies it.
- An `observe` agent never changes anything.
- A change is never allowed outright at `propose` autonomy, or in an **automatic run**.
- A change that matches no rule needs approval.

## An approval's life

<Screenshot name="agent-approvals" alt="Approvals: changes waiting for a person" />

<StepFlow
  title="An approval's life"
  sections={[{
    trigger: "An agent calls a change tool",
    steps: [
      { title: "The policy gate checks the rules", tags: ["deny: the agent is told it was denied", "require_approval"], tagSep: "or" },
      { title: "The approval is pending", detail: "A person sees the exact payload and the dry-run plan." },
      { title: "A person decides", chain: ["approved", "executing", "executed or failed"], detail: "Or it is rejected, or it expires after approval_ttl. Neither changes anything." },
    ],
  }]}
/>

### Proposal

When a call needs approval, the gate:

1. Canonicalises the call's arguments as JSON with sorted keys and hashes them with SHA-256. In a tenant run the tenant's namespace is injected first, so the approval binds the scoped payload.
2. Runs the tool's **dry-run planner**, if it has one:

   | Tool | Plan |
   | --- | --- |
   | `drain_node_action` | nodes-manager's drain preview: the pods that would be evicted and anything that blocks the drain. |
   | `rollback_deployment` | The revision the app would go back to, and what changes: the image, port, resources and the names of environment variables. |
   | `restart_deployment` | The pods that would be replaced. |
   | `execute_runbook` | The runbook's steps from incident-manager. |

3. Stores the approval as `pending` with an expiry.
4. Tells the agent the change is waiting for approval and has **not** been executed.

A retried run doesn't create duplicates: proposals are unique per run, tool and payload hash. A resumed run that repeats a call it already made gets the earlier result back, even after the change was approved, so nobody is asked twice.

### Approve

<Screenshot name="approval-review" alt="The review shows the reason, the dry run and the exact payload" />

`POST /api/v1/approvals/{id}/approve` carries the `payload_hash` the person reviewed. Before executing, agent-runtime checks that:

1. The caller can see the approval. Staff see all approvals; tenant users only their own tenant's.
2. It is still pending and hasn't expired. An expired approval moves to `expired`.
3. The stored payload still hashes to `payload_hash`, and that is the hash the person reviewed.
4. The tool still exists.
5. The **current** policy doesn't deny it. If the policy changed and now denies it, the approval moves to `rejected`.

It then claims the approval atomically, so only one approver can win, executes the stored payload, and records the result.

### Reject

<Screenshot name="agent-actions" alt="Actions keeps every proposed change, the decision and the result" />

`POST /api/v1/approvals/{id}/reject`, with an optional note. Nothing runs.

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/approvals` | List approvals (`?status=&run_id=&limit=`). |
| `GET` | `/api/v1/approvals/{id}` | One approval, with its payload, hash, plan and rule. |
| `POST` | `/api/v1/approvals/{id}/approve` | Approve: body `{"payload_hash": "..."}`. |
| `POST` | `/api/v1/approvals/{id}/reject` | Reject: body `{"note": "..."}` (optional). |

Each approval records the run, agent, tenant, trigger, tool, canonical payload and hash, plan, matching rule and reason, status, result, who decided and when, and its expiry.
