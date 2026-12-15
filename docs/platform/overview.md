---
sidebar_position: 2
description: "A tour of the Tantilium CloudRunner dashboard: navigation for admins and tenants, the API layer, and the AI chat."
---

import { MenuMap } from "@site/src/components/diagrams/Pictorial";

# Platform UI

The Tantilium CloudRunner (TCR) dashboard is where you manage clusters, deploy applications, monitor health and cost, respond to incidents and work with AI agents. This page maps its menus. Each area has its own page in this section.

## Menus by role

The menu depends on your role:

- **Platform administrators** operate the infrastructure: clusters, node pools, tenants, users and platform settings.
- **Tenant users** work inside their own organization: their applications, CloudSpaces, pipelines, monitoring and AI operations.

Each menu contains only the areas that role works in.

### Platform administrator navigation

<Screenshot name="dashboard" alt="The administrator menu and dashboard" />

<MenuMap title="Platform administrator menu" subtitle="Top-level sections in menu order. Each card lists the pages inside it." source={`
Dashboards
├── Dashboard
├── Cost
├── Performance
├── Security
├── SLOs
├── APM
├── Traces
├── AI Optimizer
└── Actions
Resources
├── Workloads
├── Cloud Spaces
├── Environments
└── AI Agents
Clusters
├── All Clusters
└── Multi-Cluster
Pipelines
Build Configs
Workflows
├── Runs
├── Data Pipelines
├── ML Pipelines
├── Models
└── Clusters & Access
Analytics
Incidents
AI Agents
├── Overview
├── Agent Runs          ← watch agents reason live
├── Observability
├── Analysis
├── Actions
└── Recommendations
Nodes
├── Nodes
├── Node Groups
├── Node Pools
├── Autopilot
└── Savings
Settings
├── Users
├── Groups
├── Permissions
├── Tenants
└── AI Provider Key
Support
├── Pending Tickets
├── Create a Ticket
└── Live Chat
`} />

### Tenant navigation

Tenant users do not see shared infrastructure, so the tenant menu has no Clusters, Nodes or platform Settings section.

<Screenshot name="home" alt="The tenant menu and home page" />

<MenuMap title="Tenant menu" subtitle="Top-level sections in menu order. Each card lists the pages inside it." source={`
Dashboard
Resources
├── Workloads
├── Cloud Spaces
├── Environments
└── Pipelines
Workflows
├── Runs
├── Data Pipelines
├── ML Pipelines
└── Models
Monitoring
├── Cost
├── Performance
├── Security
├── Incidents
├── SLOs
├── APM
└── Traces
AI Operations
├── AI Agents
├── AI Runs
├── Observability
├── Analysis
└── Recommendations
Team Members
Support
├── Tickets
└── Live Chats
`} />

**Team Members** is at the tenant level, not inside a CloudSpace: a CloudSpace is an infrastructure boundary, and membership belongs to the whole organization.

## Pages in this section

| Page | Covers |
| --- | --- |
| [Dashboard](./dashboard.md) | Read your cluster's health, utilization and observability at a glance. |
| [Clusters](./clusters.md) | Register, connect or provision clusters and compare your fleet. |
| [Pipelines](./pipelines.md) | Follow CI/CD runs stage by stage. |
| [Workflows](./workflows.md) | Every Argo Workflow run across your clusters. |
| [Data Pipelines](./data-pipelines.md) | Build, schedule and trigger data-engineering pipelines. |
| [ML Pipelines](./ml-pipelines.md) | Train, evaluate, register and deploy models with gates and canaries. |
| [Analytics](./analytics.md) | Forecasts, anomalies and scaling approvals. |
| [Incidents](./incidents.md) | Triage and resolve incidents with runbooks and timelines. |
| [AI Agents](./ai-agents.md) | Launch and watch reasoning agents. |
| [App Creation Flow](./app-creation-flow.mdx) | Deploy an application from source or image. |
| [Multi-Tenancy](./multi-tenancy.md) | How tenants are isolated and managed. |
| [CloudSpaces](./cloudspaces.md) | Give a team its own virtual cluster. |

## How the dashboard talks to the backend

The browser never calls backend services directly. Every request goes to a Next.js API route under `/api/*`, which runs on the server and:

- authenticates the caller with their session token;
- only forwards to known service hostnames (an allowlist that blocks server-side request forgery);
- tries the configured service URL first, then the in-cluster service name;
- returns JSON with a consistent error shape;
- supports regular requests and Server-Sent Events for live streams.

| Dashboard route | Service |
| --- | --- |
| `/api/kubeopera/*` | kubeopera-api |
| `/api/k8s-monitor/*` | k8s-monitor |
| `/api/security/*` | security-api |
| `/api/cicd/*` | cicd-gateway |
| `/api/anomalies/*` | anomaly-detector |
| `/api/forecasts/*` | predictive-scaler |
| `/api/incidents/*` | incident-manager |
| `/api/agents/observability/*` | observability-agent-srv |
| `/api/agents/runtime/*` | agent-runtime |
| `/api/ai/chat` | agent-runtime chat (streaming) |

Each service's URL is set with an environment variable such as `KUBEOPERA_API_BASE_URL`. See [Configuration](../guides/configuration.md) for the full list and the [Service port reference](../services/overview.md#service-port-reference) for defaults.

## AI Chat

An AI assistant is available from every page. It answers questions in plain language from live data, calling TCR's tools as it works, and shows each tool call as it happens. It can:

- report cluster health, cost and security posture;
- find anomalies, forecasts and incidents;
- read the AI agents' investigations, recommendations and approvals;
- check the AI Optimizer's status and reports.

<Screenshot name="ai-chat" alt="AI Chat, open next to the dashboard" />

The chat is limited to your role. Tenant users get tools scoped to their own organization and applications, such as their apps' profiles and AI advice, and never see other tenants' data.

**Example questions:**

- *"Why did the health score of production drop in the last hour?"*
- *"Which namespaces cost the most this month, and what can I right-size?"*
- *"Summarize open incidents and what's been done about them."*
