---
sidebar_position: 3
description: Subscribe to Tantilium CloudRunner events with outbound webhooks, verify their signatures, and connect your repositories with inbound webhooks.
---

# Webhooks

Tantilium CloudRunner (TCR) uses webhooks in both directions:

- **Outbound**: TCR notifies **your** endpoint when something happens: an incident opens, a deploy finishes, an automated action runs.
- **Inbound**: your **Git host** notifies TCR when code is pushed, to record CI runs and trigger builds.

## Outbound webhooks

### Subscribe

In the dashboard, open **Settings → Webhooks → New webhook**:

1. Enter your endpoint's HTTPS URL.
2. Choose the **events** you want (or *all events*).
3. Optionally limit it to specific **clusters** or **CloudSpaces**.
4. Save. TCR shows the webhook's **signing secret** once; store it securely.

Or with the API:

```bash
curl -X POST https://cloudrunner.example.com/api/kubeopera/api/v1/webhooks \
  -H "Authorization: Bearer $TCR_TOKEN" -H "Content-Type: application/json" -d '{
    "url": "https://hooks.example.com/cloudrunner",
    "events": ["incident.created", "incident.resolved", "app.deployed", "action.executed"]
  }'
```

Tenant users receive events for their own tenant only.

### Events

| Event | Sent when |
| --- | --- |
| `incident.created` / `incident.updated` / `incident.resolved` | An incident opens, changes, or is resolved. |
| `app.deployed` / `app.deploy_failed` | An app deployment becomes reachable, or fails. |
| `app.deleted` | An app is deleted. |
| `pipeline.run_completed` | A CI pipeline run finishes (success or failure). |
| `build.completed` | An image build finishes. |
| `action.pending` | An action is waiting for approval. |
| `action.executed` | An automated or approved action ran, with its outcome. |
| `anomaly.detected` | A high or critical anomaly is detected. |
| `scaling_decision.created` | A new scaling decision is proposed. |
| `agent_run.completed` | An agent run finishes, with its findings. |
| `cluster.phase_changed` | A cluster moves to a new setup phase, becomes Ready, or fails. |
| `node.autopilot_action` | The node health autopilot evacuated, repaired or relieved a node, or removed a stale cordon. |
| `node.change_proposed` | nodes-manager opened a pull request for a node pool or rightsizing change. |
| `cloudspace.ready` | A CloudSpace finishes provisioning. |

### Payload

Every delivery is a JSON `POST` with a common envelope:

```json
{
  "id": "evt_01J9ZK4Q2M…",
  "type": "incident.created",
  "occurred_at": "2026-09-26T14:02:31Z",
  "tenant_id": "b1f0…",
  "data": {
    "incident_id": "inc-8f2a1c",
    "cluster_id": "prod-us-east",
    "title": "Elevated error rate on payments-api",
    "severity": "critical",
    "status": "open",
    "category": "performance",
    "namespace": "payments",
    "affected_service": "payments-api",
    "url": "https://cloudrunner.example.com/incidents/inc-8f2a1c"
  }
}
```

### Verify the signature

Every delivery includes:

```text
X-Tantilium-Signature: t=1790000000,v1=5257a869e7ecebeda32affa62cdca3fa51cad7e77a0e56ff536d0ce8e108d8bd
```

`v1` is the HMAC-SHA256 of `<t>.<raw request body>` using your signing secret. Verify it, and reject deliveries whose timestamp `t` is more than five minutes old:

```python
import hmac, hashlib, time

def verify(secret: bytes, header: str, body: bytes) -> bool:
    parts = dict(p.split("=", 1) for p in header.split(","))
    t, sig = parts["t"], parts["v1"]
    if abs(time.time() - int(t)) > 300:
        return False
    expected = hmac.new(secret, f"{t}.".encode() + body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, sig)
```

### Delivery and retries

- Respond with any `2xx` within 10 seconds to acknowledge a delivery.
- Failed deliveries are retried with exponential backoff for up to 24 hours.
- Each event has a unique `id`. Deliveries can repeat, so handlers must be idempotent.
- See recent deliveries, responses and retries, and redeliver an event, under **Settings → Webhooks**.

## Inbound webhooks

Inbound webhooks notify TCR of code changes:

| For | Where you get the URL | What it does |
| --- | --- | --- |
| **CI pipelines** | Creating a pipeline in [Pipelines](../platform/pipelines.md) | Each push creates a run you can follow stage by stage. |
| **Automatic builds** | Creating a build configuration (see [build-service](../services/build-service.md)) | Each push to the configured branch builds a new image and, optionally, redeploys. |

Add the URL and its secret to your repository's webhook settings (trigger: **push**). TCR accepts the provider's standard payload and verifies each request with the provider's own scheme (`X-Hub-Signature-256` for GitHub, `X-Gitlab-Token` for GitLab), so no TCR-specific code is needed.

## Next steps

- **[API Overview](./overview.md)**: tokens and conventions.
- **[Incidents](../platform/incidents.md)**: manage incidents in the dashboard.
- **[Pipelines](../platform/pipelines.md)**: connect your CI.
