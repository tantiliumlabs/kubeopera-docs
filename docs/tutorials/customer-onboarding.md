---
sidebar_position: 5
description: "The complete first-run journey for a new tenant: sign up, get a CloudSpace, deploy an app and meet the AI Advisor."
---

# Customer Onboarding

This tutorial covers the first run of Tantilium CloudRunner (TCR) as a new customer: create an account, get an isolated CloudSpace, deploy an app and get advice from the AI Advisor.

**Time:** about 15 minutes · **You'll need:** an email address. No Kubernetes experience is needed.

## Step 1: Create your account

Open `/auth/sign-up` and fill in:

| Field | Notes |
| --- | --- |
| Email | Used to sign in and for verification. |
| Username | Unique, at least 3 characters. |
| First and last name | Used to personalize your workspace. |
| Password | At least 8 characters. |

<Screenshot name="sign-up" alt="The sign-up page" />

Select **Create Account**. TCR emails you a 6-digit code.

:::info Sign in with Google, GitHub or single sign-on
Choose **Continue with Google** or **Continue with GitHub**, or your organization's single sign-on, to skip the form and email verification, then continue at [Step 3](#step-3-get-your-cloudspace).
:::

## Step 2: Verify your email

Enter the 6-digit code on the verification page. Codes expire after 10 minutes; if yours has, select **Resend code**. You're then taken to sign in.

## Step 3: Get your CloudSpace

Sign in. Without a CloudSpace, TCR opens `/onboarding`, which creates one:

1. **Setting up your space.** TCR creates your organization and its default CloudSpace (your own virtual Kubernetes cluster) and installs everything it needs: Flux for deployments and your own App Advisor. This usually takes one to two minutes.
2. **Your space is ready.** The page shows your CloudSpace's name, which you can change later.
3. **Go to your workspace.** You land on `/home`.

<Screenshot name="onboarding" alt="Naming your CloudSpace" />

You can start exploring while the last steps finish; your CloudSpace's status on `/cloudspaces` changes from *provisioning* to *active* when it's done.

For what happens during provisioning, see [Multi-Tenancy: onboarding a new tenant](../platform/multi-tenancy.md#onboarding-a-new-tenant).

## Step 4: Explore your workspace

Your home page (`/home`) shows:

- **App health**: how many apps are healthy, degraded or stopped.
- **CloudSpaces**: your spaces and their usage.
- **AI Advisor**: the latest advice for your apps.

<Screenshot name="home" alt="Your home page" />

The sidebar sections:

| Section | Path | What it's for |
| --- | --- | --- |
| Home | `/home` | Your workspace overview. |
| Cloud Spaces | `/cloudspaces` | Your virtual clusters. |
| Workloads | `/workloads` | Your apps. |
| Pipelines | `/pipelines` | Your CI/CD runs. |
| Monitoring | `/monitoring/*` | Performance, cost, security, incidents, SLOs, APM and traces for your apps. |
| AI Advisor | `/advisor` | Advice and chat about your apps. |
| Team Members | `/settings/team` | Invite colleagues and manage their access. |
| Support | `/support` | Tickets and live chat. |

All data shown belongs to your organization. Other tenants' data is not visible at any layer.

## Step 5: Deploy your first app

Select **Add App** on `/home` and follow the wizard, or work through [Deploy your first app](./basic-operations.md) for a guided walkthrough with a sample app.

<Screenshot name="new-app" alt="Deploying an app" />

Your app runs in your CloudSpace, with its own HTTPS address.

## Step 6: Meet the AI Advisor

Open `/advisor`. Within a few minutes of your first deploy, the AI Advisor:

1. **Recognizes what your app does** from its image, labels and configuration: e-commerce, API service, ML training, data pipeline, authentication or analytics.
2. **Writes advice** specific to that kind of app, such as "checkout services should keep at least two replicas during business hours."
3. **Answers your questions** about performance, scaling, reliability or cost in a streaming chat, using your app's profile, advice and live metrics.

The Advisor sees only your apps: it runs inside your CloudSpace, and every request is checked against your organization.

**Classified wrongly?** Next to the app's type, select **Override**, choose the right one and save. Future advice uses your choice.

## Common questions

**My CloudSpace is stuck on "provisioning".**
Provisioning retries automatically. If it shows *Failed*, the page explains why. Select **Retry**, or contact your platform administrator (see [Multi-Tenancy: when provisioning fails](../platform/multi-tenancy.md#when-provisioning-fails)).

**How do I rename my CloudSpace?**
Open it on `/cloudspaces` and choose **Rename**. The display name changes; the underlying vCluster name stays the same.

**How do I invite a teammate?**
Open **Team Members**, enter their email and choose a role. They get their own login and access to your organization's CloudSpaces.

**I need a separate environment, for example for staging.**
On `/cloudspaces`, select **New Space**. Each CloudSpace is a separate virtual cluster with its own quota, networking and secrets.

## Next steps

- **[Deploy your first app](./basic-operations.md)**.
- **[CloudSpaces](../platform/cloudspaces.md)**: size, access and manage your spaces.
- **[Your first AI investigation](./ai-investigation.md)**.
