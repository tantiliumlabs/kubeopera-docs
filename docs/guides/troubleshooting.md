---
sidebar_position: 10
description: Diagnose and fix common problems with installation, apps, the dashboard, the AI pipeline and clusters.
---

# Troubleshooting Guide

Problems are grouped by symptom, each with what to check and how to fix it.

:::tip Start here
These commands narrow down most problems:

```bash
flux get kustomizations                     # is Git applied?
kubectl get pods -n kubeopera-core          # is everything running?
kubectl logs deploy/<service> -n kubeopera-core --tail=100
```

The AI Chat (*"what's wrong with the analysis agent?"*) checks health, logs and recent events.
:::

## Installation and upgrades

### A Flux Kustomization stays not-ready

**Check:** `flux get kustomizations`. The message says why.

- **"dependency not ready"**: a dependency has not finished. Fix the first failing Kustomization in the chain.
- **"failed to decrypt"** on a sealed secret: the secret was sealed for a different cluster. Re-seal it with this cluster's key (`kubeseal --fetch-cert`).
- **Certificate or ingress errors**: check the next section.

### The dashboard address does not load, or has a certificate error

**Check:**

```bash
kubectl get certificate -A          # READY should be True
kubectl describe certificate <name> -n kubeopera-core
kubectl get ingress -n kubeopera-core
```

- A certificate stuck not-ready usually means the DNS-01 challenge cannot complete: check that external-dns and cert-manager have permission to update your DNS zone.
- If DNS for your domain does not yet point at the ingress load balancer, use `kubectl port-forward` to reach the dashboard.

### A service keeps restarting after an upgrade

**Check** its logs for a startup error. Services stop at startup on missing required configuration or a failed database migration, and log which. Fix the setting in the service's overlay, or see the migration error for the table or column involved.

## Signing in

### "Invalid credentials" for a user who is sure of their password

- They may be required to sign in with SSO. Check **Settings → Single Sign-On** for their organization.
- Too many failed attempts temporarily lock sign-in; wait for the lock to expire or reset the password.

### Sign-in succeeds but pages show "unauthorized"

The user's role does not include the permission the page needs. Check their roles in **Settings → Users**. For tenant users, confirm they belong to the right tenant.

## Apps and deployments

### An app is stuck in "Syncing"

**Check** the app's **Events** tab, then its GitOps status:

- A validation error in the generated manifests appears as a Flux error on the app. Fix the configuration and redeploy.
- If the CloudSpace is not `Ready`, fix that first (see below).

### An app is stuck in "Starting"

The pods are not becoming ready. Open the app's **Pods** and **Logs** tabs:

- **ImagePullBackOff**: the image name is wrong, or it's private and needs registry credentials.
- **CrashLoopBackOff**: the app is failing at startup; its logs say why.
- **Pending**: the pod's explanation in the **Pods** tab gives the reason, such as an exhausted CloudSpace quota, a node pool at its limit, or a requirement no node pool can meet.
- **Running but not ready**: check the app's port matches what it listens on, and its readiness path.

### An app is ready but "View live app" never appears

Tantilium CloudRunner (TCR) is waiting for the app to answer over HTTPS. On a first deploy, certificate issuance takes a few minutes. If it takes longer, check the app's certificate in its **Events** tab, and that the app responds on its configured port.

### A manual `kubectl edit` keeps being reverted

Git is the source of truth, and Flux reverts manual changes. Make the change in the dashboard or in Git.

## CloudSpaces

### A CloudSpace is stuck in "Provisioning" or shows "Failed"

**Check** the reason on the CloudSpace page, or:

```bash
kubectl get tenant -n kubeopera-system
kubectl describe tenant <name> -n kubeopera-system
```

Provisioning retries automatically. Common causes are the host cluster running out of capacity, or a temporary failure pulling the vCluster chart. Once resolved, select **Retry** or wait for the next automatic retry.

## Dashboard

### A page shows no data

- Check the **cluster/CloudSpace selector** in the top bar.
- For latency, network and error charts, your apps need to expose Prometheus metrics. See [Monitoring your applications](./monitoring.md#monitoring-your-applications).
- If one service's data is missing everywhere, check that service is running.

### A newly added integration cannot reach its service

The dashboard calls only allowlisted service hostnames. For a service under a custom hostname, add it to `ALLOWED_UPSTREAM_HOSTS` (see [Configuration](./configuration.md#service-urls)).

## The AI pipeline

### No recommendations or agent runs are appearing

- Check that an AI provider key is configured (**Settings → AI Provider Key**) and the tenant has not reached its quota. The Recommendations page says if generation is paused.
- Check the pipeline's status on `/agents`. Every agent should be healthy.
- Recommendations appear only when an insight passes the risk threshold; a quiet cluster produces few.

### The same automatic action keeps happening

TCR adjusts from outcomes: if an action does not help, feedback raises the threshold and the action becomes less likely. To stop it immediately, change the cluster's [decision rules](../agentic-ai/analysis-agent.md#decisions) so the action requires approval.

### Events are published but a consumer never receives them

RabbitMQ topic exchanges route by routing key. Check the **Message bus** dashboard in Grafana for unroutable messages, and compare the publisher's routing key with the consumer's binding pattern.

## Nodes and clusters

### A node is Ready but `SchedulingDisabled`

The node was cordoned by a person, an automated action, or the node health autopilot. Open the node in **Nodes**: its action history shows who cordoned it and why. [nodes-manager](../services/nodes-manager.md) removes stale cordons, such as one left by a spot interruption warning that passed, and leaves cordons set by people and actions in place.

### A pod stays Pending and no node is added

Open the pod in **Nodes → Explanations**. It shows why no existing node fits and why no new node was provisioned, for example a node pool limit, a scheduled shutdown limit, or a requirement no node pool can meet. See [nodes-manager: Explanations](../services/nodes-manager.md#explanations).

### A cluster is stuck in a setup phase

Open the cluster's card for the current phase and message, or:

```bash
kubectl describe hostcluster <cluster-id> -n kubeopera-system
kubectl logs -n kubeopera-provisioning job/provision-<cluster-id>   # for Create New
```

See [Clusters: the phases](../platform/clusters.md#the-phases) for what each phase does.

## Still stuck?

- Search [GitHub Discussions](https://github.com/tantiliumlabs/cloudrunner/discussions) or ask a question.
- Open an issue on [GitHub](https://github.com/tantiliumlabs/cloudrunner/issues) with the output of the "start here" commands.
- Customers can open a ticket from **Support** in the dashboard.
