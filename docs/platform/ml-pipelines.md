---
sidebar_position: 7
description: "Train, evaluate, register and deploy ML and LLM models on Argo Workflows: GPU training, a versioned model registry, promotion gates and canary releases on KServe with automatic rollback."
---

import MLPipelineDiagram from "@site/src/components/diagrams/MLPipelineDiagram";

# ML Pipelines

An ML pipeline trains, evaluates, registers and deploys a model. You define how the model is trained and evaluated and the quality it must reach. Tantilium CloudRunner (TCR) runs training on Argo Workflows, on GPUs when requested, records every model as an immutable version with its lineage, rejects versions that do not meet your thresholds, and releases the others through a canary that rolls back automatically if production metrics are worse than your limits.

ML pipelines are created with the same wizard as [data pipelines](./data-pipelines.md), and every run appears in [Workflows](./workflows.md).

## Pipeline structure

An ML pipeline has two kinds of stage:

| Stage type | Stages | Who defines them |
| --- | --- | --- |
| Compute | Prepare and validate data, train or fine-tune, evaluate | You. Ordinary pipeline steps running your images, connected by dependencies and passing artifacts, as in a data pipeline. |
| Control | Register the model, apply the promotion gate, deploy to staging, wait for approval, run the canary, analyse it, promote | TCR. You configure them; you do not write or run them. |

<Screenshot name="ml-pipelines" alt="The ML Pipelines page" />

<MLPipelineDiagram />

Control stages write to the model registry and change what production serves, so TCR runs them itself, as steps in the same workflow. Your training code never has permission to overwrite a registered model or change a serving endpoint, and a pipeline cannot bypass its own gate.

## Training

Each compute stage is a container step. The wizard's example runs on CPU: it prepares a dataset, validates it, trains a scikit-learn model, and evaluates it and writes a scorecard.

### GPUs

A step that requests GPUs is scheduled on the platform's GPU node pool:

- The pool uses spot capacity and scales from zero. A node is added when a GPU step is waiting and removed after a few idle minutes, so GPUs cost nothing when no training runs.
- The NVIDIA GPU Operator installs the driver and device plugin on each node as it joins.
- Each tenant has its own GPU quota.

### Checkpoints

Spot capacity can be reclaimed during a run, so GPU steps are retried once by default. Any step can be marked to **checkpoint**. A checkpointing step receives `KUBEOPERA_CHECKPOINT_URI`, a location in your tenant's storage that stays the same across the step's retries within a run, and credentials that can read and write only your tenant's training storage. A training loop that saves its state there and resumes from it loses minutes, not hours, when a node is reclaimed. Retries are limited so that a step that keeps failing stops instead of consuming GPU time.

### Distributed training

A step can run distributed training as a Kubeflow PyTorchJob: a master and any number of workers, each with its own GPUs, all running the same image so `torchrun` can coordinate them. The step waits for the job to finish. Replicas read data from and save the model to your tenant's training storage, `KUBEOPERA_ML_STORAGE_URI`, and a following container step exports the finished model.

### Hyperparameter search

A training step that fans out over a list of configurations runs one trial per configuration in parallel, each logging to the same experiment. An evaluation step then picks the best trial.

## Experiment tracking

Every ML pipeline can log to **MLflow**. TCR runs one MLflow server with authentication enabled:

- Each tenant has its own MLflow account.
- Each pipeline has its own experiment, named after the tenant and the pipeline, that only the tenant's account can read or change.
- Steps receive `MLFLOW_TRACKING_URI`, `MLFLOW_EXPERIMENT_NAME` and the tenant's login, so a training script only needs to call `mlflow.start_run()`.
- Artifacts logged to MLflow go through the tracking server, so steps never hold storage credentials for it.

The pipeline page lists the experiment's runs with the gated metrics as columns, their parameters, and a chart of any metric's history for the selected run.

## Model registry

When the compute stages finish, TCR registers the trained model, a file or directory you name as a step output, as the next version: `models/<tenant>/<model>/v<N>/model/`. Two files are stored with it:

| File | Contents |
| --- | --- |
| `eval_scorecard.json` | The evaluation scorecard. |
| `lineage.json` | The pipeline and pipeline version, the workflow run, the Git commit (for Git-defined pipelines), the run's parameters, the image each step ran, the artifacts produced and the MLflow experiment. |

Versions are immutable. Only TCR writes to the registry; tenant credentials can read models but not change them, so the files behind a version are the files it was evaluated on. Each run registers exactly one version. If the platform restarts during registration, it reuses the version it already created.

### Scorecard format

The scorecard is a JSON object of metric names and numbers, for example `{"accuracy": 0.91, "f1": 0.88, "p95_latency_ms": 42}`. Nested objects are flattened into dotted names: `{"slices": {"eu": 0.9}}` becomes `slices.eu`.

## Promotion gate

The gate decides whether a version may be deployed.

- **Thresholds.** Each threshold is "at least" or "at most" on a scorecard metric, so quality and latency can be gated together, for example `accuracy >= 0.85` and `p95_latency_ms <= 50`.
- **Champion and challenger.** When enabled, the new version must also be no worse than the production version on every gated metric, within a tolerance set as a percentage of the production value.

A version that fails the gate stays in the registry, marked **rejected**, with its scorecard and the result of each check. Deployment is skipped for that run. The gate's result appears in the run's graph and on the version's record on the Models page.

## Deployment

A version that passes the gate is deployed on **KServe**, running on Knative.

- Each tenant's models are served from their own namespace, `kubeopera-serve-<tenant>`, separate from the training namespace. Training workloads cannot reach production endpoints, and model servers cannot reach training data.
- TCR selects the serving runtime from the model's framework: scikit-learn, XGBoost, PyTorch, ONNX, NVIDIA Triton, or the Hugging Face runtime with its vLLM backend for large language models.

### Staging and approval

- **Staging.** The version is first deployed to its own staging endpoint. A **smoke test**, any container step you choose, runs against it with `KUBEOPERA_STAGING_URL` and `KUBEOPERA_STAGING_TOKEN` in its environment. The version continues only if the smoke test passes.
- **Approval.** The run waits until a user with permission to promote models approves it on the model's page. A rejection ends the run without changing production.

### Canary release

Production releases are canaries:

1. The new version is deployed next to the current one and receives the share of traffic you set (10% by default) for the analysis window.
2. When the window closes, TCR reads the canary's server error rate and 95th-percentile latency from Prometheus and compares them with your limits.
3. If the canary is within the limits, it receives all traffic, becomes the production version, and the previous version is retired.
4. If not, TCR rolls back: all traffic returns to the previous version, the new version is marked rolled back, and the run fails with the reason, which your notifications report.

A model's first deployment has no previous version and receives all traffic immediately. If a run is stopped or fails while its canary takes traffic, the run's exit handler returns traffic to the stable version.

### Endpoints

- Each model is served at `https://<model>.<tenant>.<models-domain>`, behind a bearer token that belongs to that deployment.
- The platform's ingress checks the token with TCR before a request reaches the model. Only a hash of the token is stored. Tenant administrators can reveal the token, with an example request, on the model's page.
- Models can scale to zero when idle and start on the first request.
- Replica counts, CPU and memory, server GPUs and the runtime version are deployment settings.

## Retraining on drift

A model's accuracy degrades when production inputs differ from its training data. An ML pipeline can be started by a **drift webhook**: point a drift detector (an Evidently report, an Alertmanager rule on prediction drift, or anything that can make an HTTPS request) at the pipeline's webhook. A retraining run starts when drift is detected, with the detector's reason and score as run parameters. With the champion and challenger comparison enabled, the retrained version reaches production only if it is better than the current one.

Schedules, S3 and SQS triggers, Kafka triggers, Slack and PagerDuty notifications and Git-defined pipelines work as they do for [data pipelines](./data-pipelines.md). A Git-defined ML pipeline is a `kubeopera.io/v1alpha1` `MLPipeline` document: the wizard's model with the ML settings under `spec.ml`.

## Models page

Every registered model has a page under **Workflows → Models**:

| Section | Shows |
| --- | --- |
| Deployments | Each environment's version and readiness, and any canary in progress with its share of traffic |
| Approvals | Runs waiting for approval, with **Approve** and **Reject** |
| Metrics | Each version's scorecard metrics over time |
| Versions | Each version's status: registered, candidate, rejected, staging, canary, production, rolled back, retired or archived |
| Version detail | The gate's result for each check, the production version it was compared with, the full scorecard and lineage, with links to the pipeline and run |

<Screenshot name="models" alt="Registered models and the version in production" />

Manual controls:

- **Deploy** puts any version into production immediately, to override a gate or restore an older version.
- **Roll back** returns production to the previous version.
- **Archive** retires a version so it can no longer be deployed.

The pipeline's page shows the model it trains, its gate and deployment settings, its experiment runs, and the CPU-hours and GPU-hours each run consumed. While the GPU pool is running, the Performance dashboard shows GPU utilisation, memory and power from the NVIDIA DCGM exporter.

## Permissions

Everyone in a tenant can view its ML pipelines, models and history. Changes require permissions that a platform administrator grants to roles in **Settings → Permissions**:

| Permission | Allows |
| --- | --- |
| `ml-pipelines:write` | Create and edit ML pipelines |
| `ml-pipelines:execute` | Run ML pipelines |
| `ml-pipelines:delete` | Delete ML pipelines |
| `models:promote` | Deploy, roll back and archive versions; approve releases; reveal endpoint tokens |

Tenant administrators hold all of them by default. Platform administrators see every tenant's pipelines and models and can act on any model. To create or change a tenant's ML pipeline, they select the tenant at the top of the page; the pipeline then runs in the tenant's namespaces and under its quotas.

## Next steps

- **[Data Pipelines](./data-pipelines.md)**: steps, artifacts, secrets, versions, schedules and triggers.
- **[Workflows](./workflows.md)**: follow training and release runs, read logs and act on runs.
- **[workflow-manager](../services/workflow-manager.md)**: the service that compiles pipelines and runs the control stages.
