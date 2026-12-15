---
sidebar_position: 2
description: Sign in for the first time, find your way around, and read your cluster's health.
---

# Your Dashboard

This tutorial covers signing in to Tantilium CloudRunner (TCR), the dashboard layout, and reading cluster health.

**Time:** about 10 minutes · **You'll need:** a TCR account (see [Installation](./installation.md)).

## Step 1: Sign in

Open your TCR address and sign in with your email and password, or with Google, GitHub or your organization's single sign-on.

<Screenshot name="sign-in" alt="The sign-in page" />

Where you land depends on your role:

| You are… | You land on | What it's for |
| --- | --- | --- |
| A **platform administrator** | `/dashboard` | Operating the platform: clusters, tenants, nodes and settings. |
| A **tenant user** | `/home` | Your organization's workspace: CloudSpaces, apps, monitoring and AI advice. |

New tenant users first see a short onboarding step while their CloudSpace is created. See [Customer onboarding](./customer-onboarding.md).

## Step 2: Get oriented

Every page has the same layout:

- **Sidebar (left)**: everything you can do, grouped by area.
- **Top bar**: search, notifications, the **cluster or CloudSpace selector**, and your account menu.
- **AI Chat**: open it from any page to ask questions about what you're looking at.

:::tip
If a page looks empty, check the selector in the top bar first. Most pages show data for the selected cluster or CloudSpace.
:::

## Step 3: Read the overview

### If you're an administrator: read your cluster's health

On `/dashboard`, start with the **Cluster overview** cards:

1. **Health Score**: above 80 is healthy; 60–79 needs attention; below 60 is a problem. Hover to see what's pulling it down.
2. **Ready Nodes** and **Restarting Pods**, the quickest signs of trouble.
3. **CPU** and **Memory**, which show how much headroom you have.
4. **Monthly Cost**: your cluster's projected spend.

<Screenshot name="dashboard" alt="The administrator dashboard" />

Scroll to **Active health issues**. Each card shows the problem, where it is and, where possible, the fix.

The **Resource utilization** charts show trends. Investigate a metric that rises steadily before it becomes an incident.

### If you're a tenant user: explore your workspace

<Screenshot name="home" alt="The tenant home page" />

`/home` shows:

1. **Your CloudSpaces**: each with its status and quota usage.
2. **Your apps**: health, replicas and recent deploys at a glance.
3. **AI Advisor**: recommendations for your apps.
4. **Cost**: what your workloads cost this month.

## Step 4: Ask the AI

Open **AI Chat** and try:

- *"Summarize the health of this cluster."*
- *"What's using the most CPU right now?"*
- *"Is anything costing more than it should?"*

<Screenshot name="ai-chat" alt="The AI chat sidebar" />

The assistant's tool calls show the live data it gathers.

## What you learned

- There are two experiences, platform administration and tenant workspace, and your role decides which you see.
- The Health Score and active issues tell you where to look first.
- The AI Chat can answer questions about anything on screen, using live data.

## Next steps

- **[Deploy your first app](./basic-operations.md)**.
- **[Your first AI investigation](./ai-investigation.md)**: go deeper than the chat.
- **[Platform overview](../platform/overview.md)**: a full map of the dashboard.
