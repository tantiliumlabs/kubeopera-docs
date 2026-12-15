---
sidebar_position: 6
description: "Build, schedule and trigger data-engineering pipelines: DAGs of containers and Spark jobs that Tantilium CloudRunner runs on Argo Workflows in an isolated namespace per tenant."
---
# Data Pipelines

A data pipeline extracts data from a source, validates it, transforms it and loads it into a destination. In Tantilium CloudRunner (TCR), a pipeline is a graph of steps that TCR runs on Argo Workflows. You define what each step runs and what it depends on; no Argo installation, Kubernetes manifests or cluster credentials are needed. TCR compiles the pipeline into a workflow, runs it in a namespace that belongs only to your tenant, stores each step's output, and shows every run under [Workflows](./workflows.md).

## Describing a pipeline

A pipeline is a set of steps. Each step runs a container image of your choice, with its own command, arguments, and environment, and can depend on other steps. Steps with no dependency between them run in parallel, and each step starts as soon as everything it waits on has finished.

<Screenshot name="data-pipelines" alt="The Data Pipelines page" />

For example, the wizard's starter pipeline has four steps: `extract` pulls orders from a source system, `validate-schema` checks them, `transform` aggregates them, and `load-warehouse` writes the result.

**Passing data between steps.** Steps exchange data through artifacts. A step declares the files or directories it produces as named outputs, and a downstream step requests one and sets where to mount it. TCR stores every artifact in your tenant's area of object storage and delivers it to the next container, so steps do not share a disk or need storage locations.

**Parameters.** Declare parameters with default values and reference them in arguments or environment variables as `{{workflow.parameters.<name>}}`. Parameters can be overridden for a single run, whether it is started manually, by a schedule or by an event.

**Step settings.** Each step can have:

- a retry policy (how many attempts, on which failures, with what backoff)
- a timeout
- CPU and memory requests and limits
- fan-out, running once per item in a fixed list or in a list printed by an earlier step, with the current item available as `{{item}}`

At the pipeline level, you set whether one failure stops new steps from starting, how many steps can run at once, and how long a run may take.

**Credentials.** Credentials never appear in a pipeline definition. Store them as secrets on the Data Pipelines page, and each key becomes an environment variable in the steps you attach the secret to. Secret values are write-only: they can be replaced, but no page or API displays them.

## Three ways to define a pipeline

**1. The wizard.** The wizard covers basics and parameters, steps and connections, triggers and alerts, and a final review. The graph updates as you add steps and dependencies.

**2. YAML.** For Argo features the wizard does not offer, switch to YAML and edit the Argo WorkflowTemplate directly. The switch is one-way, because YAML can express things the form cannot. TCR still controls the template's name, namespace, labels, and service account, and validates it against an allowlist. Container, script, DAG, steps, and suspend templates, along with artifacts, retries, and exit handlers, are all allowed. Anything that could break out of your namespace is rejected: privileged containers, host access, pod spec patches, node selection, persistent volumes, and references to other people's secrets. Argo's linter then checks the result, so a template that saves also runs.

**3. Git.** A pipeline can load its definition from a file in a GitHub or GitLab repository, either a `kubeopera.io/v1alpha1` DataPipeline document (the same model the wizard uses) or an Argo WorkflowTemplate. TCR watches the file on your chosen branch, and each commit that changes it becomes a new version, subject to the same validation as an edit in the interface. A commit that fails validation never replaces a working pipeline: the current version keeps running, and the pipeline page shows the error. **Sync now** pulls the latest commit immediately. A secret containing `GIT_TOKEN` gives TCR read access to private repositories.

## Every change is a version

Pipelines are never edited in place. Every save, whether from the wizard, the YAML editor, or a Git commit, creates a new immutable version, and new runs and schedules use the latest one. The pipeline page lists each version with its author, timestamp, and reason, plus the exact WorkflowTemplate that was applied. Rolling back saves an old definition as the next version, so no history is lost and every run can be traced to the definition it executed. New versions do not affect runs in progress.

## When pipelines run

**On demand or on a schedule.** Use **Run now**, optionally overriding parameters. For a schedule, set a cron expression and a timezone, and choose what happens if a run is still in progress when the next is due: skip the new one, replace the old one, or allow both. Schedules can be paused and resumed.

<Screenshot name="workflow-run" alt="A pipeline run, step by step" />

**On events.** A pipeline can start from an event:

- **Webhook:** the pipeline gets a URL and bearer token. Anything that can make an HTTPS request can start a run and map fields from its JSON body to parameters.
- **S3 or SQS:** watches a queue, typically the target of a bucket's "object created" notifications. It can filter on object key and passes the new file's key as a parameter.
- **Kafka:** consumes a topic, with SASL and TLS support where your brokers need them.

These triggers run on Argo Events in a namespace tenants cannot reach, and the component that converts an event into a run can only create workflows from templates TCR has already applied.

## Spark

A step can be a Spark application managed by the Spark Operator. Provide the image, main application file, arguments, Spark version, and driver and executor sizes, and the step waits for completion like any other. If your code calls `spark-submit` itself, mark a container step as running `spark-submit --deploy-mode cluster`. It receives an identity permitted to create the Spark driver in your namespace, plus the namespace and driver account to pass to Spark.

In both cases the driver runs in its own pod, so Spark jobs read and write data directly (for example over `s3a://`), not through step artifacts. Spark settings that would change who the driver runs as, or where, are rejected.

## Run notifications

A pipeline can notify Slack on failure, success, or both, and can page PagerDuty on failure, resolving the incident automatically after the next successful run. TCR sends these when a run finishes, so webhook URLs and routing keys stay in your secrets and never reach a pipeline's pods. Each run is announced once per channel. Failed runs also feed the failed-workflow counts on the dashboards and in the sidebar.

## Where pipelines run

Each tenant's pipelines run on a dedicated Argo Workflows controller on the platform's host cluster, separate from the one handling CI/CD builds. They run in a namespace named `kubeopera-data-<tenant>`, which TCR creates when you first save a pipeline and keeps reconciled. That namespace:

- enforces the baseline Pod Security standard
- has a quota and default limits, so one tenant cannot use another's capacity
- runs every step without a Kubernetes token in its containers
- applies a network policy that lets steps reach DNS, each other, and the internet on ports your platform administrator allows, so they can use external databases, warehouses, and APIs, but never other tenants or the platform's own services

Artifacts and archived logs live under your tenant's own prefix in object storage, written with credentials scoped to that prefix alone. Only Argo's executor uses those credentials, never your code. Run output reaches the dashboard through TCR, after it checks that you may see it.

## Permissions

Everyone in a tenant can view its pipelines, versions, and runs. Changes require permissions that a platform administrator grants to roles under Settings → Permissions:

- `data-pipelines:write`: create and edit pipelines, schedules, triggers, notifications, and secrets
- `data-pipelines:execute`: run a pipeline
- `data-pipelines:delete`: delete a pipeline

Tenant administrators hold all three by default. Other members see a read-only page.

Platform administrators can see every tenant's pipelines. To create or change one on a tenant's behalf, they select the tenant at the top of the page. The pipeline is created in the tenant's namespace under its quota, and the version history records the administrator who made the change.

## Next steps

- **[Workflows](./workflows.md)**: follow runs, read logs, download artifacts, retry and stop.
- **[ML Pipelines](./ml-pipelines.md)**: the same foundation, extended to training, evaluating and deploying models.
- **[workflow-manager](../services/workflow-manager.md)**: the service that compiles, validates and runs your pipelines.
