---
sidebar_position: 2
description: How a Tantilium CloudRunner environment is structured, how to provision infrastructure for one, and how to manage it over time.
---

import { TreeMap } from "@site/src/components/diagrams/Pictorial";

# Setup Guide

This guide describes how a Tantilium CloudRunner (TCR) environment is structured and how to build one from bare infrastructure. To get TCR running quickly, follow the [Installation tutorial](../tutorials/installation.md) first.

## Tantilium CloudRunner is a GitOps system {#kubeopera-is-a-gitops-system}

A TCR environment is **a directory in Git**. It declares everything the environment runs, from cluster add-ons and databases to the message bus and every platform service, as Kubernetes manifests, and [Flux](https://fluxcd.io) continuously makes the cluster match it.

As a result:

- **Every change is a commit.** Upgrading a service, changing a setting or adding a replica is a pull request, reviewed and auditable.
- **Drift is corrected automatically.** A manual `kubectl edit` is reverted on Flux's next reconcile, so change Git instead.
- **Environments are reproducible.** Staging and production differ only where their directories say they do.

## How an environment is structured

Each environment lives under `fluxcd/clusters/<environment>/` in your GitOps repository. Flux reconciles the whole tree from one root `Kustomization`:

<TreeMap title="An environment directory" subtitle="What Flux reconciles for one environment." source={`
clusters/production/
├── flux-system/           Flux's own controllers
├── infrastructure/
│   ├── sources/           HelmRepository and GitRepository definitions
│   ├── networking/        cert-manager, ingress-nginx, external-dns
│   ├── storage/           StorageClasses
│   ├── monitoring/        kube-prometheus-stack, Grafana, Loki, Jaeger
│   ├── security/          Kyverno, Falco, Sealed Secrets
│   ├── messaging/         RabbitMQ
│   └── compute/           Karpenter, aws-node-termination-handler
├── cert-manager-config/   ClusterIssuers (applied after cert-manager's CRDs exist)
├── database/              PostgreSQL
└── apps/                  one Kustomization per TCR service
`} />

Each file in `apps/` points Flux at one service's overlay, for example:

```yaml
# apps/auth-service.yaml
  path: ./fluxcd/apps/auth-service/overlays/production
  sourceRef: {kind: GitRepository, name: flux-system}
```

Cluster add-ons are managed **the same way** as TCR's own services: as `HelmRelease` and `Kustomization` objects in this tree, reconciled on the same interval with the same drift correction. Only the few components Flux itself needs in order to run (networking, cloud integration and storage; see [Step 2](#2-bootstrap-the-nodes)) are installed before Flux.

### Services: base and overlays

Each service's manifests are split into:

- `base/`: what's identical in every environment;
- `overlays/<environment>/`: what differs (replicas, resources, hostnames and settings), applied as Kustomize patches.

Put environment differences in overlays, never in `base/`. See [Advanced configuration](./advanced-config.md#per-environment-overlays).

## Building an environment from scratch

With an existing Kubernetes cluster, skip to [Step 3](#3-install-flux). Otherwise, TCR's Terraform and bootstrap scripts build a kubeadm cluster on AWS.

### 1. Provision infrastructure

Terraform in `infrastructure/terraform/environments/<env>/` creates the network, a bastion host, control-plane and worker instances, and (optionally) a worker Auto Scaling Group, using the `vpc`, `security` and `compute` modules.

```bash
cd infrastructure/terraform/environments/<env>
./setup-terraform-backend.sh     # creates the S3 state bucket (safe to re-run)
terraform init
terraform apply -var-file=terraform.tfvars
```

:::tip
For a managed control plane, use the `eks` module instead of `compute`, or have TCR provision an EKS, AKS or GKE cluster from [Cluster Management](../platform/clusters.md#create-a-new-cluster).
:::

### 2. Bootstrap the nodes

Before Flux can run, nodes need a container runtime, pod networking, a cloud integration and storage. From the bastion, run:

```bash
./configure-nodes.sh      # OS, containerd and kubelet
./install-kubernetes.sh   # kubeadm, Calico, AWS Cloud Controller Manager, EBS CSI driver, Metrics Server
```

`install-kubernetes.sh` initializes the control plane with an explicit kubeadm configuration that sets `cloud-provider: external`, so nodes register correctly with the AWS Cloud Controller Manager.

Everything else, including ingress, is installed by Flux in the next steps.

### 3. Install Flux

Generate an environment directory (if not done already; see [Installation](../tutorials/installation.md#step-1-generate-your-environment)), then bootstrap Flux against it:

```bash
flux bootstrap github \
  --owner=<org> \
  --repository=gitops-iac \
  --path=fluxcd/clusters/<env> \
  --token-auth
```

To install Flux with Helm and configure it manually:

```bash
helm repo add fluxcd-community https://fluxcd-community.github.io/helm-charts
helm install flux-system fluxcd-community/flux2 -n flux-system --create-namespace

flux create source git flux-system \
  --url=https://github.com/<org>/gitops-iac --branch=main --namespace=flux-system
flux create kustomization flux-system \
  --source=GitRepository/flux-system --path="./fluxcd/clusters/<env>" \
  --prune=true --namespace=flux-system
```

### 4. Let Flux reconcile

Once the root `Kustomization` exists, Flux reconciles the rest in dependency order:

1. cert-manager, ingress-nginx and the other add-ons;
2. `cert-manager-config` applies the `ClusterIssuer`s;
3. PostgreSQL and RabbitMQ start;
4. every service under `apps/` deploys from its `overlays/<env>/` directory.

From then on, a committed change, whether a new image tag, a setting or a replica count, reaches the cluster on the next reconcile.

### 5. Create the first administrator

```bash
kubectl exec -n kubeopera-core deploy/authapi -- \
  kubeopera-admin create-super-admin --email you@example.com --username admin
```

The command prints a generated password, which must be changed at first sign-in. Run it again at any time to reset a lost administrator password.

Environments created from [Cluster Management](../platform/clusters.md) with an administrator email do this automatically.

## Secrets

Nothing sensitive is committed in plain text. Database passwords, signing keys and API keys are **[Sealed Secrets](https://github.com/bitnami-labs/sealed-secrets)**: encrypted for a specific cluster before they are committed, and decryptable only by that cluster's controller.

To add or change a secret:

```bash
kubectl create secret generic my-secret -n kubeopera-core \
  --from-literal=API_KEY=… --dry-run=client -o yaml \
  | kubeseal --format yaml > apps/my-service/overlays/<env>/my-secret.sealed.yaml
git add … && git commit -m "Rotate my-service API key" && git push
```

Credentials that users manage at runtime, such as AI provider keys, registry credentials and cloud credentials, are stored encrypted by auth-service instead. See [Configuration: where secrets live](./configuration.md#where-secrets-live).

## Creating more environments

Environment directories are generated, not hand-written. [Cluster Management](../platform/clusters.md)'s **Connect Existing** and **Create New** flows generate a cluster-specific environment from the reference environment:

- the infrastructure layer, with external-dns pointed at the new cluster's domain and region;
- a hostname for every service under the new domain, added as overlay patches;
- fresh PostgreSQL and RabbitMQ credentials and a registry pull secret, **sealed** before they touch Git.

The generator (`gitops-scaffolder`, driven by host-cluster-controller) runs in two passes: it first pushes the infrastructure layer and waits for Sealed Secrets to come up on the new cluster, then seals and pushes everything else. The result is committed to the platform's shared GitOps repository or to your own repository, as you choose when creating the cluster.

## Verifying an environment

<Screenshot name="dashboard" alt="The dashboard of a healthy environment" />

```bash
flux get kustomizations        # has Flux applied the latest commit?
flux get sources git           # can Flux reach the repository?
kubectl get pods -n kubeopera-core
kubectl logs deploy/<service> -n kubeopera-core
```

Check `flux get kustomizations` first when something looks wrong: it shows whether Flux has applied the expected commit, before you look at individual pods.

## The Helm alternative

The `cloudrunner` chart installs the platform core (the CRDs, kubeopera-api, auth-service and the controllers) without Flux:

```bash
helm install cloudrunner oci://ghcr.io/tantiliumlabs/cloudrunner/charts/cloudrunner \
  --namespace kubeopera-system --create-namespace -f my-values.yaml
```

The chart installs TCR's services, not cluster add-ons, so bring your own ingress controller and cert-manager if you expose it with `ingress.enabled`.

How the chart handles credentials:

- It generates a Secret, `<release>-secrets`, on first install and keeps its values on upgrade and uninstall. Set `secrets.existingSecret` to provide your own instead.
- A post-install Job creates the administrator from `admin.email` and `admin.username`.
- Images are pulled from `global.imageRegistry`, so TCR's images can be mirrored into your own registry. Release images are signed with cosign.

See [Installation: install with Helm](../tutorials/installation.md#install-with-helm) and the chart's [README](https://github.com/tantiliumlabs/cloudrunner/tree/main/charts/cloudrunner).

## Next steps

- **[Configuration](./configuration.md)**: configure services for your environment.
- **[Cluster Management](../platform/clusters.md)**: manage more clusters from the dashboard.
- **[Security](./security.md)**: authentication, authorization and hardening.
