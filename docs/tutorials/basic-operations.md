---
sidebar_position: 3
description: Deploy your first app, check on it, change it, scale it and roll it back.
---

# Deploy Your First App

This tutorial deploys a sample web app into your CloudSpace, then checks it, changes its configuration, scales it and rolls back a bad change.

**Time:** about 15 minutes · **You'll need:** a tenant account with a `Ready` CloudSpace (see [Customer onboarding](./customer-onboarding.md)).

The sample app is [podinfo](https://github.com/stefanprodan/podinfo), a small web app built for Kubernetes demos.

## Step 1: Open the Deploy Application wizard

<Screenshot name="new-app" alt="The wizard's first step" />

1. In the sidebar, open **Resources → Workloads**.
2. Make sure your CloudSpace is selected in the top bar.
3. Select **Deploy Application**.

## Step 2: Describe the app

Fill in the wizard:

| Field | Value |
| --- | --- |
| Name | `hello` |
| Source | **Container image**: `ghcr.io/stefanprodan/podinfo:6.7.0` |
| Port | `9898` |
| Resources | CPU `100m` / `250m`, memory `64Mi` / `128Mi` |
| Autoscaling | Off (scaled manually in Step 6) |
| TLS | On |

Select **Deploy**.

:::tip Deploying from source instead?
Choose **GitHub repository** as the source, pick your repository, and set the Dockerfile path. Tantilium CloudRunner (TCR) builds the image and creates a [pipeline](../platform/pipelines.md) you can follow. Everything else in this tutorial works the same way.
:::

## Step 3: Watch it go live

The wizard shows four stages:

1. **Creating**: your app's configuration is saved and manifests are generated and committed to Git.
2. **Syncing**: Flux in your vCluster applies them.
3. **Starting**: the pods start and become ready.
4. **Verifying**: TCR checks that your app answers over HTTPS.

When it's done, select **View live app**. Your app is at `https://hello-<your-cloudspace>.apps.kubeopera.io`, with a valid certificate. (The first deploy takes a few minutes, mostly for the certificate.)

## Step 4: Check on it

Open **Workloads → hello**. The page shows:

- **Status**: replicas ready, from the live state of your vCluster.
- **Pods**: each pod, its status and restarts.
- **Logs**: live logs from your pods. Try refreshing your app's page and watch requests appear.
- **Events**: what Kubernetes has done with your app.
- **Metrics and cost**: resource use and what the app costs.

<Screenshot name="app-detail" alt="The app's management page" />

## Step 5: Change the configuration

Set a custom message:

1. Select **Edit**.
2. Add an environment variable `PODINFO_UI_MESSAGE` = `Hello from TCR`.
3. Select **Save and deploy**.

The change goes through Git like the first deploy, creating a new **revision**. Reload your app and it shows your message.

## Step 6: Scale it

Select **Scale** and set replicas to `3`. Scaling, restarting and stopping apply immediately; the new pods appear within seconds.

## Step 7: Roll back a bad change

Introduce a deliberate error:

1. **Edit** the app and change the port to `8080` (podinfo does not listen there). **Save and deploy**.
2. The app becomes unhealthy on the Workloads page, and the AI Advisor flags it.
3. Open **Deployment History**. Every revision is listed with what changed.
4. Select the previous revision and choose **Roll back**.

<Screenshot name="deploys" alt="Deploy History records each change and rollback" />

TCR restores the previous configuration through Git. Your app is healthy again in seconds.

## Step 8: Clean up (optional)

Select **Delete** on the app and confirm. TCR removes its manifests from Git, and Flux removes every resource it created.

## What you learned

- Every app lives in your own vCluster and is delivered through Git.
- Configuration changes create revisions you can roll back to.
- Scale, restart and stop take effect immediately.
- Logs, events, metrics and cost are all in one place.

## Next steps

- **[Your first AI investigation](./ai-investigation.md)**: let an agent explain a problem.
- **[App Creation Flow](../platform/app-creation-flow.mdx)**: what happens behind each step.
- **[kubeopera-api](../services/kubeopera-api.md)**: do all of this through the API.
