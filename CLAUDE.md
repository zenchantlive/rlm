# CLAUDE.md - Turtlez

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Turtlez (RLM-JS)** - An NPM-based implementation of the Recursive Language Model (RLM) pattern. It implements a system where context grows with each conversation turn and is stored externally in a SQLite-backed context store. The root LLM never receives full context in its prompt but accesses it through a sandboxed REPL environment with bounded outputs and controlled sub-agent calls.

The project is evolving into an **Agentic Coding Environment** with infinite context capabilities.
# CRITICAL: Runtime Selection
**DO NOT use `bun run dev`** - Bun v1.3.x doesn't support `better-sqlite3` native bindings.

## ✅ Correct Commands
```bash
cd rlm-chat

# Development - use Node.js (not Bun!)
npx next dev --port 3000

# Testing
npm run test          # Vitest with Node.js (native modules work)
npm rebuild better-sqlite3  # Rebuild if native bindings fail

# Building
npm run build         # Production build
```

## ❌ Don't Do This
```bash
bun run dev           # FAILS - Bun doesn't support better-sqlite3
bun run test          # FAILS - Native module incompatibility
```

## Why This Matters
- `better-sqlite3` requires native C++ bindings compiled for Node's V8
- Bun uses a different JavaScript engine and doesn't support these bindings
- See: https://github.com/oven-sh/bun/issues/4290

#initial test commands
run npm rebuild better-sqlite3 before testing wwith vitest

# Type Safety Rules

- Never use "any" or "unknown" types
- Always reuse types from other files
- If you have to create a new type, make sure it is reusable and robust and organized in a way that it can be used in multiple files

### Using skills

You have access to reusable **skills**: packaged workflows, tools, or scripts you can call to handle repeatable, multi‑step, or high‑risk tasks.  

- Always check which skills are available and read their descriptions before attempting complex or procedural work. Prefer calling a skill over improvising when a skill clearly matches the user’s request.
- Use skills for operations that need reliability or side effects (e.g., running scripts, updating resources, calling external APIs) and keep free‑form reasoning for analysis, planning, and explanation around those calls.  
- When a user request could be handled by multiple skills, choose the one whose name, description, and constraints best match the task, and explain briefly which skill you are using and why.
- If no existing skill fits, fall back to regular reasoning, but explicitly note that no registered skill was appropriate for the request.


## TypeScript Types Configuration

The `tsconfig.json` uses an explicit `types` array to prevent TypeScript from auto-discovering transitive `@types/` packages:

```json
"types": ["node", "react", "react-dom", "better-sqlite3"]
```

**Why:** Without this, TypeScript finds partial type stubs in transitive dependencies that reference other `@types/` packages not installed, causing dozens of "Cannot find type definition file" errors.

**Adding new types:** If you add a dependency that needs types, add it to the `types` array in `tsconfig.json`. Do NOT install dozens of `@types/*` packages for transitive dependencies.

## Cross-Platform Development (Windows/WSL)

This project is developed across Windows (PowerShell) and WSL. This causes occasional issues:

### Package Installation
- **Prefer `bun install`** over `npm install` - it handles cross-platform better and is faster
- If npm fails with EPERM or esbuild version errors, delete `node_modules` and use bun
- From Windows: `rmdir /s /q node_modules && bun install`
- From WSL: `rm -rf node_modules && bun install`

### Running TypeScript from WSL
Bun creates `.exe` binaries, so from WSL use node directly:
```bash
node node_modules/typescript/lib/tsc.js --noEmit
```

## Repository Structure

This is a monorepo with the main application in `rlm-chat/`:

```
rlm/
├── rlm-chat/           # Main Next.js application
│   ├── src/
│   │   ├── app/        # Next.js App Router (layout.tsx, page.tsx)
│   │   └── lib/        # Core library
│   │       ├── agent/      # Agent prompts, tools, parsing
│   │       ├── db/         # Context store, migrations (SQLite)
│   │       ├── indexing/   # Term-based indexing service
│   │       ├── llm/        # LLM provider abstraction (OpenRouter)
│   │       ├── runtime/    # Tool runtime, budget management
│   │       └── search/     # Search scoring algorithms
│   └── specs/          # Feature specifications
├── .kiro/specs/        # Requirements and design documents
└── .claude/            # Claude Code skills and commands
```

## Commands

All commands run from the `rlm-chat/` directory:

```bash
cd rlm-chat

npm run dev           # Start development server (localhost:3000)
npm run build         # Production build
npm run lint          # ESLint
npm run test          # Run Vitest tests
npm run test:watch    # Vitest watch mode
npm run test:coverage # Tests with coverage
npx vitest run        # Alternative: run tests directly
bun test              # Fast test runner (no native modules)

# TypeScript check (from WSL when using bun-installed node_modules)
node node_modules/typescript/lib/tsc.js --noEmit
```

## Tech Stack

- **Next.js 16.1.4** (App Router)
- **React 19**
- **TypeScript 5** (strict mode)
- **Tailwind CSS 4**
- **better-sqlite3** for database
- **Vitest** for testing
- **ESLint 9** with next/core-web-vitals

## Key Concepts

### Context Store
- Append-only SQLite storage for conversation context
- Entry types: `doc_chunk`, `turn_user`, `turn_assistant`, `summary`, `index_v1`, `system_meta`
- Entries are immutable except for `meta.supersededBy` field

### RLM Loop
The root agent executes: request REPL operations → call sub-agents on chunks → return `FINAL(...)`. It only receives metadata and tool descriptions, never raw context in prompts.

### Budget System
- `maxSubcallsTotal=40`, `maxIterations=8`, `maxRuntimeMs=90000`
- `maxInputCharsSubcall=200000`, `maxOutputCharsSubcall=4000`

### Level 1 Indexing
- Simple tokenization: lowercase, split on non-alphanumeric, drop stopwords
- Index snapshots created every 10 turns
- Search scoring: +3 exact match, +2 multiple terms, recency bonus

## Path Alias

`@/*` maps to `./src/*` (e.g., `import { ContextStore } from '@/lib/db/context-store'`)

## Code Conventions

- **Files**: kebab-case (`context-store.ts`)
- **Classes/Interfaces**: PascalCase (`ContextStore`, `ContextEntry`)
- **Tests**: Co-located as `*.test.ts` or `*.spec.ts`

---

## Required Patterns (from Phase 1 Review)

### Singleton Pattern - Use Lazy Factory

```typescript
// ✅ Correct - lazy initialization with factory
let _instance: MyClass | null = null;

export function getMyClass(config?: Config): MyClass {
    if (!_instance) {
        _instance = new MyClass(config);
    }
    return _instance;
}

export function resetMyClass(): void {
    _instance?.cleanup();
    _instance = null;
}

// ❌ Wrong - eager initialization breaks testing
export const myInstance = new MyClass();
```

**Current usage:** `getContextStore()` and `resetContextStore()` in `src/lib/db/context-store.ts`

### Error Handling for External Data

All `JSON.parse` on stored/external data MUST have try/catch with fallback:

```typescript
let data: MyType | null = null;
try {
    data = JSON.parse(storedText) as MyType;
    if (data.version !== 'expected') {
        console.warn('Unsupported version, falling back');
        data = null;
    }
} catch (error) {
    console.error('Failed to parse data:', error);
    data = null;
}
if (!data) return fallbackBehavior();
```

### LRU Cache Eviction

Use LRU (Least Recently Used), never FIFO:

```typescript
get(key: string): T | null {
    const value = this.cache.get(key);
    if (!value) return null;
    // LRU: Move to end by re-inserting
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
}
```

**Current usage:** `SubcallCache` in `src/lib/llm/subcall-cache.ts`

### External API Clients

All HTTP clients MUST include:
- API key validation before requests (not at construction)
- Retry logic: 3 retries with exponential backoff (1s, 2s, 4s)
- Retryable status codes: 429, 500, 502, 503, 504

**Current usage:** `OpenRouterClient` in `src/lib/llm/openrouter-client.ts`

### Testing Requirements

Before marking ANY task complete:
1. Unit tests exist for new code
2. Happy path AND error paths tested
3. Tests actually pass: `npx vitest run`

### Specialized UI Agents

For browser-based UI testing, use the specialized agents in `.gemini/agents/`:
- **playwright-test-planner**: Use to explore the UI and design comprehensive test scenarios.
- **playwright-test-generator**: Use to automatically generate spec files from a test plan by watching real-time interactions.
- **playwright-test-healer**: Use to systematically debug and fix failing Playwright tests.

---

## Environment Variables

Create `.env.local` at repository root:
```
OPENROUTER_API_KEY=sk-or-v1-...
DATABASE_URL=./data/rlm-chat.db  # optional
```

## Specifications

Detailed requirements and design documents are in:
- `.kiro/specs/rlm-chat-system/requirements.md` - Full requirements
- `.kiro/specs/rlm-chat-system/design.md` - Architecture and data models
- `.kiro/specs/rlm-chat-system/tasks.md` - Implementation tasks with status

## System Reviews

Post-implementation reviews are stored in:
- `rlm-chat/.agents/system-reviews/` - Process improvement documentation

## MCP Agent Mail: coordination for multi-agent workflows

What it is
- A mail-like layer that lets coding agents coordinate asynchronously via MCP tools and resources.
- Provides identities, inbox/outbox, searchable threads, and advisory file reservations, with human-auditable artifacts in Git.

Why it's useful
- Prevents agents from stepping on each other with explicit file reservations (leases) for files/globs.
- Keeps communication out of your token budget by storing messages in a per-project archive.
- Offers quick reads (`resource://inbox/...`, `resource://thread/...`) and macros that bundle common flows.

How to use effectively
1) Same repository
   - Register an identity: call `ensure_project`, then `register_agent` using this repo's absolute path as `project_key`.
   - Reserve files before you edit: `file_reservation_paths(project_key, agent_name, ["src/**"], ttl_seconds=3600, exclusive=true)` to signal intent and avoid conflict.
   - Communicate with threads: use `send_message(..., thread_id="FEAT-123")`; check inbox with `fetch_inbox` and acknowledge with `acknowledge_message`.
   - Read fast: `resource://inbox/{Agent}?project=<abs-path>&limit=20` or `resource://thread/{id}?project=<abs-path>&include_bodies=true`.
   - Tip: set `AGENT_NAME` in your environment so the pre-commit guard can block commits that conflict with others' active exclusive file reservations.

2) Across different repos in one project (e.g., Next.js frontend + FastAPI backend)
   - Option A (single project bus): register both sides under the same `project_key` (shared key/path). Keep reservation patterns specific (e.g., `frontend/**` vs `backend/**`).
   - Option B (separate projects): each repo has its own `project_key`; use `macro_contact_handshake` or `request_contact`/`respond_contact` to link agents, then message directly. Keep a shared `thread_id` (e.g., ticket key) across repos for clean summaries/audits.

Macros vs granular tools
- Prefer macros when you want speed or are on a smaller model: `macro_start_session`, `macro_prepare_thread`, `macro_file_reservation_cycle`, `macro_contact_handshake`.
- Use granular tools when you need control: `register_agent`, `file_reservation_paths`, `send_message`, `fetch_inbox`, `acknowledge_message`.

Common pitfalls
- "from_agent not registered": always `register_agent` in the correct `project_key` first.
- "FILE_RESERVATION_CONFLICT": adjust patterns, wait for expiry, or use a non-exclusive reservation when appropriate.
- Auth errors: if JWT+JWKS is enabled, include a bearer token with a `kid` that matches server JWKS; static bearer is used only when JWT is disabled.


## Integrating with Beads (dependency-aware task planning)

Beads provides a lightweight, dependency-aware issue database and a CLI (`bd`) for selecting "ready work," setting priorities, and tracking status. It complements MCP Agent Mail's messaging, audit trail, and file-reservation signals. Project: [steveyegge/beads](https://github.com/steveyegge/beads)

Recommended conventions
- **Single source of truth**: Use **Beads** for task status/priority/dependencies; use **Agent Mail** for conversation, decisions, and attachments (audit).
- **Shared identifiers**: Use the Beads issue id (e.g., `bd-123`) as the Mail `thread_id` and prefix message subjects with `[bd-123]`.
- **Reservations**: When starting a `bd-###` task, call `file_reservation_paths(...)` for the affected paths; include the issue id in the `reason` and release on completion.

Typical flow (agents)
1) **Pick ready work** (Beads)
   - `bd ready --json` → choose one item (highest priority, no blockers)
2) **Reserve edit surface** (Mail)
   - `file_reservation_paths(project_key, agent_name, ["src/**"], ttl_seconds=3600, exclusive=true, reason="bd-123")`
3) **Announce start** (Mail)
   - `send_message(..., thread_id="bd-123", subject="[bd-123] Start: <short title>", ack_required=true)`
4) **Work and update**
   - Reply in-thread with progress and attach artifacts/images; keep the discussion in one thread per issue id
5) **Complete and release**
   - `bd close bd-123 --reason "Completed"` (Beads is status authority)
   - `release_file_reservations(project_key, agent_name, paths=["src/**"])`
   - Final Mail reply: `[bd-123] Completed` with summary and links

Mapping cheat-sheet
- **Mail `thread_id`** ↔ `bd-###`
- **Mail subject**: `[bd-###] …`
- **File reservation `reason`**: `bd-###`
- **Commit messages (optional)**: include `bd-###` for traceability

Event mirroring (optional automation)
- On `bd update --status blocked`, send a high-importance Mail message in thread `bd-###` describing the blocker.
- On Mail "ACK overdue" for a critical decision, add a Beads label (e.g., `needs-ack`) or bump priority to surface it in `bd ready`.

Pitfalls to avoid
- Don't create or manage tasks in Mail; treat Beads as the single task queue.
- Always include `bd-###` in message `thread_id` to avoid ID drift across tools.
### Beads Viewer (bv) — AI-Friendly Task Analysis

#### Why bv for agents

While `bd` (Beads CLI) handles task CRUD operations, `bv` provides **precomputed graph analytics** that help agents make intelligent prioritization decisions. [page:1]

- **PageRank scores**: Identify high-impact tasks that unblock the most downstream work. [page:1]  
- **Critical path analysis**: Find the longest dependency chain to completion. [page:1]  
- **Cycle detection**: Spot circular dependencies before they cause deadlocks. [page:1]  
- **Parallel track planning**: Determine which tasks can run concurrently. [page:1]  

Instead of agents parsing `.beads/issues.jsonl` directly or attempting to compute graph metrics (which risks hallucinated results), they can call `bv`'s deterministic robot flags and get JSON output they can trust. Legacy `.beads/beads.jsonl` is deprecated in this repo. [page:1]

#### Robot flags for AI integration

| Flag                         | Output                                             | Agent use case                          |
|------------------------------|----------------------------------------------------|-----------------------------------------|
| `bv --robot-help`            | All AI-facing commands                             | Discovery / capability check            |
| `bv --robot-insights`        | PageRank, betweenness, HITS, critical path, cycles | Quick triage: "What's most impactful?"  |
| `bv --robot-plan`            | Parallel tracks, items per track, unblocks lists   | Execution planning: "What can run in parallel?" |
| `bv --robot-priority`        | Priority recommendations with reasoning + confidence | Task selection: "What should I work on next?" |
| `bv --robot-recipes`         | Available filter presets (actionable, blocked, etc.) | Workflow setup: "Show me ready work"   |
| `bv --robot-diff --diff-since <ref>` | Changes since commit/date, new/closed items, cycles | Progress tracking: "What changed?"     | [page:1]

#### Example: agent task selection workflow

1. Get priority recommendations with reasoning:  
   `bv --robot-priority`  
   Returns JSON with ranked tasks, impact scores, and confidence levels. [page:1]

2. Check what completing a task would unblock:  
   `bv --robot-plan`  
   Returns parallel tracks showing dependency chains. [page:1]

3. After completing work, check what changed:  
   `bv --robot-diff --diff-since "1 hour ago"`  
   Returns new items, closed items, and cycle changes. [page:1]

#### When to use bv vs bd

| Tool | Best for                                                                 |
|------|--------------------------------------------------------------------------|
| `bd` | Creating, updating, closing tasks; `bd ready` for simple "what's next"   |
| `bv` | Graph analysis, impact assessment, parallel planning, change tracking    | [page:1]

Rule of thumb: use `bd` for task operations, use `bv` for task intelligence. [page:1]

#### Integration with Agent Mail

Combine `bv` insights with Agent Mail coordination: [page:1]

- Agent A runs `bv --robot-priority` → identifies `bd-42` as highest-impact. [page:1]  
- Agent A reserves files: `file_reservation_paths(..., reason="bd-42")`. [page:1]  
- Agent A announces: `send_message(..., thread_id="bd-42", subject="[bd-42] Starting high-impact refactor")`. [page:1]  
- Other agents see the reservation and Mail announcement, then pick different tasks. [page:1]  
- Agent A completes, runs `bv --robot-diff` to report downstream unblocks. [page:1]  

This creates a feedback loop where graph intelligence drives coordination. [page:1]
