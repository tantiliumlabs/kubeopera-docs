---
description: "How every TCR agent is defined once, gets its own identity and version, and is listed in the Agent Registry with its tools, models and A2A Agent Card."
---

import { AgentDefinitionTable } from '@site/src/components/AgentTable';

# Agent Registry

Every agent in Tantilium CloudRunner (TCR) is defined once, in its own folder, and listed in the **Agent Registry**. The dashboard's agent list and the tables in these docs come from the definitions, so they always agree with what runs.

## One definition per agent

Each agent has a folder in agent-runtime's source:

```
agents/<id>/
  agent.yaml   identity, purpose, model tier, tools, autonomy, scope, limits
  prompt.md    the agent's instructions
  evals/       test scenarios
```

| Field in `agent.yaml` | Example | Meaning |
| --- | --- | --- |
| `id`, `version` | `incident-responder`, `1.0.0` | The agent's identity. The version changes with any change to the folder. |
| `name`, `purpose`, `owner` | Incident Responder | What the dashboard shows. |
| `runtime`, `interface` | `agent-core`, `run` | What hosts it, and whether it takes runs or answers in a chat. |
| `scope` | `tenant`, `platform` | Who can use it. A platform-only agent can't be started by a tenant user. |
| `autonomy` | `propose` | Whether it can propose changes. The policy can override it; see [Policy and approvals](./policy-and-approvals.md). |
| `model` | tier `standard`, needs tool use | A capability, never a model name. The [LLM gateway](./llm-gateway.md) picks the model. |
| `tools` | `rollback_deployment`, access `change` | Every tool the agent may use. A tool that isn't listed is never offered. |
| `limits` | 15 iterations | How far one run can go. |
| `evals` | minimum score 0.8 | The release bar for its test scenarios. |

An agent is a **draft** until it has at least ten test scenarios and meets its minimum score.

## Its own identity

| | |
| --- | --- |
| ID | The `id`, recorded on every run, approval, model call and trace, so each action names the agent that took it. |
| Version | Recorded with the ID. A changed agent needs a new version. The registry refuses a different definition under a version it already holds. |
| Workload identity | `spiffe://tcr/agent/<id>`, for per-agent credentials. |

Earlier IDs such as `sre_orchestrator` still work in the API and in policy files.

## What the registry holds

| Entry | Holds |
| --- | --- |
| Agent | Every published version with its definition, its eval result, and its A2A Agent Card. One version is current. |
| MCP server | Its endpoint and its tools, each with its input schema and effect: read, change or side effect. |
| Model | Provider and model, the tiers that route to it, and its price per million tokens. |

When agent-runtime starts a release, it publishes its agents, its tool catalogue (the `platform-tools` MCP server) and its model tiers. It signs in with its own Kubernetes service account token. The registry holds no shared key.

Nobody edits the registry by hand. To change an agent, change its folder and bump its version.

## The agents

<Screenshot name="agents" alt="The AI Agents page lists every registered agent by what it can do" />

<AgentDefinitionTable />

## API

The registry runs as the `agent-registry` service (port 8118). The dashboard reaches it at `/api/agents/registry`.

| Endpoint | Who | Returns |
| --- | --- | --- |
| `GET /api/v1/agents` | Signed-in users | The agents at their current versions. Tenant users see only agents that work for tenants. |
| `GET /api/v1/agents/{id}` | Signed-in users | One agent, by ID or earlier ID, with its versions. |
| `GET /api/v1/agents/{id}/versions/{version}` | Signed-in users | One version. |
| `GET /api/v1/agents/{id}/.well-known/agent-card.json` | Signed-in users | The agent's [A2A](https://a2a-protocol.org) Agent Card. |
| `GET /api/v1/mcp-servers`, `GET /api/v1/models` | Platform staff | MCP servers with their tools, and models. |
