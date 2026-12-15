---
sidebar_position: 5
description: build-service turns a Git repository into a container image with Kaniko, and rebuilds automatically on push.
---

# Build Service

**Service:** `build-service` · **Port:** 8098

build-service turns a **Git repository into a container image** and powers deploy-from-Git. Given a repository, branch and Dockerfile path, it builds and pushes an image, which then follows the same deployment path as any other image. build-service only builds images; it does not run apps.

## How a build runs

<Screenshot name="pipeline-run" alt="A build's stages on the Pipelines page" />

1. **A Kaniko Job starts** in the host cluster's dedicated `kubeopera-builds` namespace. Builds run centrally, so tenant vClusters do not need permission to run privileged build pods, and build capacity is managed in one place.
2. **The repository is cloned**, using a short-lived token for private repositories (or the stored credential of a [build configuration](#build-on-push)).
3. **Kaniko builds the image** from your Dockerfile and build context, without needing a Docker daemon.
4. **The image is pushed** to your tenant's area of Tantilium CloudRunner's built-in registry: `registry.<domain>/tenant-<tenant_id>/<app_id>:<commit-sha>`.
5. **The build hands off** the image reference for deployment.

Each tenant has its own registry credentials, issued by [auth-service](./auth-service.md#registry-tokens), which reach only that tenant's images. A tenant's build cannot read or overwrite another tenant's images.

:::note Kaniko
Kaniko builds standard Dockerfiles inside Kubernetes without privileged access to a container runtime, and is lighter than a full pipeline engine for clone, build and push.
:::

## Build on push

A **build configuration** links a repository and branch to an app. Every push to that branch builds a new image and, optionally, redeploys the app.

1. Create a build configuration (the Deploy wizard creates one for you when you deploy from GitHub).
2. Add the webhook URL and secret it gives you to your repository (trigger: **push**).
3. Push. A build starts, and the result appears in the app's history and in [Pipelines](../platform/pipelines.md).

Incoming webhooks are verified with the provider's signature (`X-Hub-Signature-256` for GitHub, `X-Gitlab-Token` for GitLab). A push to a branch with no build configuration is ignored. You can also start a build from a configuration at any time with **Build now**.

## Progress reporting

Builds report into their [pipeline](../platform/pipelines.md) from the server, with `clone` and `build-and-push` stages timed from the build pod itself. Closing the browser does not affect a running build or its report.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/builds` | Start a build. |
| `GET` | `/api/v1/builds` | List builds. |
| `GET` | `/api/v1/builds/{id}` | Build status. |
| `GET` | `/api/v1/builds/{id}/logs` | Build logs (streamed while running). |
| `POST` · `GET` | `/api/v1/build-configs` | Create or list build configurations. |
| `DELETE` | `/api/v1/build-configs/{id}` | Remove a build configuration. |
| `POST` | `/api/v1/build-configs/{id}/trigger` | Build now. |
| `POST` | `/webhook/github` · `/webhook/gitlab` | Inbound push webhooks (signature-verified). |
| `GET` | `/healthz` | Health check. |

Users reach these routes through [kubeopera-api](./kubeopera-api.md#pipelines-and-builds), which scopes every call to the caller's tenant.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `BUILD_NAMESPACE` | `kubeopera-builds` | Namespace for build Jobs. |
| `KANIKO_IMAGE` | `gcr.io/kaniko-project/executor:latest` | Kaniko executor image. |
| `REGISTRY_HOST` | — | The built-in registry's address. |
| `BUILD_TIMEOUT` | `30m` | Maximum duration of a build. |
| `CICD_GATEWAY_BASE_URL` | `http://cicd-gateway:8087` | Where build progress is reported. |
| `WEBHOOK_SECRET_KEY` | — | Key used to generate per-configuration webhook secrets. |
| `PORT` | `8098` | HTTP port. |
