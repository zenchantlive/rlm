# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Turtlez (RLM-JS)** - An NPM-based implementation of the Recursive Language Model (RLM) pattern evolving into an **Agentic Coding Environment**. The root LLM never receives full context in its prompt but accesses it through a sandboxed REPL environment with bounded outputs and controlled sub-agent calls.

**Current State:** The project has working infrastructure (context store, SSE streaming, budget system) but the coding agent behavior needs work. Key issues: prompt ambiguity, weak tool descriptions, and fragile path normalization in the approval gate.

## CRITICAL: Runtime Selection

**DO NOT use `bun run dev`** - Bun v1.3.x doesn't support `better-sqlite3` native bindings.

```bash
cd rlm-chat

# Development - use Node.js
npx next dev --port 3000

# Testing (rebuild native modules first if needed)
npm rebuild better-sqlite3
npm run test              # Vitest
npx vitest run src/lib/engine/approval-gate.test.ts  # Single test file

# TypeScript check
node node_modules/typescript/lib/tsc.js --noEmit
```

## Repository Structure

```
rlm/
├── rlm-chat/                 # Main Next.js application
│   ├── src/
│   │   ├── app/api/          # API routes with SSE streaming
│   │   └── lib/
│   │       ├── agent/        # THE PROMPT SYSTEM (prompts.ts, tools.ts)
│   │       ├── engine/       # RLM orchestration loop (rlm-engine.ts)
│   │       ├── runtime/      # Tool execution (tool-runtime.ts)
│   │       ├── db/           # SQLite context store
│   │       ├── llm/          # OpenRouter client
│   │       └── search/       # Context search/indexing
│   └── workspace/            # Agent sandbox directory
└── specs/                    # PRDs and design docs
```

## Core Architecture

### The RLM Loop (rlm-engine.ts)

```
1. User query → detectExecutionMode() → 'engineer' | 'chat'
2. Get system prompt based on mode + TODO.md state
3. WHILE budget not exceeded:
   a. Call LLM with messages + tool definitions
   b. Check for FINAL(...) marker → exit if found
   c. Execute tool calls via dispatchToolCall()
   d. Check approval gate (writes to specs/ or plans/)
   e. Add tool results to conversation
4. Return final answer or budget_exceeded
```

### Mode Detection Flow

```
Query → getSystemPrompt() checks:
  1. Is mode 'chat'? → CHAT_SYSTEM_PROMPT
  2. Is this a pivot (keywords: "actually", "wait", "change")? → REVISION_PROMPT
  3. Does TODO.md exist with [ ] tasks? → EXECUTION_PROMPT
  4. Otherwise → PLANNING_PROMPT
```

### Prompt Modules (src/lib/agent/prompts.ts)

| Prompt | When Used | Purpose |
|--------|-----------|---------|
| `SYSTEM_CORE(goal)` | Always | Base persona + project goal |
| `PLANNING_PROMPT` | No TODO.md or all tasks done | Write specs/plans/TODO.md |
| `EXECUTION_PROMPT` | TODO.md has open [ ] tasks | Execute tasks, mark [x] |
| `REVISION_PROMPT` | Pivot detected | Update specs/plans |
| `CHAT_SYSTEM_PROMPT` | Q&A mode | Simple responses |

### Tool System (src/lib/agent/tools.ts → tool-runtime.ts)

**Context Tools:**
- `context_stats` - Session statistics
- `list_entries` - List context entries with entryId
- `get_entry` / `get_entries` - Retrieve by ID
- `search_terms` - Term-based search (Level 1 Index)
- `search_entries` - Fallback substring search
- `llm_query` - Delegate to sub-agent for summarization
- `window_entry` - Extract text window from large entry

**Filesystem Tools (sandboxed to workspace/):**
- `list_files` - Directory listing
- `read_file` - Read file (large files stored in context)
- `write_file` - Write file (stores diff in context)

## Known Issues (Priority Order)

### 1. Approval Gate Path Normalization (HIGH)

**Location:** `rlm-engine.ts:462-492`

The path normalization for detecting writes to `specs/` or `plans/` has edge cases:
- Double prefixes: `./workspace/specs/foo.md`
- Case sensitivity: `Specs/foo.md` bypasses gate
- Path traversal: `specs/../specs/foo.md`

**Evidence:** `approval-gate.test.ts` documents 9+ failing cases.

**Fix approach:** Use robust path.resolve() + case-insensitive matching.

### 2. Tool Descriptions Lack Guidance (MEDIUM)

**Problem:** Agent calls tools redundantly (e.g., repeated `list_files` on same directory) because descriptions don't indicate:
- When to use which tool
- Cost/budget implications
- Error recovery strategies

**Example fix:**
```typescript
// BAD:
description: 'List context entries with metadata...'

// BETTER:
description: 'List context entries. EXPENSIVE for large contexts. Prefer search_terms() for keyword lookup. Use limit+offset for pagination, not repeated calls.'
```

### 3. Prompts Don't Guide Tool Selection (MEDIUM)

The prompts say "NO CHAT" and "Do not call tools redundantly" but don't provide decision trees:
- When to use `search_terms` vs `search_entries` vs `list_entries`
- When to use `llm_query` for summarization vs direct retrieval
- What to do when search returns 0 results

### 4. No Approval/Rejection API (LOW)

When `run.status = 'awaiting_approval'`, there's no API endpoint to approve/reject and resume the run.

## Required Patterns

### Singleton Pattern - Lazy Factory

```typescript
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
```

**Current usage:** `getContextStore()`, `getRLMEngine()`

### Error Handling for External Data

All `JSON.parse` on stored/external data MUST have try/catch:

```typescript
let data: MyType | null = null;
try {
    data = JSON.parse(storedText) as MyType;
} catch (error) {
    console.error('Failed to parse:', error);
    data = null;
}
if (!data) return fallbackBehavior();
```

### Budget System Constants

```typescript
DEFAULT_BUDGET = {
    maxIterations: 50,        // Total LLM calls
    maxSubcalls: 100,         // Sub-agent calls
    maxInputCharsPerSubcall: 200000,
    maxRuntimeMs: 300000      // 5 minutes
}
```

## Type Safety Rules

- Never use `any` or `unknown` types
- Always reuse types from other files
- The `tsconfig.json` uses explicit `types` array to prevent auto-discovery issues:
  ```json
  "types": ["node", "react", "react-dom", "better-sqlite3"]
  ```

## Cross-Platform Development (Windows/WSL)

- **Prefer `bun install`** for dependencies (faster, handles cross-platform better)
- Delete `node_modules` if switching between npm/bun
- From WSL, use node directly for TypeScript: `node node_modules/typescript/lib/tsc.js --noEmit`

## Path Alias

`@/*` maps to `./src/*` in rlm-chat

## Environment Variables

Create `.env.local` at repository root:
```
OPENROUTER_API_KEY=sk-or-v1-...
```

## Agent Engineering Guidance

When fixing the agent behavior:

### Improving Prompts

1. **Add decision trees, not just instructions:**
   ```
   When you need context:
   1. First call search_terms() with keywords
   2. If 0 results, try search_entries() with broader terms
   3. If still 0, call list_entries() to see what exists
   4. Never call list_entries repeatedly - use offset for pagination
   ```

2. **Add error recovery paths:**
   ```
   If a tool returns { error: "..." }:
   - For "path not found": check if you're in the right directory
   - For budget errors: summarize progress and output FINAL(...)
   - For search 0 results: try alternative keywords
   ```

3. **Make implicit behavior explicit:**
   ```
   You MUST update TODO.md after EVERY file write:
   - Find the matching [ ] task
   - Change it to [x]
   - Include one-line summary of what was done
   ```

### Improving Tools

1. **Add usage guidance to descriptions:**
   - When to use this tool vs alternatives
   - Performance characteristics
   - Error conditions

2. **Add loop detection:**
   - Track if same tool called 3+ times with same params
   - Inject warning message into conversation

3. **Add per-tool budget tracking:**
   - Log which tools consume most resources
   - Emit warnings when approaching limits

## Testing Requirements

Before marking ANY task complete:
1. Unit tests exist for new code
2. Happy path AND error paths tested
3. Tests pass: `npx vitest run`

## Specialized UI Testing Agents

For browser-based testing, use agents in `.gemini/agents/`:
- **playwright-test-planner**: Design test scenarios
- **playwright-test-generator**: Generate spec files
- **playwright-test-healer**: Debug failing tests

## MCP Agent Mail & Beads

See the sections below for multi-agent coordination and task tracking.

---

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

2) Across different repos in one project (e.g., Next.js frontend + FastAPI backend)
   - Option A (single project bus): register both sides under the same `project_key` (shared key/path). Keep reservation patterns specific (e.g., `frontend/**` vs `backend/**`).
   - Option B (separate projects): each repo has its own `project_key`; use `macro_contact_handshake` or `request_contact`/`respond_contact` to link agents, then message directly.

Macros vs granular tools
- Prefer macros when you want speed or are on a smaller model: `macro_start_session`, `macro_prepare_thread`, `macro_file_reservation_cycle`, `macro_contact_handshake`.
- Use granular tools when you need control: `register_agent`, `file_reservation_paths`, `send_message`, `fetch_inbox`, `acknowledge_message`.

---

## Integrating with Beads (dependency-aware task planning)

Beads provides a lightweight, dependency-aware issue database and a CLI (`bd`) for selecting "ready work," setting priorities, and tracking status.

Recommended conventions
- **Single source of truth**: Use **Beads** for task status/priority/dependencies; use **Agent Mail** for conversation, decisions, and attachments.
- **Shared identifiers**: Use the Beads issue id (e.g., `bd-123`) as the Mail `thread_id` and prefix message subjects with `[bd-123]`.
- **Reservations**: When starting a `bd-###` task, call `file_reservation_paths(...)` for the affected paths.

Typical flow
1) `bd ready` → choose highest priority with no blockers
2) Reserve files: `file_reservation_paths(..., reason="bd-123")`
3) Announce: `send_message(..., thread_id="bd-123", subject="[bd-123] Starting work")`
4) Work and update
5) Complete: `bd close bd-123`, release reservations, final message

### Beads Viewer (bv) — AI-Friendly Task Analysis

| Flag | Output | Agent use case |
|------|--------|----------------|
| `bv --robot-insights` | PageRank, critical path, cycles | "What's most impactful?" |
| `bv --robot-plan` | Parallel tracks, unblocks lists | "What can run in parallel?" |
| `bv --robot-priority` | Priority recommendations | "What should I work on next?" |
| `bv --robot-diff --diff-since <ref>` | Changes since commit/date | "What changed?" |

Rule of thumb: use `bd` for task operations, use `bv` for task intelligence.
