---
sidebar_position: 9
description: "nodes-manager: node provisioning and consolidation with Karpenter on every cluster, node pool profiles, rightsizing, the node health autopilot, placement scoring, savings reporting and safeguards."
---

# Nodes Manager

**Service:** `nodes-manager` · **Port:** 8115 · **Database schema:** `nodes`

## Overview

Nodes manager is the Tantilium CloudRunner (TCR) service that manages the nodes in your clusters. A node is a virtual machine that runs your applications. Nodes manager adds nodes when applications need capacity, removes nodes that are no longer needed, replaces nodes that fail, sets resource requests from actual use, and stops non-essential nodes outside working hours.

Nodes manager works with [Karpenter](https://karpenter.sh), an open-source node provisioner maintained by the Kubernetes community, on every cluster TCR manages. Karpenter creates and removes nodes. Nodes manager decides how Karpenter is configured, monitors node health, takes corrective action, enforces safeguards, explains every decision, and reports what each change saves.

### Capabilities

| Capability | What it does |
| --- | --- |
| Automatic provisioning | Adds a node when an application cannot be placed on an existing node. The node is ready in about 2 minutes. |
| Consolidation | Removes empty nodes and replaces underused nodes with fewer or cheaper ones. |
| Node pool profiles | Creates node pools from a profile, such as Web, Batch, GPU or Stateful, instead of hand-written settings. |
| Rightsizing | Sets each application's CPU and memory requests from its actual use. |
| Placement scoring | Scores where each workload runs and explains the score. |
| Node health autopilot | Restarts applications from failed nodes, replaces failed nodes, and relieves nodes that run out of memory. |
| Explanations | Shows why a pod is pending, why a node was chosen, and why a node was kept. |
| Savings report | Shows cost before and after each change, by node pool, tenant and team. |
| Scheduled shutdown | Stops non-essential applications and nodes outside working hours. |
| Manual operations | Cordon, uncordon and drain nodes; resize node groups; edit node pools. |

## Key concepts

The terms below are used throughout this page. A full [glossary](#glossary) is at the end.

| Term | Definition |
| --- | --- |
| Cluster | A group of nodes managed together by Kubernetes. TCR runs a host cluster and manages the clusters you add. |
| Node | A virtual machine in a cluster. Nodes provide the processor (CPU) and memory that applications use. |
| Pod | One running copy of an application. Kubernetes places each pod on a node that has enough free CPU and memory. |
| Resource request | The CPU and memory a pod declares it needs. Kubernetes uses requests, not actual use, to decide where a pod fits. |
| Pending pod | A pod that no node has room for. Pending pods are the signal to add a node. |
| Node pool | A Karpenter rule set that describes which nodes may be created: machine types, purchase option, size limits and when nodes may be removed. |
| Node class | The cloud-specific settings for nodes in a pool: disk image, network, security groups and start-up script. Each cloud has its own kind, such as `EC2NodeClass` on AWS and `AKSNodeClass` on Azure. |
| Node claim | Karpenter's record of one node it has requested from the cloud. Deleting a node claim removes that node. |
| Node group | A fixed group of nodes managed by the cloud provider, such as an AWS Auto Scaling group. Used for nodes that must not move, such as a database, and on clusters that do not run Karpenter. |
| Control plane | The nodes that run Kubernetes itself. Nodes manager never changes control plane nodes. |
| Worker node | Any node that runs applications. All automatic actions apply to worker nodes only. |

## Architecture

Nodes manager sits above every cluster. It does not create machines itself: Karpenter and the cloud provider's node groups do. Machine creation stays in widely used, cloud-supported software, and TCR's configuration, health checks, safeguards, explanations and audit trail are in one place for all clusters.

```mermaid
flowchart TB
  dashboard["TCR dashboard<br/>Nodes, node pools, autopilot, savings"] --> nm
  nm["Nodes manager<br/>Profiles, rightsizing, autopilot,<br/>safeguards, explanations, audit"]
  git["Git repository<br/>Cluster configuration"]
  subgraph cluster["Each cluster (Kubernetes)"]
    karpenter["Karpenter<br/>Node pools, node claims"]
    ca["Cluster autoscaler<br/>Node groups"]
    workers["Worker nodes<br/>Run your applications"]
  end
  subgraph cloud["Cloud provider"]
    machines["Machines<br/>On-demand and spot"]
    groups["Node groups"]
    images["Node images"]
  end
  nm -- "proposes changes" --> git
  git -- "deployed by Flux" --> cluster
  nm -- "watches, evacuates, repairs" --> cluster
  karpenter -- "starts and stops machines" --> machines
  ca -- "changes group size" --> groups
```

| Component | Role |
| --- | --- |
| Nodes manager | Generates node pool settings from profiles; sets resource requests; runs the autopilot; scores placement; applies safeguards; records and explains every action; reports savings; serves the dashboard and API. |
| Karpenter | Runs inside each cluster. Adds nodes for pending pods, removes unneeded nodes, handles spot reclaim notices, and replaces nodes when their image or settings change. |
| Cluster autoscaler | Resizes node groups for workloads that stay on node groups. |
| Git repository | Holds each cluster's configuration. Changes to objects deployed from Git are made as pull requests. |
| Cloud provider | Provides the machines, node groups, node images and spot capacity. |

### Engines

Nodes manager detects the node engine on each cluster and uses it.

| Cluster | Engine |
| --- | --- |
| Amazon EKS | Karpenter for AWS |
| Azure AKS | Node Auto-Provisioning (managed Karpenter) or Karpenter for Azure |
| Oracle OKE | Karpenter for OCI |
| Google GKE | Karpenter for GCP (preview) |
| kubeadm on AWS, including the TCR host cluster | Karpenter for AWS, with the TCR node image |
| Any other cluster | Cloud node groups (AWS Auto Scaling groups, Google Cloud managed instance groups, Azure scale sets) with the cluster autoscaler |

Karpenter is installed when you choose to install it. Select **Install Karpenter** on the cluster's Node Pools page; TCR adds Karpenter to the cluster's Git repository and Flux deploys it.

Cloud access uses the cluster's workload identity where the cloud supports it, and a scoped access key otherwise.

## Node pool profiles

A profile describes the kind of capacity a group of workloads needs. Nodes manager generates the node pool and the cloud's node class from the profile and validates both against the cloud provider's schema before they are applied.

| Profile | Capacity | Removal policy |
| --- | --- | --- |
| Web | On-demand, spread across zones | Consolidates outside business hours; one node at a time |
| Batch | Spot of any size, with on-demand as a fallback | Consolidates as soon as nodes are empty or underused |
| GPU | GPU machine types, on-demand | Removes empty nodes only |
| Stateful | On-demand, fixed zones | No consolidation during business hours |

Each profile can be adjusted: machine families and sizes, spot or on-demand, CPU and memory limits, maintenance windows and disruption budgets. The generated settings can be reviewed before they are applied.

## Automatic provisioning

Karpenter adds a node when one or more pods are pending. It chooses the machine type, starts the machine in the cloud, and the machine joins the cluster without manual steps.

### How a node is added

| Step | What happens | Typical elapsed time |
| --- | --- | --- |
| 1 | A pod is created that no existing node has room for. Kubernetes marks it pending. | 0 s |
| 2 | Karpenter reads the pending pod's requirements and the node pool's rules, picks the lowest-cost machine type that fits, and creates a node claim. | Under 10 s |
| 3 | The cloud starts the machine from the node image. | About 1 minute |
| 4 | The machine joins the cluster and registers as a node. | About 70 s |
| 5 | Networking and system components start. Karpenter applies the pool's labels and removes its start-up restriction. The node reports Ready. | About 110 s |
| 6 | Kubernetes places the pending pod on the new node and the pod starts. | About 2 minutes |

### How the machine type is chosen

- Karpenter considers every machine type the node pool allows, not a fixed list.
- It picks the type that fits all pending pods at the lowest price, and can place several pending pods on one new node.
- When the pool allows spot capacity, spot machines are preferred because they cost less (see [Spot capacity](#spot-capacity)).

### Limits

- Each node pool has a CPU and memory limit. Karpenter does not add a node that would take the pool over its limit; the pod stays pending until room is freed.
- During scheduled shutdown each pool's limit is lowered to its night limit, zero by default (see [Scheduled shutdown](#scheduled-shutdown)).
- [Plimsoll](./plimsoll.md), the capacity agent, keeps spare room ready ahead of demand within its own limits and a cost cap per cluster, set on the Capacity page.

## Consolidation and cost

Karpenter removes nodes that are not needed and moves pods to cheaper nodes. Each node pool sets when and how quickly this happens.

<Screenshot name="node-pools" alt="Node pools and current spot prices" />

### Consolidation

- **Empty nodes.** A node with no application pods is removed after the pool's waiting period.
- **Underused nodes.** When the pods on a node fit on other nodes, or on one smaller and cheaper node, Karpenter moves them and removes the node.
- **Moving pods.** Pods are moved by a drain: Karpenter stops new pods landing on the node, starts replacements elsewhere, then stops the originals. Application disruption budgets are respected.
- **Pace.** The pool's disruption budget limits how many nodes may be removed at the same time.
- **Maintenance windows.** A pool can restrict consolidation to set hours, for example outside business hours.
- **Node lifetime.** Each node is replaced after a maximum age, so nodes do not run outdated software for long.

### Spot capacity

Spot machines are spare cloud capacity sold at a lower price. The cloud provider can reclaim a spot machine at short notice (2 minutes on AWS).

- A node pool can allow spot, on-demand, or both.
- The spot advisor reads current spot prices and interruption rates for each machine type and zone, and recommends the machine types each pool should allow.
- Karpenter receives reclaim notices from the cloud. On a notice, it starts a replacement node and drains the reclaimed node before it is taken away.
- Workloads that cannot tolerate interruption use a pool that allows on-demand only.

### What prevents consolidation

A node is kept, even if it is underused, when any of the following applies:

- Moving a pod would break the application's disruption budget.
- A pod is marked do-not-disrupt.
- A pod has nowhere else to run, for example because it needs a specific zone or machine type.
- The pool's disruption budget is already used by another node.
- The pool's maintenance window is closed.

The node's detail page shows which of these applies.

### Savings report

The savings report shows what nodes cost and what each kind of change saved, by node pool, tenant and team:

- **Spot savings:** the difference between spot and on-demand prices for the capacity used.
- **Consolidation savings:** the cost of nodes removed or replaced with cheaper ones.
- **Rightsizing savings:** the capacity no longer reserved after requests were lowered.

Figures are reconciled with the cloud provider's bill.

## Rightsizing

Kubernetes places pods by their resource requests, not by what they use. When applications request less memory than they use, too many land on one node and it runs out of memory. When they request more, nodes sit half empty and consolidation cannot remove them.

Nodes manager measures each application's actual CPU and memory use and recommends requests that match it. Each namespace has a rightsizing policy:

| Policy | What happens |
| --- | --- |
| Recommend | Recommendations are shown on the workload's page. Nothing changes. |
| Pull request | A pull request with the new requests is opened against the workload's Git repository. |
| Apply at restart | New requests are applied the next time each pod starts. Running pods are not restarted. |

Requests are never changed for system namespaces or for workloads marked to be left alone.

## Placement scoring

Each pod is classified into a workload class from its quality-of-service class, GPU requests, owning controller and volumes: `latency_sensitive`, `gpu`, `batch`, `stateful` or `stateless`. Candidate nodes are scored on five weighted dimensions:

| Dimension | Weight | Favors |
| --- | --- | --- |
| Resource fit | 35% | Nodes where the pod fits without waste |
| Topology spread | 25% | Spreading replicas across zones |
| Cost efficiency | 20% | Spot over on-demand where appropriate |
| Interruption risk | 15% | Stable capacity for sensitive workloads |
| Data locality | 5% | Nodes near the pod's volumes |

Each score comes with a written rationale. Nodes manager passes these preferences to Karpenter as node pool requirements and pod affinities.

## Node health autopilot

The autopilot keeps worker nodes healthy without manual action. It checks every cluster every 30 seconds and has four behaviours, each of which can be turned on or off separately. Every action is recorded with its reason and result.

### Workload evacuation

When a worker node stops responding (Kubernetes reports it `NotReady`) for 1 minute, the autopilot restarts its application pods on healthy nodes.

- Without the autopilot, Kubernetes waits 5 minutes before it moves pods off an unresponsive node.
- Only pods managed by a Deployment are restarted. Databases and other stateful applications (StatefulSets), per-node system pods (DaemonSets) and standalone pods are left in place. A node that has only lost its network connection may still be running them, and two copies of a database must never run at once.
- Evacuation happens once per incident. If no other node has room, the restarted pods are pending and a new node is added.

### Node repair

When a worker node stays `NotReady` for 3 minutes, the autopilot removes it and a replacement is created.

| Node type | Repair action |
| --- | --- |
| Created by Karpenter | The node's node claim is deleted with an immediate deadline. Karpenter terminates the machine and adds capacity for any pod still waiting. |
| In a node group | The cloud provider terminates the machine and starts a replacement in the same group. The node's record is removed from the cluster. |

Karpenter's own repair feature waits 30 minutes on AWS before acting. The autopilot acts after 3 minutes. It can be set to leave Karpenter nodes to Karpenter's own repair instead.

A node is not repaired, and the reason is recorded, when:

- it is a control plane node or a dedicated node, such as a database node;
- it is not in a node group that nodes manager manages, or has no cloud machine ID;
- it was created by Karpenter, but Karpenter is not reachable or has no node claim for it.

From failure to the application running again on a new node takes about 4 minutes.

### Memory pressure relief

When a worker node's actual memory use reaches 90% of its capacity in two consecutive readings, the autopilot:

1. Marks the node so no new pods are placed on it.
2. Moves the pods that use the most memory beyond what they requested, until the node is expected to be under 80%.
3. Removes the mark once memory use has stayed under 75% for 5 minutes.

At most 3 pods are moved from one node in any 10 minutes. Application disruption budgets are respected. Pods in system namespaces are never moved.

### Stale cordon repair

On spot capacity, AWS can send a rebalance recommendation: a warning that a spot machine is at higher risk of being reclaimed. A termination handler cordons the node, but most warnings are never followed by a reclaim, and the node stays cordoned. Nodes manager uncordons a node that has stayed cordoned this way for 15 minutes. It does not reverse a cordon made through the dashboard, a cordon with any other restriction attached, or a cordon on a node that became unresponsive during that time.

## Explanations

Every automatic decision can be traced and explained.

| Question | Where the answer is |
| --- | --- |
| Why is this pod pending? | The pod's page: the resources it requests, the pools that could host it, and why each one cannot (limit reached, no matching machine type, shutdown in effect). |
| Why was this machine type chosen? | The node's page: the pending pods it was added for, the types considered, and their prices. |
| Why was this node not consolidated? | The node's page: the disruption budget, do-not-disrupt pod, missing alternative or closed window that kept it. |
| Why does this workload run here? | The workload's placement score and rationale. |
| What happened to this node? | The node's decision timeline: Karpenter events, node claim changes and autopilot actions in order. |

The **Autopilot** panel shows every automatic action across all clusters in one feed, with its reason and result.

## Changes through Git

Cluster configuration is kept in Git and deployed by Flux. Nodes manager follows the same rule:

- **Objects deployed from Git** (through Flux, Argo CD or Helm), such as node pools and node classes: a change made in the dashboard or API is opened as a pull request against the repository. It takes effect when the pull request is merged.
- **Other objects:** changed directly, with the change recorded.
- **Simulation:** before a change is applied, nodes manager shows its effect: nodes added or removed, pods moved, and the change in cost.
- **AI proposals:** the TCR AI agents propose node pool and rightsizing changes as pull requests, with the expected effect and savings.

## Scheduled shutdown

Scheduled shutdown stops non-essential applications and the nodes they use outside working hours, and restores them at the start of the day. Stop and start times, and the applications that keep running, are set per environment.

### Night mode

At the stop time:

1. Applications not on the keep list are scaled to zero, and their automatic deployment is paused so they are not restarted overnight. Their scheduled jobs are paused.
2. Node group minimum sizes are lowered to their night setting. The cluster autoscaler removes the nodes that are now empty.
3. Each Karpenter node pool's limit is lowered to its night limit, zero by default, so no new nodes are added. Consolidation removes the nodes that the stopped applications leave empty.

The control plane, database nodes and the applications on the keep list stay up.

At the start time, every change is reversed: node pool limits and node group sizes are restored, applications return to their previous number of copies, and automatic deployment resumes. Only changes made by the schedule are reversed; anything paused by hand stays paused.

### Full stop

A full stop turns off the whole cluster:

1. Every Karpenter node pool is limited to zero and every Karpenter node is removed while Karpenter is still running, so it does not add replacements.
2. Any Karpenter machine still running is terminated.
3. Node groups are set to zero and the control plane is stopped.

At the start time the control plane starts, node groups return to their normal size, and Karpenter node pools are restored.

### Night limits

To keep some Karpenter capacity overnight, add the annotation `kubeopera.io/night-limits` to the node pool with the limits to apply, for example `{"cpu":"4"}`. Without the annotation the night limit is zero.

## Node images

A node image is the disk a new machine starts from. On clusters where TCR builds the nodes, such as kubeadm clusters on AWS, Karpenter nodes start from a TCR node image that already contains the operating system updates and Kubernetes software. A new node only needs to join the cluster, so it is ready about 1 minute sooner than a node built from a plain operating system.

- Images are built from the cloud provider's latest Ubuntu release, so every build includes the latest security updates.
- A new image is built every week. Each build checks that the Kubernetes software is installed before the image is published.
- The four most recent images are kept; older images are deleted.
- When a new image is published, Karpenter replaces nodes running an older one gradually, within each node pool's disruption budget.

On managed clusters (EKS, AKS, OKE, GKE), nodes use the cloud provider's own node images.

## Managing nodes in the dashboard

The Nodes section of the TCR dashboard shows every node, node group and node pool in each cluster, and lets you act on them. Managing nodes requires the platform super administrator role.

### Nodes

The **Nodes** page lists every node in the selected cluster with its status (Ready, NotReady or Cordoned), capacity, and whether it is a spot or on-demand machine. Nodes that need attention are highlighted.

<Screenshot name="nodes" alt="Every node, with what its pods request and use" />

Selecting a node opens its detail page:

| Panel | Shows |
| --- | --- |
| Resources | CPU requested and used; memory requested, used and limited; disk |
| Pods | The pods running on the node |
| Conditions | Kubernetes health checks for the node, such as memory or disk pressure |
| Events | Recent events for the node and warnings for its pods |
| Timeline | Every cordon, drain, Karpenter event and autopilot action on the node, with who made it and why |
| Labels, Taints, System | The node's labels, placement restrictions, operating system and software versions |

### Node actions

<Screenshot name="node-drain" alt="The drain plan, shown before anything is evicted" />

| Action | What it does |
| --- | --- |
| Cordon | Stops new pods being placed on the node. Pods already on it keep running. An optional reason is recorded. |
| Uncordon | Allows new pods on the node again. |
| Drain | Cordons the node and moves all its pods to other nodes. |

Before a drain starts, a preview lists the pods that will move and any reason the drain is blocked. Drain options:

- **Reason.** Recorded with the drain.
- **Replace first.** Adds a node and waits up to 5 minutes for it to be ready before moving pods, so capacity does not drop.
- **Eviction timeout.** How long to wait for pods to move: 5 minutes by default, up to 15.
- **Force.** Overrides a block (see [Safeguards and limits](#safeguards-and-limits)). Requires a reason of at least 10 characters.

To confirm a drain, you type the node's name.

### Node groups

The **Node Groups** page lists each cloud node group with its minimum, desired and maximum size, its running machines, and recent scaling activity. It shows what else manages the group: the cluster autoscaler, Terraform, or neither.

<Screenshot name="node-groups" alt="Node groups and their limits" />

You can change a group's minimum, desired and maximum size. Before the change is applied, the page warns when:

- machines will be terminated and the cloud provider chooses which (drain specific nodes first to control this);
- the cluster autoscaler manages the group and will adjust desired size to match demand;
- Terraform manages the group and the next infrastructure update would reset the change.

Groups that must not be resized, such as database groups, are read-only.

### Node pools

The **Node Pools** page shows each Karpenter node pool with:

- its profile, the machine types it may create, its CPU and memory limits, its disruption budgets and maintenance windows;
- the nodes it runs, with machine type, spot or on-demand, and price;
- its node classes and the cloud provider;
- spot market prices, savings and interruption signals.

<Screenshot name="node-pools" alt="Node pools" />

From this page you can create a node pool from a profile, edit or delete a pool, and install Karpenter on a cluster that does not have it. Changes to pools deployed from Git are opened as pull requests.

## Safeguards and limits

Every automatic and manual action is bounded by the rules below. Values shown are the defaults.

### Access and audit

- Managing nodes, node groups and node pools requires the super administrator role.
- Every action, manual or automatic, is recorded with the person or service that made it, the reason, and the result.

### Autopilot

| Safeguard | Rule |
| --- | --- |
| Scope | Acts on worker nodes only. Control plane and dedicated nodes are never evacuated or replaced. |
| Cluster-wide problems | If more than 20% of a cluster's worker nodes are unresponsive at the same time, the cause is likely the network or Kubernetes itself, and no node is evacuated or replaced. One node may always be acted on. |
| Repair rate | At most one node repair per cluster every 10 minutes. A failed repair is retried after 10 minutes. |
| Stateful applications | Evacuation restarts only Deployment pods. Stateful applications are never restarted on a second node while the first may still be running them. |
| Memory relief rate | At most 3 pods moved per node every 10 minutes. Application disruption budgets are respected. |
| System namespaces | Pods in `kube-system`, `kube-public`, `kube-node-lease`, `flux-system`, `sealed-secrets` and `database` are never moved for memory relief. |

### Drains

| Safeguard | Rule |
| --- | --- |
| One at a time | One drain per cluster at a time. |
| Rate | At most 3 drains started per cluster per hour. |
| Confirmation | The node's name must be typed to confirm. |
| Blocked unless forced | Control plane nodes; dedicated nodes; the last schedulable worker; any drain that would leave fewer than 2 schedulable workers. |
| Forced drains | Require a reason of at least 10 characters, which is recorded. |
| Interrupted drains | If nodes manager restarts during a drain, the drain is marked interrupted and the node stays cordoned. |

### Node groups

| Safeguard | Rule |
| --- | --- |
| Size ceiling | No group's maximum size can be set above 10 nodes, so a typing error cannot start a large number of machines. |
| Valid sizes | Minimum cannot be negative or above maximum; desired must be between minimum and maximum. |
| Protected groups | Groups running dedicated nodes cannot be resized or have machines replaced. |
| Owned limits | When another system owns a group's minimum and maximum, such as scheduled shutdown, those values cannot be changed here. |

### Karpenter

| Safeguard | Rule |
| --- | --- |
| Pool limits | A node pool never grows beyond its CPU and memory limit. |
| Disruption budgets | A node pool removes or replaces at most its budgeted number of nodes at a time. |
| Maintenance windows | Consolidation happens only inside the pool's window, when one is set. |
| Validation | Generated and edited node pools and node classes are validated against the cloud provider's schema before they are applied. |
| Git-managed objects | Objects deployed from Git are changed only through pull requests. |

### Scheduled shutdown

- The morning start reverses only changes made by the evening stop. Anything paused by hand stays paused.
- At a full stop, machines are terminated only if they carry both the cluster's tag and a Karpenter node pool tag.

## Frequently asked questions

**Why is my pod pending?**
No node has enough free CPU or memory for its resource request, or the pod requires a node type no pool provides. If the pod matches a Karpenter node pool, a node is added within about 2 minutes unless the pool is at its limit. The pod's page shows the reason.

**Will the autopilot ever take down a database?**
No. Evacuation restarts only Deployment pods, memory relief skips the database namespace, and database nodes are protected from repair, drains (unless forced) and resizing.

**What happens if several nodes fail at once?**
If more than 20% of a cluster's worker nodes are unresponsive, the autopilot does not act, because the cause is likely shared (network or Kubernetes itself) and replacing nodes would not help.

**Why didn't an underused node get removed?**
A pod's disruption budget does not allow it to move, a pod is marked do-not-disrupt, a pod has nowhere else to run, the pool's disruption budget is in use, or its maintenance window is closed. The node's page shows which.

**Why does a node pool change open a pull request?**
The pool is deployed from Git. A direct change would be undone by the next sync, so the change is made in the repository instead.

**Do spot machines make my applications less reliable?**
A spot machine can be reclaimed at short notice. Karpenter starts a replacement and moves pods when it receives the notice. Applications that run several copies are not affected. Applications that cannot tolerate a restart use an on-demand pool, such as the Web or Stateful profile.

**How do I keep some capacity overnight?**
Add the application to the scheduled shutdown keep list, and give the node pool a night limit with the `kubeopera.io/night-limits` annotation.

**How are nodes kept up to date?**
Karpenter replaces each node after its maximum age, and replaces nodes running an older image when a new one is published.

## REST API

All routes are under `/api/v1` and need a bearer token. Node, node group and Karpenter routes require a super administrator. `{cluster}` is a registered cluster's ID, or `host` for the cluster nodes-manager runs in.

### Nodes, drains and node groups

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/clusters` | Clusters nodes-manager can reach. |
| `GET` | `/clusters/{cluster}/nodes` | Nodes with status, capacity and pod counts. |
| `GET` | `/clusters/{cluster}/nodes/{node}` | Node detail. |
| `GET` | `/clusters/{cluster}/nodes/{node}/pods` | Pods on the node. |
| `GET` | `/clusters/{cluster}/nodes/{node}/events` | Recent events for the node and its pods. |
| `GET` | `/clusters/{cluster}/nodes/{node}/actions` | Recorded actions on the node. |
| `POST` | `/clusters/{cluster}/nodes/{node}/cordon` | Cordon the node. |
| `POST` | `/clusters/{cluster}/nodes/{node}/uncordon` | Uncordon the node. |
| `GET` | `/clusters/{cluster}/nodes/{node}/drain/preview` | Pods that would move and any reason the drain needs force. |
| `POST` | `/clusters/{cluster}/nodes/{node}/drain` | Start a drain. |
| `GET` | `/clusters/{cluster}/drains/current` | The drain running on the cluster, if any. |
| `GET` | `/clusters/{cluster}/drains/{drainId}` | A drain's progress and result. |
| `GET` | `/clusters/{cluster}/autopilot` | Whether the autopilot runs on this cluster, and its settings. |
| `GET` | `/clusters/{cluster}/nodegroups` | Node groups with sizes and machines. |
| `GET` | `/clusters/{cluster}/nodegroups/{group}` | Node group detail. |
| `PATCH` | `/clusters/{cluster}/nodegroups/{group}` | Change minimum, desired or maximum size. |

### Karpenter

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/karpenter/clusters` | Every cluster with its Karpenter status and node class kinds. |
| `GET` · `POST` | `/karpenter/clusters/{cluster}/nodepools` | List or create node pools. |
| `GET` · `PUT` · `DELETE` | `/karpenter/clusters/{cluster}/nodepools/{name}` | Node pool detail, update, delete. |
| `GET` | `/karpenter/clusters/{cluster}/nodepools/{name}/nodeclaims` | Node claims in a pool. |
| `GET` | `/karpenter/clusters/{cluster}/nodeclaims` | Node claims in the cluster. |
| `DELETE` | `/karpenter/clusters/{cluster}/nodeclaims/{name}` | Drain and replace one node. |
| `GET` · `POST` | `/karpenter/clusters/{cluster}/nodeclasses` | List or create node classes. |
| `GET` · `PUT` · `DELETE` | `/karpenter/clusters/{cluster}/nodeclasses/{kind}/{name}` | Node class detail, update, delete. |

### Placement, consolidation and spot

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/workloads/placement` | Every workload's node, class, score and rationale. |
| `GET` | `/decisions` | Placement decisions with scores and rationale. |
| `GET` | `/optimize/plan` | Consolidation plan with savings and disruption budget impact. |
| `GET` | `/spot/market` | Spot prices and interruption data (`?region=`). |
| `GET` | `/healthz` | Health check (not under `/api/v1`). |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `APP_PORT` | `8115` | HTTP port. |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `RABBITMQ_URL` | — | RabbitMQ connection. |
| `AUTH_JWT_ACCESS_SECRET` | — | Validates bearer tokens. |
| `AWS_REGION` | — | Region for node groups and spot pricing. |
| `KUBEOPERA_API_BASE_URL` | — | kubeopera-api, for the cluster registry. Unset: only the host cluster is managed. |
| `KUBEOPERA_API_INTERNAL_KEY` | — | Key for kubeopera-api's internal cluster registry endpoint. |
| `CLUSTER_SECRETS_NAMESPACE` | `kubeopera-system` | Where registered clusters' kubeconfig Secrets live. |
| `NODEGROUP_CLUSTER_TAG` | — | Cluster name used to find the host cluster's node groups. |
| `NODEGROUP_MAX_CEILING` | `10` | Largest maximum size a node group change may set. |
| `DRAIN_MIN_SCHEDULABLE` | `2` | Schedulable workers that must remain after a drain without force. |
| `DRAIN_MAX_PER_HOUR` | `3` | Drains started per cluster per hour. |
| `AUTO_UNCORDON_ENABLED` | `true` | Repair stale spot-rebalance cordons. |
| `AUTO_UNCORDON_GRACE_PERIOD_MINUTES` | `15` | How long a node must stay cordoned before it is uncordoned. |
| `AUTOPILOT_ENABLED` | `true` | Turns the whole autopilot on or off. |
| `AUTOPILOT_INTERVAL` | `30s` | Time between autopilot checks. |
| `AUTOPILOT_EVACUATE_ENABLED` | `true` | Workload evacuation. |
| `AUTOPILOT_EVACUATE_AFTER` | `1m` | `NotReady` time before evacuation. |
| `AUTOPILOT_REPAIR_ENABLED` | `true` | Node repair. |
| `AUTOPILOT_REPAIR_AFTER` | `3m` | `NotReady` time before repair. |
| `AUTOPILOT_REPAIR_EVERY` | `10m` | Minimum time between repairs per cluster, and before retrying a failed repair. |
| `AUTOPILOT_DEFER_TO_KARPENTER` | `false` | Leave repair of Karpenter nodes to Karpenter's own repair. |
| `AUTOPILOT_RELIEF_ENABLED` | `true` | Memory pressure relief. |
| `AUTOPILOT_MEMORY_HIGH` | `0.90` | Memory use that triggers relief, as a fraction of capacity. |
| `AUTOPILOT_MEMORY_TARGET` | `0.80` | Memory use relief aims for. |
| `AUTOPILOT_MEMORY_LOW` | `0.75` | Memory use below which the node is released. |
| `AUTOPILOT_EVICTIONS_PER_NODE` | `3` | Pods moved per node in each 10-minute window. |

## Glossary

| Term | Meaning |
| --- | --- |
| Annotation | A label with a value, attached to a Kubernetes object to carry settings. |
| Autopilot | The nodes manager component that evacuates, repairs and relieves nodes automatically. |
| Cluster autoscaler | The standard Kubernetes tool that resizes node groups to match pending pods. |
| Consolidation | Karpenter removing empty or underused nodes, or replacing them with cheaper ones. |
| Control plane | The nodes that run Kubernetes itself. Never changed by nodes manager. |
| Cordon | Marking a node so no new pods are placed on it. |
| DaemonSet | A pod that runs on every node, usually for system functions such as networking or logging. |
| Dedicated node | A node reserved for one workload, such as a database. Protected from automatic actions. |
| Deployment | The usual way to run a stateless application in Kubernetes: a set number of interchangeable copies. |
| Disruption budget | A limit on how many copies of an application, or how many nodes in a pool, may be stopped at once. |
| Drain | Cordoning a node and moving all its pods to other nodes. |
| Drift | Karpenter detecting that a node no longer matches its pool or image, and replacing it. |
| Evacuation | The autopilot restarting pods from an unresponsive node on healthy nodes. |
| Flux | The tool that deploys cluster configuration from Git and keeps it in sync. |
| Karpenter | Open-source software that adds and removes nodes in response to demand. |
| Maintenance window | The hours in which a node pool may remove or replace nodes. |
| Node | A virtual machine in a cluster. |
| Node claim | Karpenter's record of one node it requested. |
| Node class | Cloud-specific settings for a node pool's machines. |
| Node group | A fixed group of machines managed by the cloud provider. |
| Node image | The disk a new machine starts from. |
| Node pool | Karpenter's rules for which nodes may be created and removed. |
| NotReady | The status of a node that has stopped responding to Kubernetes. |
| On-demand | Cloud capacity at the standard price, never reclaimed. |
| Pending | The status of a pod that no node has room for. |
| Pod | One running copy of an application. |
| Profile | A named set of node pool settings for a kind of workload, such as Web or Batch. |
| Resource request | The CPU and memory a pod declares it needs. |
| Rightsizing | Setting resource requests to match actual use. |
| Scheduled shutdown | Stopping non-essential applications and nodes outside working hours. |
| Spot | Spare cloud capacity at a lower price, which can be reclaimed at short notice. |
| StatefulSet | The Kubernetes way to run applications that keep data, such as databases. |
| Super administrator | The TCR role allowed to manage nodes. |
| Taint | A restriction on a node that keeps pods off unless they explicitly accept it. |
| Worker node | A node that runs applications. |
