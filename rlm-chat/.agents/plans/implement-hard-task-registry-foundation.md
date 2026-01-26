# Feature: Hard Task Registry (Phase 1: Foundation)

> **For Gemini:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Move project state from a soft text file (`TODO.md`) to a hard database schema (`tasks` table) to enforce execution momentum and prevent hallucination loops.

**Architecture:**
1. **Schema**: Add a `tasks` table to SQLite with `projectId`, `status`, and `display_order`.
2. **Tools**: Native agent tools for task state transitions (initialize, get_next, complete).
3. **Engine Integration**: Dynamic injection of the "Active Task" mission statement into every LLM turn.

**Tech Stack:** TypeScript, SQLite (better-sqlite3), RLM Engine.

---

## CONTEXT REFERENCES

### Relevant Codebase Files
- `src/lib/db/context-store.ts` - Why: Add task persistence logic.
- `src/lib/runtime/tool-runtime.ts` - Why: Add task tool implementations.
- `src/lib/engine/rlm-engine.ts` - Why: Inject active task into prompt.
- `src/lib/db/migrations/` - Why: Mirror existing schema patterns.

---

## IMPLEMENTATION PLAN

### Phase 1: Foundation (Schema & Persistence)
**Tasks:**
- Create the migration for the `tasks` table.
- Implement CRUD methods in `ContextStore`.

### Phase 2: Tooling Layer
**Tasks:**
- Define `task_initialize`, `task_get_next`, and `task_complete` in `tools.ts`.
- Implement logic in `ToolRuntime.ts`.

### Phase 3: Engine Momentum
**Tasks:**
- Modify `RLMEngine.runLoop` to fetch the current task and inject it as a `system` message.

---

## STEP-BY-STEP TASKS

### CREATE src/lib/db/migrations/006_add_task_registry.sql
- **IMPLEMENT**: Define table `tasks` with columns: `task_id` (UUID), `project_id`, `description`, `status` (pending/done), `display_order`, `created_at`.
- **PATTERN**: Mirror `001_initial_schema.sql`.
- **VALIDATE**: `npx tsx scripts/repro/debug-context.ts` (Should show migrations applying).

### UPDATE src/lib/db/context-store.ts
- **ADD**: `initializeTasks(projectId, tasks: string[])` - Clear old tasks and insert new ones.
- **ADD**: `getNextTask(projectId)` - Get the first 'pending' task by order.
- **ADD**: `markTaskComplete(taskId)` - Update status to 'done'.
- **VALIDATE**: Write a small test script `scripts/repro/test-task-store.ts`.

### UPDATE src/lib/agent/tools.ts
- **ADD**: Tool definitions for `task_initialize`, `task_get_next`, `task_complete`.
- **PATTERN**: Follow existing `write_file` definitions.

### UPDATE src/lib/runtime/tool-runtime.ts
- **IMPLEMENT**: Dispatch logic for the new `task_*` tools.
- **IMPORTS**: Connect to new `ContextStore` methods.

### UPDATE src/lib/engine/rlm-engine.ts
- **REFACTOR**: In `runLoop`, before calling LLM, query the DB for the next task.
- **ADD**: If a task exists, inject: `[MISSION] Your current task is: ${task.description}. Implement this now.`
- **VALIDATE**: Use `scripts/repro/repro-lazy-agent.ts` (Updated to use task tools).

---

## TESTING STRATEGY

### Unit Tests
- Test migration application.
- Test `ContextStore` task ordering and status updates.

### Edge Cases
- No tasks initialized (should fallback to planning mode).
- All tasks complete (should allow `FINAL()` answer).
- Task addition mid-project (Pivot Logic).

---

## ACCEPTANCE CRITERIA
- [ ] Agent can no longer ignore the checklist because it is injected as a system instruction.
- [ ] Agent is forced to call `task_complete` to advance the pointer.
- [ ] Hallucination loops are broken by the [MISSION] override.
