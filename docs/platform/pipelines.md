---
sidebar_position: 4
description: Track CI/CD runs from GitHub, GitLab or any CI system, stage by stage.
---

# Pipelines

The Pipelines page (`/pipelines`) shows CI activity for your repositories from GitHub Actions, GitLab CI or any other CI system. Your CI reports to Tantilium CloudRunner (TCR), and TCR shows each run, stage by stage, next to the apps it deploys.

<Screenshot name="pipelines" alt="The CI/CD Pipelines page" />

Pipelines are private to your tenant. TCR identifies your tenant from your session; no other tenant can read or write your pipelines.

## How pipelines are created

- **Automatically**: when you deploy an app from a GitHub repository with the [Deploy Application wizard](./app-creation-flow.mdx), TCR registers a pipeline and build configuration for it, and the build reports its progress to that pipeline.
- **Manually**: with **Create Pipeline**, for any other repository.

## Create a pipeline

1. Open **Pipelines → Create Pipeline**.
2. Choose the provider (GitHub or GitLab) and enter the repository exactly as the provider names it: `owner/repo` for GitHub, `group/project` for GitLab. TCR uses this to match incoming webhooks to your pipeline.
3. Select **Create**.

The confirmation panel shows the following once:

- the **webhook URL** to add to your repository (`https://cicd.kubeopera.io/webhook/github` or `/webhook/gitlab`), with its **webhook secret**; and
- a **reporting token** your CI uses to report runs and stages.

:::warning
Copy the webhook secret and reporting token now; they cannot be displayed again. If you lose them, rotate them from the pipeline's settings.
:::

## Connect your CI

### Option 1: Webhooks

Add the webhook URL and secret to your repository, triggered on **push**. Each push creates a run in TCR. Every webhook is verified with its signature (GitHub `X-Hub-Signature-256`, GitLab `X-Gitlab-Token`), so only your repository can create runs.

### Option 2: Report from your CI job

Use the reporting token to create and update runs directly. The confirmation panel shows these snippets with your pipeline ID and token filled in.

**Your CI creates the run:**

```bash
RUN_ID=$(curl -s -X POST https://cicd.kubeopera.io/api/v1/pipelines/<id>/runs \
  -H "X-Pipeline-Token: <token>" -H "Content-Type: application/json" \
  -d '{"commit":"'"$GIT_SHA"'","branch":"'"$GIT_BRANCH"'","trigger_type":"manual"}' | jq -r .id)

curl -s -X PATCH https://cicd.kubeopera.io/api/v1/runs/$RUN_ID \
  -H "X-Pipeline-Token: <token>" -H "Content-Type: application/json" \
  -d '{"status":"success","stages":[{"name":"build","status":"success"}]}'
```

**Or attach to the run a webhook already created:**

```bash
RUN_ID=$(curl -s "https://cicd.kubeopera.io/api/v1/pipelines/<id>/runs/find?commit=$GIT_SHA" \
  -H "X-Pipeline-Token: <token>" | jq -r .id)
```

### Reporting failure detail

Each stage you report can include:

| Field | Contents |
| --- | --- |
| `error_message` | A one-line summary of what failed. |
| `log_excerpt` | The last ~20 lines or the failing assertion, not the whole log. |
| `exit_code` | The step's exit code. |
| `log_url` | A link to the full log. In GitHub Actions: `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`. |

Reporting the same stage name again updates that stage, so you can send `running` when a stage starts and `success` or `failed` when it ends.

## Read the dashboard

### Summary cards

**Total Runs**, **Success Rate**, **Failed Runs** and **Avg Duration**, for all your pipelines over the last 7 days, or for one pipeline using the selector above the cards.

### Runs and run detail

Select a run on the left to see its detail on the right. The detail view has a **timeline**: one bar per stage, positioned by start and end time and colored by status. Failed stages show their error message, log excerpt and a link to the full log.

<Screenshot name="pipeline-run" alt="A run waiting for approval before production" />

## Builds from source

For apps deployed from source, **build-service** reports the build's progress from the server. Closing the wizard or the browser during a build does not affect it; the run completes in the Pipelines dashboard with full stage detail.

## Next steps

- **[App Creation Flow](./app-creation-flow.mdx)**: deploy from a repository and get a pipeline automatically.
- **[CI/CD gateway](../services/cicd-gateway.md)**: the service behind this page, its API and events.
- **[Webhooks](../api/webhooks.md)**: webhook payloads and verification in detail.
