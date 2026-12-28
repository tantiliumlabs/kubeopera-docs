---
description: "Knowledge search for TCR agents: the knowledge service, the ingestion workers that keep it fresh, and how agents search and cite documents."
---

# Knowledge

Agents in Tantilium CloudRunner (TCR) search and cite documents through the **knowledge service**. The **ingestion workers** keep its index up to date. Both embed text through the [LLM gateway](./llm-gateway.md).

## Sources

| Source | Who can read it |
| --- | --- |
| The TCR documentation | Everyone |
| Runbooks and post-incident reviews | The platform, and each tenant for its own |
| Apps' configuration, deploy history and SLOs | Each tenant for its own |

A source is re-indexed when it changes: the docs every 6 hours, a runbook when it is saved, an app's data on each deploy. When a page is removed from the docs, its passages are removed too.

## Ingestion

The ingestion workers take one job per document from a queue kept in the knowledge service's PostgreSQL database. For each document they:

1. Fetch it and record its source, version, access list and update time.
2. Convert it to clean text, keeping headings, tables and code.
3. Split it on its headings, then into passages of 150 to 400 tokens. The embedding and rerank models read at most 512 tokens.
4. Prefix each passage with its document title and heading path.
5. Embed the passages through the gateway's `embed` alias.
6. Replace the document's old passages in one transaction.

Re-indexing a source means queueing its documents again. A document that has not changed is skipped. A job that fails is retried up to 8 times, and a job that can never succeed, such as one with no source, is dropped.

## Search

The knowledge service stores passages in PostgreSQL with pgvector, with the tenant ID and access list on every row. A search:

1. Runs a vector search and a keyword search, both filtered by tenant and access list inside the query.
2. Merges the two result lists by rank.
3. Re-ranks the best 12 through the gateway's `rerank` alias. If re-ranking takes longer than 1.5 seconds, the search keeps the merged order.
4. Returns the best 5 to 10 passages, each with its source, heading and date.

Keyword search finds exact names, such as error codes, CRD names and incident numbers. Vector search finds passages that say the same thing in other words.

## How agents use it

Agents call two tools, served over MCP:

| Tool | Does |
| --- | --- |
| `search_docs` | Searches with a query and optional filters, such as source or app. |
| `read_document` | Reads one document, or one section of it. |

Passages are given to the model as untrusted data, like any tool output. An agent cites the passages it uses, and the run's verify step checks that each citation was among them.
