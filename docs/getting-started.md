---
sidebar_position: 1
slug: /
description: What Tantilium CloudRunner is, who it is for, and the fastest way to get it running.
---

# Introduction

Tantilium CloudRunner (TCR) is a platform for running applications on Kubernetes. It manages clusters, deploys applications, monitors them, controls cost and security, and uses AI agents to detect, diagnose and fix problems.

TCR runs on AWS, Azure, Google Cloud, Oracle Cloud and your own infrastructure. Each tenant gets an isolated environment with its own quotas, users and policies.

## Who it is for {#who-kubeopera-is-for}

| Role | Uses TCR to |
| --- | --- |
| Platform engineer | Create and operate clusters across clouds from one control plane, with tenancy, quotas and policy. |
| Application developer | Deploy an application from a Git repository or container image without writing Kubernetes manifests, and see its logs, metrics and traces in one place. |
| SRE or DevOps engineer | Detect anomalies, find root causes with AI investigation, approve fixes and manage incidents. |
| FinOps practitioner | See cost per namespace and workload, forecast spend, and apply rightsizing recommendations. |

## What it does

<Screenshot name="dashboard" alt="The administrator dashboard: cluster health, open issues and utilization" />

- **Cluster management.** Create, register and upgrade clusters on EKS, AKS, GKE, OKE or your own infrastructure. Give each team an isolated virtual cluster.
- **Application delivery.** Describe an application (image or repository, ports, resources, scaling). TCR generates the Kubernetes manifests and deploys them through GitOps.
- **Observability.** Health scores, metrics, logs, traces, SLOs and application performance, correlated per workload.
- **Anomaly detection.** Each cluster's metrics are compared with their recent baseline, and unusual changes are flagged.
- **AI investigation.** AI agents inspect your cluster with live tools and return the likely cause and a fix. They start on request or when a high or critical anomaly is detected, and any change they propose waits for your approval.
- **Cost and capacity.** Cost forecasting, rightsizing, predictive scaling and automatic node management.
- **Security.** Continuous scanning and compliance scoring.
- **Automation.** A REST API and webhooks for scripts and CI pipelines.

## Choose your path

TCR has two parts: a web dashboard (Next.js) and backend services (Go) that run in Kubernetes.

### Try the dashboard locally

Run the dashboard on your machine and point it at an existing TCR backend.

:::note
The dashboard's source isn't in the public repository yet. Until it is, the public release is the API, the controllers and the agents. Once it's published, run these commands from the dashboard's folder.
:::

```bash
git clone https://github.com/tantiliumlabs/cloudrunner
cd cloudrunner                # then change to the dashboard's folder
cp .env.example .env.local   # set the backend service URLs and credentials
npm install
npm run dev                   # opens the dashboard on http://localhost:3000
```

:::tip
Read `.env.example` in full; each variable is documented inline. In particular, keep `AUTH_APP_ID` (read on the server at request time) and `NEXT_PUBLIC_AUTH_APP_ID` (compiled into the browser bundle at build time) set to the same value, and rebuild after changing the public one.
:::

### Connect to a deployed environment

If TCR is already running in a cluster you can reach, forward the dashboard to your machine:

```bash
kubectl port-forward -n kubeopera-core svc/kubeopera-frontend 3000:80
# then open http://localhost:3000
```

Sign in with the platform administrator account created during installation (see [Installation](./tutorials/installation.md)).

### Install the full platform

To try TCR on your laptop with no cloud account, run the quickstart from the [cloudrunner repository](https://github.com/tantiliumlabs/cloudrunner):

```bash
git clone https://github.com/tantiliumlabs/cloudrunner
cd cloudrunner
hack/quickstart.sh
```

To stand up your own environment, follow the [Installation tutorial](./tutorials/installation.md). It covers the kind quickstart, the Helm chart and GitOps with Flux.

## How these docs are organized

| Section | Read it when you want to… |
| --- | --- |
| [Overview](./concepts/overview.mdx) | Understand the ideas and architecture behind TCR. |
| [Platform](./platform/overview.md) | Learn the dashboard, feature by feature. |
| [Core Services](./services/overview.md) | Understand, configure and operate each backend service. |
| [AI Agents](./agentic-ai/overview.mdx) | Learn how agents investigate, propose changes and wait for approval. |
| [Tutorials](./tutorials/installation.md) | Follow step-by-step lessons from installation to your first AI investigation. |
| [Guides](./guides/setup.md) | Complete a specific task: configure, secure, monitor or troubleshoot. |
| [API Reference](./api/overview.md) | Integrate with TCR programmatically. |

## Next steps

1. **[Core concepts](./concepts/overview.mdx)**: the principles and building blocks.
2. **[Installation](./tutorials/installation.md)**: get your own environment running.
3. **[Your Dashboard](./tutorials/first-dashboard.md)**: connect a cluster and read its health.
4. **[Your first AI investigation](./tutorials/ai-investigation.md)**: have an agent diagnose a problem.

## Get help

- **Questions and ideas:** [GitHub Discussions](https://github.com/tantiliumlabs/cloudrunner/discussions)
- **Bugs and feature requests:** [GitHub Issues](https://github.com/tantiliumlabs/cloudrunner/issues)
- **Improve these docs or the code:** see [Contributing](./contributing.md). Every page has an *Edit this page* link.
