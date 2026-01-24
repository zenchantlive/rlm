# 🚀 Project Brief: RLM Chat System

## Mission
Build a scalable Recursive Language Model (RLM) chat system that maintains "infinite" context by storing it externally and accessing it via a controlled REPL environment, rather than stuffing everything into the prompt.

## Core Architecture
- **Pattern**: Recursive Language Model (RLM)
- **Frontend**: Next.js 16 (App Router) + React 19 + TailwindCSS v4
- **Backend**: Node.js API Routes (Serverless/Edge compatible)
- **Database**: SQLite (via `better-sqlite3`) for persistent context storage
- **Context Strategy**: Append-only log of turns, docs, and summaries.
- **Retrieval**: Level 1 Indexing (term-based) + Substring Fallback + Sub-Agent Compaction.

## Key Features
1.  **Append-Only Context**: All turns, document chunks, and summaries are immutable entries.
2.  **Root Agent REPL**: The main LLM uses a sandboxed toolset to "read" context rather than remembering it.
3.  **Level 1 Indexing**: Deterministic, frequency-based term indexing for fast retrieval.
4.  **Sub-Agent Processing**: Specialized workers for heavy lifting (summarization, compaction).
5.  **Developer Experience**: Full execution tracing and debugging UI.

## Technology Stack
- **Framework**: Next.js 16.1.4 (Turbopack)
- **Language**: TypeScript
- **Styling**: TailwindCSS v4 + PostCSS
- **Database**: `better-sqlite3` (local) / Compatible with D1/Turso (future)
- **Testing**: Vitest / Playwright (TBD)
- **Linting**: ESLint

## Success Criteria
- [ ] System handles 200+ conversation turns without degradation.
- [ ] Root agent successfully retrieves facts from early context.
- [ ] Memory compaction triggers automatically.
- [ ] Developer traces clearly show RLM reasoning steps.
