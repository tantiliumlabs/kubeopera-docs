---
sidebar_position: 9
description: "How Tantilium CloudRunner isolates tenants: roles, CloudSpaces, data scoping and onboarding."
---

import { StepFlow, TreeMap } from "@site/src/components/diagrams/Pictorial";

# Multi-Tenancy

Tantilium CloudRunner (TCR) is multi-tenant. One or more **host clusters** run the platform, and each customer (a **tenant**) has isolated environments called **CloudSpaces**. Each CloudSpace is backed by a [vCluster](https://www.vcluster.com/): a complete Kubernetes control plane running inside the host cluster.

This page describes how tenants are separated at each layer, and what happens when a new customer signs up.

## Roles

Every user has one of two roles. The role is carried in the user's token and determines what they can see and do.

<Screenshot name="tenant-detail" alt="A tenant's users and CloudSpaces" />

| | Platform administrator (`super_admin`) | Tenant user (`customer`) |
| --- | --- | --- |
| **Scope** | The whole platform: host clusters, all tenants, platform services. | Their own tenant's CloudSpaces and apps. |
| **Dashboard** | Cluster monitoring, nodes, incidents, pipelines, analytics, security. | CloudSpaces, app health, pipelines, monitoring and AI advice. |
| **AI Chat** | Every tool across the platform. | Tools scoped to their own tenant: app profiles, advice, live metrics, cost and incidents for their apps. |
| **Assigned** | Created at installation or granted by another administrator. | Given to every new sign-up. |
| **Home page** | `/dashboard` | `/home` |

Within a tenant, [role-based access control](../guides/security.md#role-based-access-control) gives team members finer-grained permissions.

## CloudSpaces

A CloudSpace is a vCluster in its own host namespace (`vcluster-<name>`). It has its own API server, etcd and scheduler, while sharing the host cluster's worker nodes.

<Screenshot name="environments" alt="Every tenant's environments in one list" />

<TreeMap title="What runs on a host cluster" subtitle="Platform namespaces, then one isolated vCluster namespace per CloudSpace." source={`
Host cluster
├── kubeopera-system/           ← platform controllers (tenant-controller, …)
├── kubeopera-core/             ← platform services (kubeopera-api, auth-service, …)
├── vcluster-alice-default/     ← Alice's CloudSpace
│   ├── vCluster control plane
│   ├── Alice's app advisor
│   └── Alice's apps
└── vcluster-bob-default/       ← Bob's CloudSpace, isolated from Alice's
    ├── vCluster control plane
    ├── Bob's app advisor
    └── Bob's apps
`} />

Every new tenant gets a default CloudSpace and can create more, for example separate staging and production spaces. See [CloudSpaces](./cloudspaces.md).

## How isolation works

| Layer | How tenants are isolated |
| --- | --- |
| Kubernetes | Each CloudSpace is a separate control plane. A tenant's Pods, Services, Secrets and Ingresses exist only in their own vCluster, and each vCluster runs in its own host namespace. |
| Network | Network policies block traffic between CloudSpaces. Tenant pods cannot reach the cloud provider's instance metadata service or the platform namespaces. |
| Compute | Workloads run on shared host nodes. Every CloudSpace has a CPU and memory quota covering its control plane and its workloads. |
| Images | Each tenant has an isolated area of the built-in registry. |
| Data | Tenant-owned records carry a `tenant_id`. Every query is filtered by the tenant in the caller's token, never by an ID the client sends. |
| API | Authentication middleware reads `tenant_id` and `user_type` from the token and scopes every request. |
| AI | The chat's tools are filtered by role, each tool checks that the requested resource belongs to the caller's tenant, and each CloudSpace runs its own [App Advisor](../services/app-advisor-srv.md). |

### Token claims

auth-service adds two claims to every token:

| Claim | Value |
| --- | --- |
| `user_type` | `super_admin` or `customer`, derived from the user's roles at sign-in. |
| `tenant_id` | The tenant's ID. Empty for platform administrators. |

## Onboarding a new tenant

When a user signs up and verifies their email, TCR provisions their tenant:

<StepFlow
  title="Onboarding a tenant"
  sections={[{
    trigger: "Dashboard → POST /api/kubeopera/onboarding/provision",
    steps: [
      { title: "kubeopera-api creates the CloudSpace record", detail: <>Its status is <code>provisioning</code>, and it becomes the user's default CloudSpace.</> },
      { title: "kubeopera-api creates a Tenant resource in the host cluster" },
      {
        title: "tenant-controller reconciles the Tenant",
        chain: ["Pending", "Provisioning", "InstallingFlux", "Ready"],
        items: [
          "installs the vCluster and waits for it to become ready",
          <>stores its kubeconfig as <code>kubeopera-system/tenant-&lt;id&gt;-kubeconfig</code></>,
          "installs Flux and the tenant's App Advisor inside the vCluster",
          "applies the tenant's quotas",
          "marks the CloudSpace active",
        ],
      },
      { title: <>The user's next token carries <code>tenant_id</code></>, detail: <>They land on <code>/home</code>.</> },
    ],
  }]}
/>

<Screenshot name="tenants" alt="The Tenants page" />

### What the new user sees

The `/onboarding` page shows three steps:

1. **Setting up your space**: provisioning starts automatically.
2. **Your space is ready**: the CloudSpace name is shown when provisioning completes.
3. **Get started**: the user is taken to `/home`.

<Screenshot name="home" alt="A tenant user's home page" />

The user can use the dashboard while provisioning finishes; the CloudSpace's status on `/cloudspaces` changes from *provisioning* to *active*.

## When provisioning fails

If provisioning fails, for example on a network error or an install timeout, the Tenant's phase becomes `Failed` and the reason is shown on the CloudSpace. tenant-controller retries with backoff. Administrators can retry immediately from **Settings → Tenants → Retry provisioning**, or with kubectl:

```bash
kubectl patch tenant alice-default \
  --type merge \
  -p '{"status":{"phase":"Pending"}}' \
  -n kubeopera-system
```

## Next steps

- **[CloudSpaces](./cloudspaces.md)**: create, size, access and delete CloudSpaces.
- **[tenant-controller](../services/tenant-controller.md)**: how Tenant resources are reconciled.
- **[Onboarding a customer](../tutorials/customer-onboarding.md)**: a step-by-step tutorial.
