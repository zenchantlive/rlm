# ADR 002: RLM Pattern for Context Management

## Status
Proposed

## Context
Standard LLMs face context window limits or performance degradation with very long contexts. Standard RAG (Retrieval Augmented Generation) often lacks "reasoning" over which chunks to retrieve, leading to poor synthesis.

## Decision
We implement the **Recursive Language Model (RLM)** pattern. 
- The LLM acts as an orchestrator with access to a sandboxed REPL.
- It dynamically decides what to retrieve based on its intermediate reasoning steps.
- Large processing tasks are delegated to sub-agents.

## Rationale
- **Scalability**: Context can grow indefinitely in SQLite without affecting prompt size.
- **Precision**: The model "reasons" its way to the right data rather than relying on one-shot vector search.
- **Security**: The LLM only sees what the REPL allows it to see.

## Consequences
- **Increased Latency**: Multiple LLM turns may be required per user query.
- **Complexity**: Requires a robust tool runtime and budget system.
- **Cost**: Sub-agent calls add to the per-query token cost.
