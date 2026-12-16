---
sidebar_position: 1
description: Install Tantilium CloudRunner on a Kubernetes cluster with GitOps (Flux) or Helm, create the first administrator, and verify the installation.
---

# Installation

This tutorial installs Tantilium CloudRunner (TCR) on a Kubernetes cluster, signs in as the first administrator, and registers the cluster for monitoring.

**Time:** about 30 minutes · **You'll need:** a Kubernetes cluster and `kubectl` access to it.

## Choose an installation method

| Method | Best for | What it installs |
| --- | --- | --- |
| **Quickstart on kind** | Trying TCR on your laptop, with no cloud account. | The core platform in a local [kind](https://kind.sigs.k8s.io) cluster. |
| **Helm chart** | A cluster you already run. | The TCR CRDs, the API, authentication and the controllers, with a bundled or external PostgreSQL. |
| **GitOps with Flux** | Long-lived environments that you upgrade. | Everything, all declared in Git and continuously reconciled: cluster add-ons (ingress, certificates, storage, monitoring, policy), databases, message bus and every TCR service. |

All three install the same platform core. The source, images and chart are published from [github.com/tantiliumlabs/cloudrunner](https://github.com/tantiliumlabs/cloudrunner).

## Quickstart on kind

You need Docker, [kind](https://kind.sigs.k8s.io), `kubectl` and `helm`.

```bash
git clone https://github.com/tantiliumlabs/cloudrunner
cd cloudrunner
hack/quickstart.sh            # published images
# or: hack/quickstart.sh --build   to build the images from your checkout
```

The script creates a kind cluster named `cloudrunner`, installs the chart into `kubeopera-system`, and prints the administrator's password and the commands to sign in through the API. Delete everything with `hack/quickstart.sh --delete`.

## Install with Helm

The chart installs into an existing cluster. It must go in the `kubeopera-system` namespace, because the controllers expect it there.

```bash
helm install cloudrunner oci://ghcr.io/tantiliumlabs/cloudrunner/charts/cloudrunner \
  --namespace kubeopera-system --create-namespace \
  --set admin.email=you@example.com
```

With the defaults, the chart runs its own PostgreSQL and Redis, generates every credential on first install (and keeps them on upgrade), and a post-install Job creates the administrator. Read the administrator's password with:

```bash
kubectl -n kubeopera-system get secret cloudrunner-secrets \
  -o jsonpath='{.data.ADMIN_PASSWORD}' | base64 -d; echo
```

For production, point it at your own database and expose it through an Ingress:

```bash
helm upgrade --install cloudrunner oci://ghcr.io/tantiliumlabs/cloudrunner/charts/cloudrunner \
  --namespace kubeopera-system \
  --set global.imageTag=<release> \
  --set database.bundled.enabled=false,database.host=db.example.com,database.sslMode=require \
  --set database.passwordSecret=cloudrunner-db,database.passwordKey=password \
  --set ingress.enabled=true,ingress.className=nginx \
  --set ingress.apiHost=api.cloudrunner.example.com,ingress.authHost=auth.cloudrunner.example.com
```

The chart's [README](https://github.com/tantiliumlabs/cloudrunner/tree/main/charts/cloudrunner) lists every setting, including bringing your own Secret (`secrets.existingSecret`) and turning on GitOps delivery (`kubeoperaApi.fluxGitUrl`). The chart installs TCR's services, not cluster add-ons such as an ingress controller or cert-manager.

The rest of this tutorial follows the GitOps path.

## Prerequisites

- A Kubernetes cluster, version 1.29 or later, with at least **3 worker nodes of 4 vCPU / 16 GiB** each.
  Need a cluster? See [Setup: provision infrastructure](../guides/setup.md#1-provision-infrastructure).
- `kubectl`, `helm` (3.14+) and the `flux` CLI (2.3+) installed locally.
- A Git repository for your environment's configuration (GitHub or GitLab), and a token that can write to it.
- A domain you control, for the dashboard and application addresses.

## Step 1: Generate your environment

:::note
The environment template and its generator aren't published in the public repository yet. Until they are, use the [Helm chart](#install-with-helm).
:::

TCR provides an environment template. Generate a new environment directory for your cluster:

```bash
git clone https://github.com/tantiliumlabs/gitops-iac
cd gitops-iac
./tools/generate-gitops-env \
  --name my-env \
  --domain cloudrunner.example.com \
  --region eu-west-1
```

This creates `fluxcd/clusters/my-env/` containing:

- **infrastructure/**: cert-manager, ingress-nginx, external-dns, storage classes, monitoring, Kyverno, Falco and Sealed Secrets;
- **database/**: PostgreSQL;
- **apps/**: one entry per TCR service, with hostnames under your domain;
- freshly generated credentials, **sealed** so they are safe to commit.

Commit and push:

```bash
git add fluxcd/clusters/my-env
git commit -m "Add my-env environment"
git push
```

## Step 2: Install Flux and point it at your environment

```bash
flux bootstrap github \
  --owner=<your-org> \
  --repository=gitops-iac \
  --path=fluxcd/clusters/my-env \
  --token-auth
```

Flux installs its controllers and begins reconciling everything under `fluxcd/clusters/my-env`. Add-ons come up first, then PostgreSQL and RabbitMQ, then every TCR service.

:::tip Using GitLab?
Use `flux bootstrap gitlab` with the same flags. See the [Flux bootstrap documentation](https://fluxcd.io/flux/installation/bootstrap/) for other Git providers.
:::

## Step 3: Watch it come up

```bash
flux get kustomizations --watch
```

Wait until every Kustomization shows `Ready: True`, which usually takes 10–15 minutes. Then check the platform's pods:

```bash
kubectl get pods -n kubeopera-core
```

:::note
If a Kustomization stays not-ready, `flux get kustomizations` shows why. Most first-install issues are DNS or certificates; see [Troubleshooting](../guides/troubleshooting.md).
:::

## Step 4: Create the first administrator

Create your platform administrator account:

```bash
kubectl exec -n kubeopera-core deploy/authapi -- \
  kubeopera-admin create-super-admin \
  --email you@example.com \
  --username admin
```

The command prints a generated password. Store it securely; you must change it at first sign-in. You can run the same command later to reset a lost administrator password.

## Step 5: Sign in

Open `https://cloudrunner.example.com` (your domain from Step 1) and sign in with the administrator account.

<Screenshot name="sign-in" alt="The sign-in page" />

No DNS yet? Forward the dashboard to your machine instead:

```bash
kubectl port-forward -n kubeopera-core svc/kubeopera-frontend 3000:80
# open http://localhost:3000
```

## Step 6: Register this cluster

The Dashboard opens with a **Get Started** banner. Select it, then **Register This Cluster**. TCR discovers the cluster it runs on and starts collecting health, cost and telemetry. The Dashboard shows data within a minute.

<Screenshot name="clusters" alt="The registered cluster, marked Host" />

TCR is now installed.

## Next steps

- **[Your Dashboard](./first-dashboard.md)**: find your way around.
- **[Deploy your first app](./basic-operations.md)**: ship something.
- **[Setup Guide](../guides/setup.md)**: how an environment is structured, and managing more clusters.
- **[Configuration](../guides/configuration.md)**: tune services for your environment.
