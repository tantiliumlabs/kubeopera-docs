---
sidebar_position: 3
description: Register, connect or provision Kubernetes clusters, and compare your whole fleet.
---

import ClusterPhasesDiagram from "@site/src/components/diagrams/ClusterPhasesDiagram";

# Clusters

**Cluster Management** (`/clusters`) is where platform administrators connect Tantilium CloudRunner (TCR) to the Kubernetes clusters it runs workloads on. There are three ways to add a cluster:

| Option | Use it when |
| --- | --- |
| [Register This Cluster](#register-this-cluster) | You want TCR to manage the cluster it runs on. One click, no input. |
| [Connect Existing](#connect-an-existing-cluster) | You have a cluster from any provider and a kubeconfig for it. |
| [Create New](#create-a-new-cluster) | You need a new cluster. TCR provisions it on AWS, Azure or Google Cloud. |

The **Multi-Cluster** view (`/clusters/multi`) compares every cluster side by side.

## How cluster management works

Every cluster TCR knows about has two representations:

- a **record** in kubeopera-api's database, which the dashboard lists and displays; and
- a **`HostCluster` custom resource** in the `kubeopera-system` namespace: the desired state, which **host-cluster-controller** reconciles.

When you add a cluster, kubeopera-api creates both. The controller moves the cluster through a series of **phases**. Each time the page opens, kubeopera-api reads the resource's current phase and message.

```yaml
apiVersion: kubeopera.io/v1alpha1
kind: HostCluster
metadata:
  name: 7e9d3a1b-...              # the cluster's ID
  namespace: kubeopera-system
spec:
  clusterID: "7e9d3a1b-..."
  mode: connect_existing           # connect_existing | provision_vanilla | provision_eks | provision_aks | provision_gke
  provider: aws
  region: us-east-1
  connectKubeconfigSecretRef: hostcluster-7e9d3a1b-input-kubeconfig   # connect_existing only
  provisioning:                    # provision_* modes only
    topology: vanilla_kubeadm
    controlPlaneCount: 1           # vanilla only; more than 1 adds a load balancer
    nodeCount: 2
    instanceType: t3.medium
    kubernetesVersion: "1.31.0"
    credentialRef: <cloud credential ID>
  gitOpsRepoURL: https://github.com/acme/gitops-iac.git
  gitOpsPath: fluxcd/clusters/my-cluster
  gitCredentialsSecretRef: gitops-iac-credentials
  domain: my-cluster.acme.com
  registryPullSecretRef: hostcluster-7e9d3a1b-registry-pull   # optional: your own registry credential
  adminEmail: admin@acme.com       # optional: create a first administrator
  adminUsername: admin
status:
  phase: Ready
  kubeconfigSecret: hostcluster-7e9d3a1b-kubeconfig
  fluxHealthy: true
  adminPasswordSecretRef: hostcluster-7e9d3a1b-admin-password
  message: "Flux healthy and reconciling fluxcd/clusters/my-cluster. Administrator admin@acme.com created."
```

### The phases

<ClusterPhasesDiagram />

| Phase | What happens |
| --- | --- |
| `ValidatingAccess` | The controller connects with the kubeconfig you supplied and confirms the API server responds. Temporary network errors are retried for up to five minutes. |
| `Provisioning` | cluster-provisioner creates the cloud infrastructure with Terraform (Create New only). |
| `BootstrappingFlux` | Flux is installed on the cluster and given credentials for your GitOps repository. |
| `GeneratingGitOpsTree` | gitops-scaffolder generates a complete environment for this cluster (ingress, certificates, storage, database, monitoring and every service) using the cluster's own domain, and commits it to Git. |
| `InstallingKubeOpera` | Flux is pointed at the new tree and reconciles it. If you provided administrator details, the first administrator account is created once the platform is up. |
| `Ready` | The cluster is managed by TCR and kept in sync with Git. |
| `Failed` | A step failed. The message states the cause, and the controller retries where possible. |

Every cluster, however it was added, ends in the same state: running Flux, reconciling its own GitOps tree, and managed from the dashboard.

## Your first cluster

A new TCR installation has no host cluster, so `/clusters` shows a **Get Started** panel and the main dashboard shows a banner linking to it. Choose:

- **Register This Cluster** to manage the cluster TCR runs on, or
- **Set Up Manually** to open the Cluster Setup Wizard and connect or create a cluster.

## Register This Cluster

**Register This Cluster** adds the cluster TCR runs on, using TCR's in-cluster service account. No kubeconfig or cloud credentials are needed. TCR discovers:

- **Nodes**: how many there are and how many are ready;
- **Kubernetes version**: from the API server;
- **Provider and region**: from the nodes' cloud provider IDs (for example, `aws:///us-east-1a/i-0abc…` → AWS, `us-east-1`); clusters without a cloud integration show as `unknown`.

Registering can be repeated safely: TCR identifies the cluster by the UID of its `kube-system` namespace, so a second registration returns the existing entry. The cluster TCR runs on is marked as the **host** cluster; there is only one.

## Connect an existing cluster

Use this for any cluster TCR did not create, such as an existing production cluster, a cluster from another provider or an on-premises cluster.

1. Open **Clusters → New Cluster → Connect Existing**.
2. Paste or upload a kubeconfig with cluster-admin access.
3. Enter a name, provider and region.
4. Optionally enter an administrator email and username to create a first admin account on this environment.
5. Select **Connect**.

TCR validates the kubeconfig before accepting it. The cluster then moves through `ValidatingAccess`, `BootstrappingFlux`, `GeneratingGitOpsTree`, `InstallingKubeOpera` and `Ready`. The kubeconfig is stored unchanged as a Kubernetes Secret.

### Disconnecting or deleting

From the cluster's menu:

- **Disconnect** stops TCR managing the cluster. It removes the `HostCluster` resource, the Flux sources TCR created and the stored kubeconfig, and leaves everything running on the cluster in place. Use this when the cluster is still in use elsewhere.
- **Delete** (for clusters TCR provisioned) removes the cluster and its cloud infrastructure. You confirm by typing the cluster's name.

## Create a new cluster

TCR provisions a cluster in your cloud account and hands it to Flux.

### 1. Choose a provider and topology

| Provider | Topology | What TCR builds |
| --- | --- | --- |
| **AWS** | **Vanilla Kubernetes** (`kubeadm`) | A VPC, one or more control-plane instances with stacked etcd, and a worker Auto Scaling Group. With more than one control-plane node, a Network Load Balancer fronts the API servers. |
| **AWS** | **Managed (EKS)** | A VPC, an EKS control plane operated by AWS, and a managed node group. |
| **Azure** | **Managed (AKS)** | A virtual network, an AKS control plane operated by Microsoft, and a node pool. |
| **Google Cloud** | **Managed (GKE)** | A VPC network, a GKE control plane operated by Google, and a node pool. |

Vanilla clusters bootstrap from instance user data, without SSH. Control-plane nodes join one at a time and kubeadm manages etcd membership.

### 2. Choose a cloud credential

Provisioning needs access to your cloud account. Credentials are stored by auth-service, encrypted at rest, and visible only to platform administrators. After a credential is saved, TCR shows only its label and last four characters; the secret is never sent to the browser.

Supported credential types:

- **Access key**: an AWS access key ID and secret, an Azure service principal, or a Google Cloud service-account key.
- **Assume role**: an AWS IAM role TCR assumes for each provisioning run, so no long-lived keys are stored.

Select a saved credential or add one in the wizard.

### 3. Size the cluster

Choose the region, Kubernetes version, number and size of nodes and, for vanilla clusters, the number of control-plane nodes. Add your domain and, optionally, an administrator email and username.

### 4. Submit

The wizard closes when you submit. Provisioning takes 10 to 40 minutes. Progress is shown on the cluster's card: a status badge and a message for the current phase.

What happens:

1. host-cluster-controller asks **cluster-provisioner** to start. It generates a Terraform configuration from your choices and runs it as a Kubernetes Job, one Job per cluster.
2. When the infrastructure is ready, cluster-provisioner retrieves a kubeconfig: from AWS SSM Parameter Store for vanilla clusters (published by the control plane once it has booted), or built from the cluster endpoint with short-lived cloud credentials for EKS, AKS and GKE.
3. The controller stores the kubeconfig and continues with `BootstrappingFlux`, as for a connected cluster.

The controller records the provisioning job on the resource, so a controller restart during provisioning resumes from the same point.

:::tip Follow progress from the command line

```bash
kubectl get hostcluster -n kubeopera-system -w
kubectl get jobs -n kubeopera-provisioning
kubectl logs -n kubeopera-provisioning job/provision-<cluster-id> -f
```

:::

## All Clusters

<Screenshot name="clusters" alt="All Clusters" />

`/clusters` lists every cluster as a card with its health, node count, provider, region and Kubernetes version. The status badge shows:

- **amber** while a cluster is being set up (`Pending`, `ValidatingAccess`, `Provisioning`, `BootstrappingFlux`, `GeneratingGitOpsTree`, `InstallingKubeOpera`);
- **green** when it is `Ready`;
- **red** when it is `Failed`.

Open a card for per-node detail, current usage, cost and recent events.

### How the health score is calculated

Every cluster's health score starts at 100 and loses points for each problem k8s-monitor finds:

| Condition | Penalty |
| --- | --- |
| Each not-ready node | −5 |
| Each node under memory pressure | −3 |
| Each node under disk pressure | −4 |
| Each node under PID pressure | −2 |
| Each node with network unavailable | −6 |
| Each failed pod | −2 |
| Each crash-looping pod | −2.5 |
| More than 10 restarting pods | −5 |
| Control plane degraded | −30 (−15 if only the API server is affected) |
| Each unhealthy control-plane component | −8 |
| Cluster CPU ≥ 95% (≥ 80%: −5) | −10 |
| Cluster memory ≥ 95% (≥ 80%: −5) | −10 |

The score is kept between 0 and 100 and shown as **green** (80 and above), **amber** (60–79) or **red** (below 60).

## Multi-Cluster view

<Screenshot name="clusters-multi" alt="The Multi-Cluster overview" />

`/clusters/multi` compares every managed cluster at once. kubeopera-api queries all clusters in parallel.

- **Summary**: total clusters, healthy clusters, ready nodes, average CPU usage and total monthly cost across the fleet.
- **Comparison table**: sortable by health, node readiness, CPU, memory and cost.
- **Treemap**: one tile per cluster, sized by CPU usage and colored by status. Hover a tile for details.

Use it to find the cluster that needs attention first, and to see where capacity and cost are concentrated.

## Next steps

- **[CloudSpaces](./cloudspaces.md)**: give teams their own virtual cluster on a host cluster.
- **[App Creation Flow](./app-creation-flow.mdx)**: deploy your first application.
- **[Setup Guide](../guides/setup.md)**: how an environment's GitOps tree is structured.
