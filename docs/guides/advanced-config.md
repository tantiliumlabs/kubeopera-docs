---
sidebar_position: 6
description: Resource sizing, availability during disruptions, and per-environment overlays for production Tantilium CloudRunner installations.
---

# Advanced Configuration

This guide covers three production settings for Tantilium CloudRunner (TCR): how services are **sized**, how they stay **available** during maintenance, and how **environments differ**.

## Sizing services

Every TCR service has a `VerticalPodAutoscaler` that measures its usage, and [nodes-manager rightsizing](../services/nodes-manager.md#rightsizing) turns the measurements into request changes. The `kubeopera-core` namespace has its own rightsizing policy:

| Policy | Effect |
| --- | --- |
| **Recommend** (default) | Recommendations appear in the dashboard. Nothing changes. |
| **Pull request** | nodes-manager opens a pull request that updates the requests in the service's overlay. Flux applies it after merge. |
| **Apply at restart** | New requests apply when a pod next starts. Running pods are not restarted. |

**Pull request** keeps every size change reviewable in Git and is the recommended policy for production.

To read a recommendation directly:

```bash
kubectl get vpa kubeopera-frontend -n kubeopera-core \
  -o jsonpath='{.status.recommendation.containerRecommendations}'
```

## Staying available during disruptions

Every service that runs more than one replica has a `PodDisruptionBudget`, so node drains, consolidation, cluster upgrades and rolling deploys never take all of its pods down at once:

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: kubeopera-frontend
  namespace: kubeopera-core
spec:
  minAvailable: 1
  selector:
    matchLabels:
      app: kubeopera-frontend
```

For production we recommend:

- at least **two replicas** of every user-facing service (the dashboard, kubeopera-api, auth-service);
- replicas spread across availability zones with `topologySpreadConstraints`;
- the default PodDisruptionBudgets left in place.

## Per-environment overlays

Each service's manifests are split into `base/` (identical everywhere) and `overlays/<environment>/` (what differs). Use overlays for anything environment-specific, such as replicas, resources, connection pools, log levels and hostnames:

```yaml
# fluxcd/apps/kubeopera-api/overlays/production/kustomization.yaml
resources:
  - ../../base
patches:
  - target: { kind: Deployment, name: kubeopera-api }
    patch: |
      - op: replace
        path: /spec/replicas
        value: 3
  - path: config.yaml       # production-specific settings
```

Differences kept in overlays are visible and reviewable in Git, and a new environment is one more overlay.

## Next steps

- **[Configuration](./configuration.md)**: every setting and where it lives.
- **[Monitoring](./monitoring.md)**: watch the platform's own health.
- **[Setup](./setup.md)**: how environments are structured.
