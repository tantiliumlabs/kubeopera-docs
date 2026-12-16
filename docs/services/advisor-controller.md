---
sidebar_position: 17
description: advisor-controller runs a dedicated App Advisor in every tenant's vCluster.
---

# Advisor Controller

**Component:** `advisor-controller` (Kubernetes operator)

advisor-controller runs a dedicated [App Advisor](./app-advisor-srv.md) for every tenant. It runs in the host cluster and reconciles `AdvisorAgent` resources, deploying and managing an `app-advisor-srv` instance inside each tenant's vCluster.

One advisor per tenant, rather than one shared multi-tenant service, keeps each tenant's data, advice and scaling separate. tenant-controller uses the same pattern for CloudSpaces.

## The AdvisorAgent resource

[tenant-controller](./tenant-controller.md) creates an `AdvisorAgent` for each vCluster when it's provisioned:

```yaml
apiVersion: kubeopera.io/v1alpha1
kind: AdvisorAgent
metadata:
  name: alice-default
  namespace: kubeopera-system
spec:
  tenantCRName: alice-default     # the vCluster to deploy into
  tenantID: b1f0…
  image: ghcr.io/tantiliumlabs/cloudrunner/app-advisor-srv:1.8.0
  discoveryInterval: 10m
status:
  phase: Ready                    # Pending | Deploying | Ready | Failed
  version: 1.8.0
```

## What happens on reconcile

1. Resolve the target vCluster from the tenant's kubeconfig Secret.
2. Set the phase to `Deploying`.
3. Create or update the `app-advisor-srv` Deployment, Service, ServiceAccount and configuration inside the vCluster, with the tenant's ID and credentials.
4. Wait for it to become ready, then set the phase to `Ready`.

To upgrade every tenant's advisor, change the image version; the controller rolls it out to each vCluster. Deleting a tenant removes its `AdvisorAgent`, and the controller removes the advisor.

## Operational endpoints

| Purpose | Address |
| --- | --- |
| Metrics | `:8080` |
| Health and readiness probes | `:8081` |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `ADVISOR_IMAGE` | — | Default app-advisor-srv image for new advisors. |
| `KUBECONFIG` | in-cluster | Kubeconfig for local development. |
