---
sidebar_position: 20
description: "cache-service: shared caching and rate-limit counters, over HTTP and gRPC."
---

# Cache Service

**Service:** `cache-service` (`cache-api`) · **Ports:** 8080 (HTTP), 9090 (gRPC)

cache-service is the shared cache for Tantilium CloudRunner (TCR) services. It wraps Redis behind a small HTTP and gRPC API: get, set, delete, and an atomic counter for rate limiting.

## Design

Several services need shared, short-lived state, such as auth-service's sign-in rate limits and cached lookups in kubeopera-api. With one cache service:

- one place to configure, secure and scale Redis;
- services depend on a tiny API, not a Redis client;
- the same operations are available over HTTP and over gRPC for high-frequency callers.

## Operations

**Get**, **set** and **delete** store a value by key, with an optional TTL. **Increment with expiry** atomically increments a counter and resets its TTL, which gives a sliding-window counter for rate limits.

## Security

Every cache route requires a service token (or the cache's API key for legacy callers); `/healthz` is public. Keys are namespaced per calling service, so one service can't read or reset another's data.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/cache/{key}` | Get a value. |
| `POST` | `/cache` | Set a value (`{ "key", "value", "ttl_seconds" }`). |
| `DELETE` | `/cache/{key}` | Delete a value. |
| `POST` | `/cache/{key}/increment` | Increment a counter and reset its TTL. |
| `GET` | `/healthz` | Health check. |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `REDIS_ADDR` | `redis:6379` | Redis address. |
| `REDIS_PASS` | — | Redis password. |
| `REDIS_DB` | `0` | Redis database number. |
| `CACHE_BACKEND` | `redis` | `redis`, or `memory` for local development only. |
| `HTTP_PORT` / `GRPC_PORT` | `8080` / `9090` | Ports. |

:::note
Use the `memory` backend only for local development. Its counters do not survive restarts or apply across replicas.
:::
