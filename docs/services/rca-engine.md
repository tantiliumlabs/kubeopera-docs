---
sidebar_position: 14
description: "rca-engine: AI root-cause analysis that correlates anomalies, logs, traces, changes and incident timelines."
---

import { EntityModel, StepFlow } from "@site/src/components/diagrams/Pictorial";

# RCA Engine

**Service:** `rca-engine` · **Port:** 8103 · **Database schema:** `rca`

<Screenshot name="incident-detail" alt="A root cause and its evidence on an incident" />

rca-engine produces a **root-cause analysis** for an incident. It gathers the relevant signals in parallel (anomalies, log patterns, slow and failing traces, recent changes and the incident's own timeline), puts them in order, and asks Claude for a structured root-cause analysis with contributing factors, evidence and a confidence score.

RCA reports appear on the incident, feed post-incident reviews, and are available to agents through the `get_rca_analysis` tool.

## How an analysis runs

<StepFlow
  title="How an analysis runs"
  sections={[{
    trigger: 'POST /api/v1/rca  { "incident_id": "inc-f4a1" }',
    steps: [
      {
        title: "Gather signals in parallel",
        detail: "For the incident's cluster, namespace and time window:",
        fan: [
          { name: "anomaly-detector", detail: "anomalies" },
          { name: "log-gateway", detail: "log patterns and their changes" },
          { name: "tracing-gateway", detail: "slow and failing traces" },
          { name: "cicd-gateway", detail: "deploys and pipeline runs (change events)" },
          { name: "incident-manager", detail: "the incident and its timeline" },
        ],
      },
      { title: "Build one chronological timeline from every signal" },
      {
        title: "Ask Claude for a structured analysis",
        code: "{\n  \"root_cause\": \"…\",\n  \"contributing_factors\": [\n    { \"factor\": \"…\", \"confidence\": 0.9, \"evidence\": \"…\" }\n  ],\n  \"confidence\": 0.85\n}",
      },
      { title: "Store the report and attach it to the incident" },
    ],
  }]}
/>

rca-engine weights **change events** (deploys, configuration changes, scaling and node events) close to the start of the problem most heavily, because changes are the most common root cause.

## Domain model

<EntityModel title="rca-engine data model" source={`
RCAReport
  ├── id, incident_id, tenant_id
  ├── root_cause
  ├── contributing_factors: []{ factor, evidence, confidence }
  ├── confidence
  ├── timeline
  └── generated_at

ChangeEvent
  ├── id, cluster_id
  ├── type: deployment | config | scale | node
  ├── resource, namespace, description, author
  └── occurred_at
`} />

Change events are recorded automatically from `cicd.events`, `nodes.events` and app changes in kubeopera-api; you can also log changes made outside Tantilium CloudRunner (TCR) through the API.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/rca` | Analyze an incident (`{ "incident_id": "…" }`). |
| `GET` | `/api/v1/rca/{id}` | A report. |
| `GET` | `/api/v1/incidents/{incident_id}/rca` | The latest report for an incident. |
| `GET` · `POST` | `/api/v1/changes` | List (`?cluster_id=&limit=`) or record change events. |
| `GET` | `/healthz` | Health check. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection. |
| `RABBITMQ_URL` | — | Records change events from the platform. |
| `ANOMALY_DETECTOR_BASE_URL` | `http://anomaly-detector:8088` | Signal source. |
| `LOG_GATEWAY_BASE_URL` | `http://log-gateway:8099` | Signal source. |
| `TRACING_GATEWAY_BASE_URL` | `http://tracing-gateway:8102` | Signal source. |
| `INCIDENT_MANAGER_BASE_URL` | `http://incident-manager:8090` | Incident timelines. |
| `AUTH_SERVICE_BASE_URL` / `AI_CREDENTIAL_INTERNAL_API_KEY` | — | AI credential resolution. |
| `PORT` | `8103` | HTTP port. |
