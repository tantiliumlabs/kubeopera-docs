---
sidebar_position: 8
description: "workflow-manager tracks Argo Workflows runs across every cluster, and compiles, validates and runs tenants' data and ML pipelines, including the model registry and canary deployments."
---

# Workflow Manager

**Service:** `workflow-manager` · **Port:** 8120

workflow-manager has two roles:

| Role | Description |
| --- | --- |
| **Run tracking** | Keeps a live, cross-cluster record of every Argo Workflows run on every cluster Tantilium CloudRunner (TCR) manages. The [Workflows](../platform/workflows.md) area shows this record. |
| **Pipeline engine** | Compiles tenants' [data pipelines](../platform/data-pipelines.md) and [ML pipelines](../platform/ml-pipelines.md) into Argo workflow templates, provisions the namespaces they run in, starts runs, and performs the ML registration, gating and deployment stages that tenant code cannot perform. |

workflow-manager is reached only through [kubeopera-api](./kubeopera-api.md#workflows-data-and-ml-pipelines). kubeopera-api authenticates the caller and passes the tenant, the administrator flag and the caller's role permissions to workflow-manager with a shared key. A request without a tenant is refused unless it comes from a platform administrator.

## Run tracking

<Screenshot name="workflows" alt="Runs from every watched cluster" />

### Watching clusters

workflow-manager reads the cluster list from kubeopera-api and runs one informer per cluster over Argo `Workflow` resources in every namespace. It uses its in-cluster identity on the host cluster and each registered cluster's kubeconfig elsewhere.

It identifies the host cluster from the UID of its `kube-system` namespace, the same way **Register this cluster** does, so it needs no configuration. When clusters are registered, connected or removed, kubeopera-api notifies it immediately.

### Run records

Each run is normalised into one record:

- cluster, region and provider;
- namespace, run identity and owning tenant;
- source, phase, progress and timings;
- parameters and resources consumed;
- a snapshot of the execution graph, with every node's inputs, outputs and artifact locations.

Records are stored in PostgreSQL, so a run's history remains after Argo removes the run from its cluster. Every change is published through PostgreSQL notifications to a live stream served by every replica, so all browsers see updates at once. One replica, elected through a Kubernetes lease, watches the clusters; all replicas serve the API and the stream. Finished runs are kept for 90 days by default.

### Actions

Actions go to the cluster that owns the run, and each is recorded with its actor and outcome.

| Action | Implementation |
| --- | --- |
| **Stop**, **Terminate** | Sets Argo's shutdown field on the workflow. |
| **Retry** | Calls that cluster's Argo server through the Kubernetes API service proxy, so no Argo server is exposed. If a run cannot be retried in place, it is resubmitted from its template with the same parameters. |
| **Logs** | From the step's pod while it exists, then from Argo's archived log. |
| **Artifacts** | Streamed from object storage through workflow-manager after an access check. |

## Pipeline engine

<Screenshot name="workflow-run" alt="A pipeline run's graph" />

### Tenant namespaces

Tenant pipelines run on a dedicated Argo Workflows controller on the host cluster, separate from the CI/CD build controller. It runs only workflows that reference a template TCR has applied.

Each tenant has a namespace, `kubeopera-data-<tenant>`, provisioned on first use and reconciled when its specification changes. The namespace has:

- the baseline Pod Security standard;
- a resource quota, including GPUs, and default limits;
- an executor identity for Argo, never given to user containers;
- Spark and training identities for Spark and PyTorch jobs;
- a network policy that allows only DNS, the namespace itself, the API server, the shared tracking server and the allowed external ports;
- a default artifact repository.

### Storage

Object storage is one bucket with a prefix per tenant. Each tenant has its own storage identity: workload identity where the cluster supports it, otherwise a scoped IAM user created under a fixed path with a permissions boundary limited to that bucket. workflow-manager can create users only on that path and with that boundary, so it cannot issue broader credentials. A tenant's identity can read and write its pipeline artifacts and ML training storage, and only read its registered models.

### Templates and versions

Every save of a pipeline renders a `WorkflowTemplate`. Wizard pipelines are compiled from their specification; YAML pipelines are the tenant's own template. In both cases workflow-manager:

1. sets the template's name, namespace, labels and service account;
2. checks the document against an allowlist that rejects anything able to leave the namespace;
3. runs Argo's linter;
4. applies the template, then records the version.

Recent templates are kept so that runs of recent versions can be retried.

### Triggers and notifications

| Trigger | Implementation |
| --- | --- |
| **Schedule** | A `CronWorkflow` pointing at the current version. |
| **Events** | Argo Events sources and sensors in a dedicated namespace. A sensor can only create a workflow from an applied template. |
| **Git** | Git-defined pipelines are checked for new commits every two minutes. |

When a run finishes, workflow-manager sends its Slack and PagerDuty notifications, once per run and channel.

## ML control stages

An ML pipeline's template ends with platform stages: register, gate, deploy to staging, approval, canary, canary analysis, promotion, and an exit handler that cleans up. They compile to Argo suspend nodes.

While a run waits on one of these nodes, workflow-manager's stage controller performs the stage with its own permissions, then completes the node through the Argo server. It sets the node's outputs, such as the registered version or the gate verdict, and marks it succeeded or failed. Deployment stages run only when the gate passed.

The controller acts only on stages that the stored pipeline version contains, so a template that imitates a control stage has no effect. It records each stage's outcome before completing the node, so stages resume safely after a restart or leader change, and a run registers exactly one model version.

| Stage | What workflow-manager does |
| --- | --- |
| **Register** | Copies the model artifact and scorecard into the registry under a new immutable version, and writes the version's lineage. |
| **Gate** | Evaluates the scorecard against the thresholds and, if configured, against the production version's scorecard. |
| **Deploy** | Manages the tenant's serving namespace, `kubeopera-serve-<tenant>`, its quota and KServe's storage credentials. Applies the `InferenceService` and publishes it behind an ingress that checks each request's bearer token with workflow-manager. |
| **Canary analysis** | Reads the canary revision's request metrics from Prometheus, then promotes it or returns all traffic to the stable version. |

workflow-manager also administers the shared MLflow server. It creates each tenant's MLflow account and each pipeline's experiment, and reads runs and metric histories for the interface.

## REST API

All routes below are served under `/api/v1` and called by kubeopera-api, which forwards the caller's identity. A platform administrator acting for one tenant does so through kubeopera-api's `acting_tenant` parameter.

### Workflow runs

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/workflows` | Runs across clusters, filtered by cluster, region, provider, phase, source, template, pipeline, text and time. |
| `GET` | `/workflows/summary` | Counts by phase and failures in the last 24 hours. |
| `GET` | `/workflows/stream` | Live run changes (Server-Sent Events). |
| `GET` | `/workflows/{cluster}/{ns}/{name}` | A run with its graph and action history. |
| `GET` | `/workflows/{cluster}/{ns}/{name}/logs/{node}` | A step's log; `follow=true` streams it. |
| `GET` | `/workflows/{cluster}/{ns}/{name}/artifacts/{node}/{artifact}` | Download a step's output artifact. |
| `POST` | `/workflows/{cluster}/{ns}/{name}/retry` · `/stop` · `/terminate` | Act on a run. |
| `POST` | `/workflow-templates/{cluster}/{ns}/{template}/submit` | Start a run from a template. |
| `GET` | `/workflow-clusters` | Watched clusters and their Argo status. |
| `GET` · `POST` · `DELETE` | `/access-grants` | Grant tenants access to namespaces on other clusters (administrators). |

### Data and ML pipelines

Data pipelines live under `/data-pipelines` and ML pipelines under `/ml-pipelines`; both offer the same routes.

| Method | Path | Description |
| --- | --- | --- |
| `GET` · `POST` | `/data-pipelines` | List or create pipelines. |
| `POST` | `/data-pipelines/validate` | Render, check and lint a pipeline without saving it. |
| `GET` · `PUT` · `DELETE` | `/data-pipelines/{id}` | Read, update (a new version) or delete a pipeline. |
| `GET` | `/data-pipelines/{id}/versions` | Version history. |
| `POST` | `/data-pipelines/{id}/rollback` | Make an earlier version current again. |
| `POST` | `/data-pipelines/{id}/run` | Run now, with parameter overrides. |
| `POST` | `/data-pipelines/{id}/sync` | Pull the latest commit of a Git-defined pipeline. |
| `GET` | `/data-pipelines/{id}/triggers/{trigger}/webhook` | A webhook trigger's URL and token. |
| `POST` | `/data-pipelines/{id}/schedule/pause` · `/resume` | Pause or resume the schedule. |
| `GET` · `PUT` · `DELETE` | `/data-secrets[/{name}]` | The tenant's write-only secrets. |

### Models and tracking

<Screenshot name="models" alt="The model registry" />

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/models` | Registered models. |
| `GET` | `/models/{id}` | A model with its versions, deployments and pending approvals. |
| `GET` | `/models/{id}/versions/{v}/files/{file}` | A version's `eval_scorecard.json` or `lineage.json`. |
| `POST` | `/models/{id}/versions/{v}/promote` · `/archive` | Deploy a version to production at once, or archive it. |
| `POST` | `/models/{id}/rollback` | Return production to the previous (or a given) version. |
| `GET` | `/models/{id}/deployments/{env}/endpoint` | A deployment's URL, token and example request. |
| `POST` | `/models/{id}/approvals/{run}/approve` · `/reject` | Decide a release waiting for approval. |
| `GET` | `/ml-tracking/{pipeline}/runs` | The pipeline's MLflow runs. |
| `GET` | `/ml-tracking/{pipeline}/runs/{run}/metrics/{key}` | A metric's history for one run. |

Two routes are served outside `/api/v1`: `POST /internal/v1/clusters/refresh`, which kubeopera-api calls when clusters change, and `GET /internal/v1/inference-auth`, which the ingress in front of model endpoints calls to check a request's bearer token.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection (schema `workflow_manager`). |
| `API_KEY` | — | Shared key kubeopera-api presents. Without it every request is refused. |
| `KUBEOPERA_API_BASE_URL` · `KUBEOPERA_API_INTERNAL_KEY` | — | Where the cluster registry is read from. |
| `ARGO_DATA_SERVER_URL` | in-cluster data controller | The pipeline controller's Argo server. |
| `ARTIFACT_BUCKET` · `AWS_REGION` | — | Object storage for artifacts, logs and models. |
| `ARTIFACT_IAM_USER_PATH` · `ARTIFACT_IAM_USER_PREFIX` · `ARTIFACT_IAM_BOUNDARY_ARN` | — | Conventions for per-tenant storage users. |
| `DATA_NS_QUOTA_CPU` · `DATA_NS_QUOTA_MEMORY` · `DATA_NS_QUOTA_PODS` | `8` · `16Gi` · `50` | Quota of each tenant's pipeline namespace. |
| `DATA_MAX_CPU` · `DATA_MAX_MEMORY` | `4` · `8Gi` | Largest single step. |
| `DATA_EGRESS_PORTS` · `DATA_EGRESS_EXCEPT_CIDRS` | `443` · private ranges | Where pipeline steps may connect. |
| `EVENTS_NAMESPACE` · `EVENTS_PUBLIC_HOST` | `kubeopera-pipeline-events` | Event triggers and their public webhook host. |
| `GIT_SYNC_INTERVAL` | `2m` | How often Git-defined pipelines are checked. |
| `PUBLIC_UI_URL` | — | Links in notifications. |
| `ML_MAX_GPU` · `ML_NS_QUOTA_GPU` | `0` · `0` | GPUs per step and per tenant. |
| `MLFLOW_URL` · `MLFLOW_ADMIN_USERNAME` · `MLFLOW_ADMIN_PASSWORD` | — | The shared experiment-tracking server. |
| `ML_SERVING_DOMAIN` | — | Domain model endpoints are published under. |
| `KNATIVE_GATEWAY` | Kourier's internal gateway | Where model endpoints forward to. |
| `INFERENCE_AUTH_URL` | in-cluster | The token-check URL given to the ingress. |
| `ML_SERVE_QUOTA_CPU` · `ML_SERVE_QUOTA_MEMORY` · `ML_SERVE_QUOTA_GPU` | `8` · `16Gi` · `0` | Quota of each tenant's serving namespace. |
| `PROMETHEUS_URL` | — | Source of canary request metrics. |
| `RUN_RETENTION_DAYS` | `90` | How long finished runs are kept. |
| `HTTP_PORT` | `8120` | HTTP port. |
