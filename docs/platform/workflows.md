---
sidebar_position: 5
description: "One live view of every Argo Workflow run on every cluster Tantilium CloudRunner manages: DAGs, logs, artifacts and actions, with tenant-aware access."
---

# Workflows

Tantilium CloudRunner (TCR) runs CI/CD builds and every data and ML pipeline on Argo Workflows. Teams can also run their own Argo on the clusters they connect.

The Workflows area (`/workflows`) shows every Argo Workflow run on every cluster TCR manages, in any region or cloud, whatever started it. From here you can follow a run as it executes and act on it without a terminal or the cluster's own Argo UI.

## The run list

The run list is one table covering all clusters. Each row is one workflow run and shows:

- the cluster it ran on, with that cluster's region and provider
- the namespace and the template it was started from
- its phase, progress, and duration

<Screenshot name="workflows" alt="The run list, with its filters" />

You can filter by phase, by origin (a data or ML pipeline, a TCR CI build, or a workflow someone else submitted), by template, by pipeline, by free text, and by time window. Platform administrators, and tenants granted access to other clusters, can also filter by cluster, region, and provider.

Every filter is part of the page address, so a link such as `/workflows?phase=Failed&since=24h` always opens the same view. The dashboards use this link when they report failed runs.

**Live updates.** TCR watches the Argo Workflow resources on every cluster it manages, keeps a copy of each run in its own database, and pushes every change to the browser. A new run appears at the top within seconds, and its phase and progress update as it executes.

**History.** Because TCR keeps its own copy, a run stays in the list after Argo deletes it from the cluster. It is marked as no longer on the cluster, and its graph, timings and archived logs remain available.

## Inside a run

Opening a run shows its execution graph. Each step is a node colored by phase, running steps pulse, and edges show dependencies. Retries and steps that fanned out over a list are grouped under their step, with a badge counting attempts. The graph updates during execution.

<Screenshot name="workflow-run" alt="A run's steps as a graph" />

Selecting a node opens its details beside the graph:

- start and finish times, exit code, and the message Argo recorded
- the parameters it received and the outputs it produced
- its logs

**Logs.** While the step's pod exists, the log is streamed as it is written. After the pod is deleted, TCR reads the log Argo archived to object storage.

**Artifacts.** Output artifacts can be downloaded from the panel. They are streamed through TCR after it checks that you may see the run, so the storage is never exposed to the browser.

**AI Analysis.** The AI Analysis button sends the step's context to the AI assistant for a diagnosis.

## Acting on runs

From the run page you can:

- **Retry** a failed run. Only the failed steps run again; completed steps are kept.
- **Stop** a run. It finishes the steps in progress and then exits.
- **Terminate** a run immediately.
- **Submit** a template as a new run.

Actions go through the Argo server on the run's cluster, reached through that cluster's Kubernetes API, so no Argo endpoint is published. If Argo cannot retry a run in place, TCR resubmits it from the same template with the same parameters. Every action is recorded on the run with who made it, when, and the result.

TCR's CI/CD builds are listed here but managed from [Pipelines](./pipelines.md). Workflows links to them and does not act on them.

## Who sees what

Every tenant sees its own runs: its data and ML pipelines and its CI builds. Platform administrators see every run on every cluster.

A platform administrator can also grant a tenant access to a specific namespace on a specific cluster from **Workflows → Clusters & Access**. A team running its own Argo on a connected cluster then sees those workflows next to the ones TCR runs for it. The same page lists every cluster TCR watches, whether Argo was found there, the location of its Argo server, and when the cluster last synced.

Viewing and acting are separate rights:

- **Viewing** runs, graphs, logs, and artifacts requires nothing beyond tenant membership.
- **Retrying, stopping, terminating, and submitting** require the `workflows:execute` permission. A platform administrator grants it to roles in **Settings → Permissions**, and tenant administrators hold it by default.

The dashboard hides controls you cannot use, and the backend enforces the same rule on every request.

## On the dashboards

Failed runs appear in the platform's health indicators:

- The main dashboard shows runs that failed in the last 24 hours alongside the other cluster health cards.
- The tenant home page shows the same count for your own runs.
- The Workflows entry in the sidebar carries a red dot whenever that count is above zero.

Each opens the run list filtered to those failures.

## Next steps

- **[Data Pipelines](./data-pipelines.md)**: define your own extract, validate, transform and load pipelines on Argo Workflows.
- **[ML Pipelines](./ml-pipelines.md)**: train, evaluate, register and deploy models on Argo Workflows.
- **[workflow-manager](../services/workflow-manager.md)**: the service behind this area.
