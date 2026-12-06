---
sidebar_position: 26
description: "gitops-scaffolder: generates a complete, cluster-specific GitOps environment and pushes it to Git."
---

import { StepFlow } from "@site/src/components/diagrams/Pictorial";

# GitOps Scaffolder

**Service:** `gitops-scaffolder` · **Namespace:** `kubeopera-core` · **Jobs run in:** `kubeopera-provisioning`

gitops-scaffolder writes the GitOps environment for a new cluster. Given a cluster's name, domain and region, it generates a complete Flux tree and pushes it to Git. The tree covers ingress, certificates, storage, database, monitoring, security and every Tantilium CloudRunner (TCR) service, all configured for that cluster's domain, with freshly generated and **sealed** credentials. [host-cluster-controller](./host-cluster-controller.md) calls it during the `GeneratingGitOpsTree` phase.

## How a run works

Each run is a Kubernetes Job running `scaffold-runner` (packaged with the `generate-gitops-env` tool):

<StepFlow
  title="A scaffold run"
  subtitle="Every step after the request runs inside the Job scaffold-<id> in kubeopera-provisioning."
  sections={[{
    trigger: "POST /api/v1/scaffolds",
    steps: [
      { title: "Clone the target Git repository" },
      { title: "Generate the infrastructure layer only", detail: "Nothing is sealed yet." },
      { title: "Commit and push" },
      { title: "Wait for the new cluster's Sealed Secrets controller to be Available" },
      { title: "Fetch its public certificate", detail: "Through the Kubernetes API, without a port-forward." },
      { title: "Generate everything else", detail: "Fresh credentials are sealed with that certificate." },
      { title: "Commit and push" },
    ],
    poll: "host-cluster-controller polls the job for its result",
  }]}
/>

### Two passes

Credentials are **sealed** with the new cluster's own Sealed Secrets key, and the Sealed Secrets controller is part of the infrastructure layer being generated. The scaffolder therefore pushes the infrastructure first, waits for Flux to start Sealed Secrets on the cluster, then seals and pushes the rest.

The generated tree encodes the same order for Flux: the `infrastructure` Kustomization has no dependencies, and `apps`, `database` and `cert-manager-config` each depend on `infrastructure`.

## What gets generated

Using the reference environment as a template:

- the **infrastructure layer** (cert-manager, ingress-nginx, storage classes, monitoring, Kyverno, Falco and Sealed Secrets), with external-dns pointed at the new cluster's domain and region;
- a **hostname for every service** under the cluster's domain, as overlay patches (the shared `base/` manifests are never edited);
- **fresh credentials** for PostgreSQL, RabbitMQ and a registry pull secret (or your own, if you supplied one), sealed before they're committed.

See [Setup: creating more environments](../guides/setup.md#creating-more-environments).

The target can be the platform's shared GitOps repository or your own repository, with credentials supplied when the cluster is created.

## API

Only TCR's own services call this API, using their service identities.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/scaffolds` | Start a run. Returns `202` immediately with the job. |
| `GET` | `/api/v1/scaffolds/{id}` | Status, message and the generated `gitops_path`. |
| `GET` | `/api/v1/scaffolds/{id}/logs` | Job logs. |
| `GET` | `/healthz` | Health check. |

## Operating it

```bash
kubectl logs -n kubeopera-core deploy/gitops-scaffolder -f
kubectl get jobs -n kubeopera-provisioning
kubectl logs -n kubeopera-provisioning job/scaffold-<id> -f
```

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `JOB_NAMESPACE` | `kubeopera-provisioning` | Where scaffolding Jobs run. |
| `SCAFFOLD_RUNNER_IMAGE` | pinned release | The scaffold-runner image. |
| `DEFAULT_GITOPS_REPO_URL` | — | The platform's shared GitOps repository. |
| `REFERENCE_ENVIRONMENT` | `development` | The environment used as the template. |
