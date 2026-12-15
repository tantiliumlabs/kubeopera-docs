---
sidebar_position: 2
description: "Create, size, access and delete CloudSpaces: isolated virtual Kubernetes clusters for your team."
---

# CloudSpaces

A **CloudSpace** is a team's own Kubernetes environment in Tantilium CloudRunner (TCR). Each CloudSpace is a [vCluster](https://www.vcluster.com/): a complete Kubernetes control plane running inside a host cluster, with its own API server, namespaces and resources.

Every tenant gets a **default CloudSpace** at sign-up. Create more for separate environments, such as staging and production, a sandbox per team, or a space per customer project.

## What a CloudSpace contains

- **A complete Kubernetes API**: its own API server, scheduler and etcd, separate from the host cluster and every other CloudSpace.
- **Standard Kubernetes resources**: Deployments, Services, Ingresses, HPAs, ConfigMaps, Secrets and PersistentVolumeClaims all work as usual.
- **Private networking and DNS**: services reach each other inside the CloudSpace and are only exposed to the outside through an Ingress.
- **Flux**, which deploys your apps through GitOps.
- **An App Advisor**: an AI advisor that monitors your apps and recommends improvements (see [App Advisor](../services/app-advisor-srv.md)).

The host cluster provides the worker nodes, networking and the infrastructure that runs the CloudSpace.

## CloudSpace lifecycle

Each CloudSpace is backed by a `Tenant` resource that **tenant-controller** reconciles:

| Phase | Meaning |
| --- | --- |
| `Pending` | Waiting to start. |
| `Provisioning` | Installing the vCluster. |
| `InstallingFlux` | The vCluster is up; Flux and the App Advisor are being installed. |
| `Ready` | Healthy and ready for apps. |
| `Failed` | Provisioning failed. The reason is shown and provisioning is retried. |
| `Deleting` | The CloudSpace and everything in it are being removed. |

## Working with CloudSpaces

### View your CloudSpaces

Open **Resources → Cloud Spaces** (`/cloudspaces`). Each card shows the space's name, status, quota and usage, and links to its apps.

<Screenshot name="cloudspaces" alt="The Cloud Spaces page" />

### Create a CloudSpace

In the dashboard, select **Cloud Spaces → New Space**, then choose a name, a cloud and region, and a CPU and memory quota. The regions offered are those with a ready host cluster.

<Screenshot name="onboarding" alt="Setting up a CloudSpace" />

Or with the API:

```bash
POST /cloudspaces
Content-Type: application/json

{
  "space_name": "prod-eu",
  "cpu": 4,
  "memory": 8192
}
```

Any user in your tenant with permission to manage CloudSpaces can create one.

### Size a CloudSpace

A CloudSpace's quota limits the CPU and memory its workloads and its control plane can request. Set it when you create the space and change it from the space's settings. The quota is applied as a Kubernetes `ResourceQuota` inside the vCluster, together with limits on the control plane:

```yaml
spec:
  quota:
    cpu: "4"        # total CPU for workloads in this CloudSpace
    memory: "8Gi"   # total memory for workloads in this CloudSpace
```

A deployment that would exceed the quota is rejected with a message stating the quota, instead of being left pending.

### Connect with kubectl

Download the kubeconfig for any vCluster in your CloudSpace from the space's page (**Access → Download kubeconfig**) or from the API:

```bash
GET /api/v1/cloudspaces/{cloudSpaceId}/vclusters/{name}/kubeconfig
```

<Screenshot name="vcluster-detail" alt="Download the kubeconfig from the environment's page" />

The route includes the vCluster's name because a CloudSpace can contain more than one vCluster. Anyone with access to the CloudSpace can download it.

```bash
kubectl --kubeconfig ./my-cloudspace.kubeconfig get pods -A
```

Platform administrators can also read it from the host cluster:

```bash
kubectl get secret tenant-<cloudSpaceID>-kubeconfig -n kubeopera-system \
  -o jsonpath='{.data.kubeconfig}' | base64 -d > ./my-cloudspace.kubeconfig
```

### Delete a CloudSpace

:::danger
Deleting a CloudSpace permanently removes its vCluster and every app and all data in it. It cannot be undone.
:::

From the space's settings, select **Delete** and confirm by typing the space's name. Or:

```bash
DELETE /api/v1/cloudspaces/{id}
```

The request returns immediately and the CloudSpace shows `Deleting` while tenant-controller uninstalls the vCluster, confirms its host namespace is fully gone, and removes its kubeconfig. If cleanup stalls, for example on a volume that does not release, the CloudSpace shows what is blocking it so an administrator can resolve it.

## CloudSpace or namespace?

A namespace groups resources inside one control plane. A CloudSpace is a separate control plane.

| | Namespace | CloudSpace |
| --- | --- | --- |
| Kubernetes API | Shared | Your own |
| API server and etcd | Shared | Your own |
| Cluster-wide resources (CRDs, ClusterRoles) | Shared with everyone | Yours alone |
| RBAC isolation | Partial | Complete |
| Best for | Grouping resources inside one environment | Isolating teams, customers or environments |

A CloudSpace can contain any number of namespaces.

## Next steps

- **[Deploy an app](./app-creation-flow.mdx)** into your CloudSpace.
- **[Multi-Tenancy](./multi-tenancy.md)**: how tenants are isolated end to end.
- **[tenant-controller](../services/tenant-controller.md)**: the controller behind CloudSpaces.
