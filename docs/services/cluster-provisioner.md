---
sidebar_position: 25
description: "cluster-provisioner: builds and destroys Kubernetes clusters on AWS, Azure and Google Cloud with Terraform, one Job per run."
---

import { StepFlow } from "@site/src/components/diagrams/Pictorial";

# Cluster Provisioner

**Service:** `cluster-provisioner` · **Namespace:** `kubeopera-core` · **Jobs run in:** `kubeopera-provisioning`

<Screenshot name="clusters" alt="Clusters on the Cluster Management page" />

cluster-provisioner turns a **Create New** request from [Cluster Management](../platform/clusters.md#create-a-new-cluster) into a cluster in your cloud account. It generates a Terraform configuration for the request, runs it as a Kubernetes Job, and returns a kubeconfig. [host-cluster-controller](./host-cluster-controller.md) calls it; users do not call it directly.

It is an HTTP service rather than an operator, because a Terraform apply takes 10 to 40 minutes and suits a start-and-poll job better than a reconcile loop.

## How a provisioning run works

<StepFlow
  title="A provisioning run"
  sections={[{
    trigger: "POST /api/v1/provisions",
    steps: [
      {
        title: "Check and record the request",
        items: [
          "resolve the cloud credential from auth-service (fail immediately if it is missing)",
          <>record the job with status <code>queued</code></>,
        ],
      },
      { title: "Render a Terraform configuration for this cluster", detail: "Stored as a ConfigMap." },
      {
        title: <>Start Job <code>provision-&lt;id&gt;</code> in <code>kubeopera-provisioning</code></>,
        detail: "Its two containers run in order:",
        fan: [
          { name: "init", detail: "clones the Terraform modules" },
          { name: "terraform-runner", detail: "ensures the state bucket exists, runs terraform init and apply, retrieves the kubeconfig and publishes it to Secret provision-<id>-outputs" },
        ],
      },
    ],
    poll: "host-cluster-controller polls the job for its result",
  }]}
/>

Credentials are mounted into the Job from a Secret, never written into the Job spec or Terraform state.

## What gets built

Each run generates a Terraform configuration from the request using Tantilium CloudRunner's reusable modules:

| Topology | Modules | Result |
| --- | --- | --- |
| **AWS vanilla** (`vanilla_kubeadm`) | `vpc`, `security`, `compute` | A VPC, self-bootstrapping control-plane instances and a worker Auto Scaling Group. |
| **AWS EKS** (`eks`) | `vpc`, `eks` | A VPC, an EKS control plane and a managed node group. |
| **Azure AKS** (`aks`) | `azure-network`, `aks` | A virtual network, an AKS control plane and a node pool. |
| **Google Cloud GKE** (`gke`) | `gcp-network`, `gke` | A VPC network, a GKE control plane and a node pool. |

Each cluster gets its own Terraform state bucket (`kubeopera-terraform-state-<environment>`), never shared.

### Vanilla cluster bootstrap

Vanilla control-plane nodes configure themselves from their instance user data (container runtime, `kubeadm init` with `cloud-provider: external`, Calico and the AWS Cloud Controller Manager), with no SSH. They publish their join credentials and admin kubeconfig to SSM Parameter Store for the next step.

With **more than one control-plane node**, the configuration adds a Network Load Balancer in front of every API server and advertises it as the cluster endpoint. The first node runs `kubeadm init --upload-certs`; each additional node joins with `kubeadm join --control-plane` only after the previous one has finished, coordinated through SSM, because concurrent etcd joins can corrupt the cluster. kubeadm handles the etcd membership itself.

## Getting the kubeconfig

How terraform-runner gets the new cluster's kubeconfig depends on the topology. For **vanilla** clusters it is asynchronous: the control plane publishes its admin kubeconfig to SSM once it has booted, and terraform-runner polls for it every 20 seconds, for up to 20 minutes. For **EKS**, **AKS** and **GKE** it is synchronous: the cluster is ready when `apply` finishes, and terraform-runner builds a kubeconfig from the cluster's endpoint and CA, using short-lived cloud tokens rather than stored credentials.

The kubeconfig is published as a Secret and read back once by host-cluster-controller. cluster-provisioner never stores kubeconfig contents in its database.

## Cloud credentials

cluster-provisioner resolves the chosen credential from [auth-service](./auth-service.md#cloud-credentials) once per run:

- **AWS access key**: used directly.
- **AWS assume role**: terraform-runner assumes the role (with the external ID, if set) for the run, and EKS kubeconfigs assume it for each token.
- **Azure service principal**: used for the run and for AKS tokens.
- **Google Cloud service account**: used for the run and for GKE tokens.

## Tearing down

`DELETE /api/v1/provisions/{id}` runs `terraform destroy` for a cluster Tantilium CloudRunner (TCR) provisioned, as a Job in the same way as provisioning, and removes its state bucket once the destroy succeeds. The dashboard's **Delete** action on a provisioned cluster uses this.

## API

Only TCR's own services call this API, using their service identities.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/provisions` | Start provisioning. Returns `202` immediately with the job. |
| `GET` | `/api/v1/provisions/{id}` | Status and message, reconciled with the Job's live state on every read. |
| `GET` | `/api/v1/provisions/{id}/logs` | Job logs. |
| `GET` | `/api/v1/provisions/{id}/kubeconfig` | The kubeconfig, once the job has succeeded (`409` before then). |
| `DELETE` | `/api/v1/provisions/{id}` | Destroy the cluster's infrastructure. |
| `GET` | `/healthz` | Health check. |

## Permissions

Two identities with deliberately different scope:

```yaml
# cluster-provisioner: manage Jobs, their inputs, and read their outputs
rules:
  - apiGroups: [batch]
    resources: [jobs]
    verbs: [get, list, watch, create, delete]
  - apiGroups: [""]
    resources: [pods, pods/log]
    verbs: [get, list, watch]
  - apiGroups: [""]
    resources: [secrets, configmaps]
    verbs: [get, list, create, update, delete]
---
# terraform-runner (each Job): only write its own outputs Secret
rules:
  - apiGroups: [""]
    resources: [secrets]
    verbs: [create, update]
```

## Operating it

```bash
kubectl logs -n kubeopera-core deploy/cluster-provisioner -f
kubectl get jobs -n kubeopera-provisioning
kubectl logs -n kubeopera-provisioning job/provision-<id> -f
```

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `JOB_NAMESPACE` | `kubeopera-provisioning` | Where provisioning Jobs run. |
| `TERRAFORM_RUNNER_IMAGE` | pinned release | The terraform-runner image. |
| `MODULES_REPO_URL` | — | Repository containing the Terraform modules. |
| `AUTH_SERVICE_BASE_URL` | `http://authapi:8081` | For resolving cloud credentials. |
