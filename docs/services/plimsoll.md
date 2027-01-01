---
sidebar_position: 10
description: "Plimsoll, the capacity agent: forecasts each node pool's demand, keeps spare room ready before it is needed, removes spare nodes safely, and stays within the limits and cost cap set on the Capacity page."
---

# Plimsoll (capacity agent)

**Service:** `plimsoll` · **Port:** 8117 · **Database schema:** `plimsoll`

## Overview

Plimsoll is the Tantilium CloudRunner (TCR) agent that sizes each cluster's nodes ahead of demand. It forecasts how much CPU and memory each node pool will need, keeps spare room ready before it is needed, and removes spare nodes when demand falls. Every change stays within the limits and cost cap you set, and every decision is recorded and explained.

Plimsoll decides; [nodes manager](./nodes-manager.md) acts. Plimsoll reads clusters only through nodes manager and holds no cluster or cloud credentials, so the same agent works on every cloud TCR supports.

### Capabilities

| Capability | What it does |
| --- | --- |
| Forecasting | Predicts each pool's requests for the time a new node takes to start, from up to 90 days of its own history. |
| Expand | Keeps spare room (headroom) in each pool, so new pods start on a ready node instead of waiting for one. |
| Shrink | Removes spare nodes when demand falls, never within 2 hours of a forecast rise. |
| Guard | Checks every plan against the cluster's mode, limits, cost cap, pauses and freeze windows. Anything it can't confirm is refused. |
| Verification | Restores headroom at once if pods wait for a node after a shrink, and blocks shrinking that pool for 24 hours. |
| Reviews | Sends a plan that removes more than 20% of a pool for review before it runs. |
| Explanations | Explains each decision in plain language. |

## Key concepts

| Term | Definition |
| --- | --- |
| Headroom | Spare CPU and memory kept free in a pool, so new pods start at once. Plimsoll holds it with low-priority placeholder pods that real pods replace. |
| Placeholder pod | A pod with a priority below every real workload. Kubernetes removes it as soon as a real pod needs its room, and the node engine adds a node for the placeholder. |
| Mode | What Plimsoll may do on a cluster: Observe, Expand only or Auto. |
| Decision | One plan for one pool, with the Guard's verdict, the reason and the values it used. Kept for 90 days. |
| Limit | A bound on what Plimsoll asks for: most nodes, nodes added per hour, fewest nodes, and the cluster's cost cap. |
| Cost cap | What all of a cluster's nodes may cost an hour, in USD, once Plimsoll has added to them. |

## Architecture

```mermaid
flowchart LR
  page["Capacity page<br/>Limits, pauses, reviews, decisions"] --> plimsoll
  plimsoll["Plimsoll<br/>Forecast, plan, Guard, verify"]
  reviewer["Capacity Reviewer agent<br/>Reviews large shrinks"]
  nm["Nodes manager<br/>Capacity snapshot, prices, placeholders"]
  subgraph cluster["Each cluster"]
    engine["Karpenter or cluster autoscaler"]
    pods["Placeholder pods"]
  end
  plimsoll -- "snapshot, then placeholder changes" --> nm
  plimsoll -- "large shrinks" --> reviewer
  nm --> pods
  pods -- "pending placeholders" --> engine
```

Each minute, Plimsoll reads a capacity snapshot from nodes manager: for every pool, its nodes, what they allocate, what pods request, pending pods, node start-up time and node prices. It forecasts demand, plans the headroom each pool needs, asks the Guard, and sends any allowed change to nodes manager. Shrinks are planned every 30 minutes only.

If Plimsoll stops, the placeholders stay as they are: no capacity is removed because the agent is down.

## Modes

| Mode | What Plimsoll does |
| --- | --- |
| Observe | Records what it would do and changes nothing. |
| Expand only | Adds headroom. Never removes capacity. |
| Auto | Adds and removes headroom. |

Every cluster starts in Observe. A cluster moves on after its forecasts have proven accurate:

| Stage | Move on when |
| --- | --- |
| Observe | 7 days with the forecast covering 85–95% of actual demand |
| Expand only | 3 days without changing direction back and forth, and pods wait for nodes no longer than the target |
| Auto | The cluster's acceptance tests pass |

Modes are set in the cluster's Git configuration. **A tenant's own cluster leaves Observe only when the tenant opts in**, because Plimsoll then spends on the tenant's cloud account.

## The Capacity page

Super admins see every cluster on the Capacity page. A tenant sees and changes only their own clusters.

### Limits

| Limit | Applies to | Effect |
| --- | --- | --- |
| Most nodes | Cluster | The most nodes a pool reaches through Plimsoll. 0: no limit. |
| Nodes added per hour | Cluster | The most nodes added to one pool in an hour. Default 10. |
| Cost cap | Cluster | What all the cluster's nodes may cost an hour once Plimsoll has added to them. 0: no cap. |
| Fewest nodes | Pool | Plimsoll never shrinks the pool below this. |
| Node price | Pool | What one of the pool's nodes costs an hour. Leave it to the list price unless you pay a different rate. |

Each value shows where it comes from:

| Source | Meaning |
| --- | --- |
| This page | Set on the Capacity page. |
| Git | The cluster's starting value in its Git configuration. |
| Default | Plimsoll's built-in value. |
| Automatic | A price from the cloud's price list. |

A value set on the page wins over Git. Clear it to hand it back to Git. Every change is listed under **Changes**, with who made it, when, and the old and new values.

The limits bound what Plimsoll asks for. The node engine still adds nodes for real pods within each node pool's own limits.

### Node prices

Nodes manager reads each node's price from its cloud's price list: AWS, Azure or Google Cloud. Each node is priced at its own purchase option (spot or on-demand), in USD, without discounts such as savings plans, so costs read on the high side. On Google Cloud, a node's GPUs are priced separately and added to its machine price.

For each pool, Plimsoll uses the first price it has:

1. A price typed on the page, then one in Git.
2. The list price, when every node in the pool has one.
3. The last price it saw for the pool, when the pool is empty now.

When a cost cap is set and a pool with nodes has no price, Plimsoll adds no nodes to the cluster: the cap can't be checked, so it refuses. The page warns when a pool has no price while a cap is set. Each decision records the price it used and where it came from.

### Pauses

**Pause** stops every Plimsoll action on a cluster, or on all clusters, at once. Placeholders stay where they are. Pauses are kept in Plimsoll's database and stay until someone resumes.

### Reviews

In Auto, a plan that removes more than 20% of a pool waits for a review. The [Capacity Reviewer](../agentic-ai/agent-runtime.md) agent is asked first. A person can approve or reject on the Capacity page, before or over the agent. With no clear answer, nothing is removed.

### Decisions

The Decisions list shows each plan, the Guard's verdict and its reason. **Explain** asks for a plain-language explanation of one decision.

## Safeguards

- The Guard is deterministic: the same inputs always give the same verdict, and an AI model never approves a change.
- Stale data, an unhealthy forecast or an unreadable limit means no change.
- A shrink never goes below the pool's fewest nodes, never runs within 2 hours of a forecast rise or while pods wait for room, and waits at least 30 minutes after the pool last changed.
- Freeze windows and pauses stop every change.
- Each tenant sees and changes only their own clusters.

## API

All routes are under `/api/v1`. Super admins can call every route; a tenant can call the cluster routes for their own clusters.

| Method and path | Purpose |
| --- | --- |
| `GET /clusters` | Clusters with their mode, pause and last decision |
| `GET /decisions` | Recent decisions |
| `GET /clusters/{cluster}/pools/{pool}` | One pool's forecast and supply |
| `PUT`, `DELETE /clusters/{cluster}/pause` | Pause or resume a cluster |
| `GET`, `PUT /clusters/{cluster}/limits` | The cluster's limits, each with its value and source |
| `PUT /clusters/{cluster}/pools/{pool}/limits` | A pool's fewest nodes and node price. Sending it empty clears the page's values |
| `GET /clusters/{cluster}/limits/history` | Changes to the limits |
| `GET /reviews`, `POST /reviews/{id}/approve`, `POST /reviews/{id}/reject` | Large shrinks waiting for review |
| `POST /decisions/{id}/explain`, `GET /decisions/{id}/explanation` | Explain a decision (super admins) |
