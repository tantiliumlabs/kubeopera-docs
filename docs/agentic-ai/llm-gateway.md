---
description: "The LLM gateway: the one service every model call in TCR goes through, with provider keys, tiers, fallback, spend caps, rate limits, metering and tracing."
---

# LLM gateway

Every model call in Tantilium CloudRunner (TCR) goes through the **LLM gateway**, `llm-gateway` on port 8119. Agents, the support chat, the sidebar chat, the knowledge services and every other service send their calls to the gateway. No other service holds a provider key or calls a provider.

## What it does

| Concern | What the gateway does |
| --- | --- |
| Keys | Holds the platform's provider keys and each tenant's own keys. Callers never see them. |
| Routing | Maps an alias (`fast`, `standard`, `deep`, `embed`, `rerank`) to an ordered list of models. |
| Fallback | Moves to the next model in the list on a retryable error, before anything has streamed. A circuit breaker stops sending calls to a failing provider for a while. |
| Spend caps | Checks the month-to-date spend of the tenant, or of the platform, before each call. Over a tenant's cap, the call is refused and staff are alerted. |
| Rate limits | Reserves tokens from a per-tenant, per-alias token bucket before each call, and settles it with the real usage after. A full bucket answers `429` with `Retry-After`. |
| Metering | Records every call: provider, model, tokens, cache reads and writes, cost, and who it was for (tenant, agent, run). |
| Tracing | Emits an OpenTelemetry span and GenAI metrics for every call. |

## Models

Callers ask for an alias, never a model name. An administrator sets each alias's list. A list can mix Claude, OpenAI-compatible APIs, and models served in the cluster.

| Alias | Used for | Default model | Override |
| --- | --- | --- | --- |
| `fast` | Triage, classification, short summaries | `anthropic/claude-haiku-5-5` | `LLM_TIER_FAST` |
| `standard` | Agents and tool use | `anthropic/claude-sonnet-5-5` | `LLM_TIER_STANDARD` |
| `deep` | Root cause and planning | `anthropic/claude-opus-5-5` | `LLM_TIER_DEEP` |
| `embed` | Embeddings for knowledge search | An embedding model served by Text Embeddings Inference in the cluster | `LLM_TIER_EMBED` |
| `rerank` | Re-ranking search results | A reranker served by Text Embeddings Inference in the cluster | `LLM_TIER_RERANK` |

- An override is a comma-separated list of `provider/model` references. Providers are `anthropic`, `openai`, and local OpenAI-compatible servers, such as vLLM, Ollama or Text Embeddings Inference.
- Each local server has its own address and key. `local` is the default server. Each other server is named, and its models are `local-<name>/<model>`, for example `local-vllm/qwen3-32b`.
- A local server's key goes only to that server. Each server has its own circuit breaker, so one failing server does not stop the others.
- The gateway does not start if an alias names a local server that is not configured.
- A model swap is configuration. It is rolled out per agent after that agent's evals pass on the new model.
- For Anthropic, a tenant's call uses the tenant's own key if one is set, or else the platform key within the tenant's quota.

## API

The gateway speaks the two common formats, so any SDK works by changing only its base URL.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/v1/chat/completions` | OpenAI-compatible chat, with tools and streaming. |
| `POST` | `/v1/messages` | Anthropic Messages API, with tools, thinking, prompt caching and streaming. |
| `POST` | `/v1/embeddings` | Embeddings, for documents or queries. |
| `POST` | `/v1/rerank` | Scores passages against a query. |
| `GET` | `/v1/models` | The aliases and the models behind them. |

The `model` field takes an alias, such as `standard`. Each caller presents its Kubernetes service-account token. These headers say who a call is for:

| Header | Meaning |
| --- | --- |
| `X-Tenant-ID` | The tenant the call is for. Empty for platform work. |
| `X-Agent-ID` | The agent making the call. |
| `X-Run-ID` | The run the call belongs to. |

## Network rule

Only the gateway may reach provider APIs. A NetworkPolicy blocks every other pod's egress to them, and CI fails any service other than the gateway that imports a provider SDK.

## Content capture

Prompts and completions are not recorded by default; spans carry only their size and shape. Staff can switch capture on for debugging or evals. Captured content is redacted and deleted after its retention period.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8119` | HTTP port. |
| `DATABASE_URL` | | PostgreSQL, for usage and caps. |
| `REDIS_URL` | | Redis, for the rate-limit buckets. |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | | Platform provider keys. |
| `LLM_LOCAL_BASE_URL`, `LLM_LOCAL_API_KEY` | | The default local server, for `local/<model>`. The URL includes `/v1`. |
| `LLM_LOCAL_SERVERS` | | More local servers as comma-separated `name=url` pairs, for example `vllm=http://vllm:8000/v1,tei=http://tei:8080/v1`. Names use lower-case letters, digits and dashes. |
| `LLM_LOCAL_<NAME>_API_KEY` | | The key for one named server, with the name in upper case and dashes as underscores. |
| `LLM_TIER_*` | see Models | Each alias's model list. |
| `LLM_PRICES` | built in | Overrides the price table used for cost. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | | Where spans and metrics go. |

See [Agent runtime](./agent-runtime.md) for spend-cap settings and the AI Spend console.
