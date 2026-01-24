# Feature: Phase 2 Completion - Fix Faked Logic & Critical Gaps

The following plan should be complete, but it's important that you validate documentation and codebase patterns and task sanity before you start implementing.

Pay special attention to naming of existing utils types and models. Import from the right files etc.

## Feature Description

Complete Phase 2 (RLM Engine & Orchestration) by implementing the faked/placeholder logic discovered during audit. This includes fixing the unsafe async transaction handling, implementing real context compaction with sub-agent summarization, adding JSON action fallback mode for tool calling, and implementing session deletion.

## User Story

As a developer using the RLM Chat System
I want the engine to properly compact context, handle transactions safely, and degrade gracefully
So that conversations can scale to 200+ turns without performance degradation or data corruption

## Problem Statement

Phase 2 was marked "complete" but critical functionality is faked:
1. **Transaction Safety**: `commitRunToContext()` uses async operations inside sync transaction boundaries - data integrity is NOT guaranteed
2. **Compaction**: `compactContext()` only logs a message - context grows unbounded
3. **LLM Fallback**: No JSON action parsing when tool calling fails - agent can get stuck
4. **Session Deletion**: Returns `false` always - sessions cannot be cleaned up

## Solution Statement

Implement each missing component with proper error handling, tests, and integration:
1. Refactor transactions to be truly atomic using sync-only operations or proper async patterns
2. Implement real compaction with sub-agent summarization and entry superseding
3. Add JSON action parser as fallback when tool calling fails
4. Implement SQL cascade delete for sessions

## Feature Metadata

**Feature Type**: Bug Fix / Enhancement (fixing faked implementations)
**Estimated Complexity**: High
**Primary Systems Affected**: RLMEngine, ContextStore, SessionManager, LLMClient
**Dependencies**: better-sqlite3, existing IndexingService, existing LLM tooling

---

## CONTEXT REFERENCES

### Relevant Codebase Files IMPORTANT: YOU MUST READ THESE FILES BEFORE IMPLEMENTING!

- `rlm-chat/src/lib/engine/rlm-engine.ts` (lines 418-517) - Why: Contains `commitRunToContext()` with unsafe transaction and faked `compactContext()`
- `rlm-chat/src/lib/db/context-store.ts` (lines 498-501) - Why: Sync-only `runInTransaction()` wrapper
- `rlm-chat/src/lib/engine/session-manager.ts` (lines 82-91) - Why: Placeholder `deleteSession()`
- `rlm-chat/src/lib/llm/openrouter-client.ts` (lines 106-163) - Why: Tool call response handling
- `rlm-chat/src/lib/agent/prompts.ts` - Why: System prompt needs fallback format instructions
- `rlm-chat/src/lib/agent/final-parser.ts` - Why: Pattern for parsing structured output from LLM
- `rlm-chat/src/lib/indexing/indexing-service.ts` - Why: Reference for how sub-operations work
- `rlm-chat/src/lib/db/migrations/001_initial_schema.sql` - Why: Foreign key definitions for cascade delete

### New Files to Create

- `rlm-chat/src/lib/agent/action-parser.ts` - JSON action fallback parser
- `rlm-chat/src/lib/agent/action-parser.test.ts` - Tests for action parser
- `rlm-chat/src/lib/engine/compaction-service.ts` - Dedicated compaction logic
- `rlm-chat/src/lib/engine/compaction-service.test.ts` - Tests for compaction
- `rlm-chat/src/lib/db/migrations/002_cascade_delete.sql` - Migration for ON DELETE CASCADE

### Relevant Documentation YOU SHOULD READ THESE BEFORE IMPLEMENTING!

- [better-sqlite3 Transactions](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md#transactionfunction---function)
  - Section: "All code inside a transaction function must be synchronous"
  - Why: Explains why async in transactions breaks atomicity
- [.kiro/specs/rlm-chat-system/design.md](file:///mnt/c/Users/Zenchant/rlm/.kiro/specs/rlm-chat-system/design.md)
  - Section: Compaction & Summary Generation
  - Why: Design spec for how compaction should work

### Patterns to Follow

**Singleton Factory Pattern (from context-store.ts):**
```typescript
let _instance: MyClass | null = null;
export function getMyClass(): MyClass {
    if (!_instance) _instance = new MyClass();
    return _instance;
}
export function resetMyClass(): void {
    _instance?.cleanup();
    _instance = null;
}
```

**Error Handling for JSON.parse (from search-service.ts):**
```typescript
let data: MyType | null = null;
try {
    data = JSON.parse(storedText) as MyType;
    if (data.version !== 'expected') data = null;
} catch (error) {
    console.error('Parse failed:', error);
    data = null;
}
if (!data) return fallbackBehavior();
```

**Test Pattern (from existing tests):**
```typescript
const testDbPath = `./test-db-${Date.now()}.db`;
beforeEach(() => { /* setup */ });
afterEach(() => {
    store.close();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
});
```

---

## IMPLEMENTATION PLAN

### Phase A: Transaction Safety Fix (Critical - Do First)

Refactor `commitRunToContext()` to use synchronous-only operations within the transaction boundary, moving async operations (indexing, compaction) outside.

**Tasks:**
- Collect all entries to insert synchronously first
- Execute all INSERT statements within a single sync transaction
- Run async operations (indexing, compaction) AFTER transaction commits
- Update tests to verify atomicity

### Phase B: Compaction Implementation (Critical)

Implement real `compactContext()` that:
1. Identifies old turns that need summarization
2. Calls sub-agent to generate summaries
3. Creates `summary` type entries
4. Marks original entries with `meta.supersededBy`

**Tasks:**
- Create CompactionService class
- Implement turn selection logic (oldest N un-summarized)
- Create summarization prompt for sub-agent
- Add `supersededBy` field to entry schema/type
- Integrate with RLMEngine
- Add comprehensive tests

### Phase C: JSON Action Fallback (High Priority)

Add fallback parsing when LLM returns JSON actions in content instead of tool calls.

**Tasks:**
- Create ActionParser to extract `{"action": "...", "params": {...}}` from content
- Update system prompt with fallback format instructions
- Integrate parser into runLoop
- Add tests for fallback scenarios

### Phase D: Session Deletion (Medium Priority)

Implement proper session deletion with cascade.

**Tasks:**
- Add migration for ON DELETE CASCADE
- Implement SQL delete in ContextStore
- Wire up SessionManager.deleteSession()
- Add tests

---

## STEP-BY-STEP TASKS

IMPORTANT: Execute every task in order, top to bottom. Each task is atomic and independently testable.

---

### Task 1: CREATE `rlm-chat/src/lib/db/migrations/002_cascade_delete.sql`

- **IMPLEMENT**: Add ON DELETE CASCADE to context_entries and run_traces foreign keys
- **PATTERN**: Follow structure in `001_initial_schema.sql`
- **IMPORTS**: None (SQL file)
- **GOTCHA**: SQLite doesn't support ALTER CONSTRAINT; need to recreate tables or use triggers
- **VALIDATE**: `npx vitest run src/lib/db/context-store.test.ts`

```sql
-- SQLite approach: Create trigger for cascade delete
CREATE TRIGGER IF NOT EXISTS delete_session_entries
AFTER DELETE ON sessions
BEGIN
    DELETE FROM context_entries WHERE session_id = OLD.session_id;
END;

CREATE TRIGGER IF NOT EXISTS delete_session_traces
AFTER DELETE ON run_traces
WHEN OLD.session_id IS NOT NULL
BEGIN
    DELETE FROM run_traces WHERE session_id = OLD.session_id;
END;
```

---

### Task 2: UPDATE `rlm-chat/src/lib/db/context-store.ts` - Add deleteSession method

- **IMPLEMENT**: Add `deleteSession(sessionId: string): boolean` method
- **PATTERN**: Follow existing query patterns (lines 200-280)
- **IMPORTS**: None needed (uses existing this.db)
- **GOTCHA**: Triggers from Task 1 handle cascade; just delete from sessions table
- **VALIDATE**: `npx vitest run src/lib/db/context-store.test.ts`

```typescript
deleteSession(sessionId: string): boolean {
    const result = this.db.prepare('DELETE FROM sessions WHERE session_id = ?').run(sessionId);
    return result.changes > 0;
}
```

---

### Task 3: UPDATE `rlm-chat/src/lib/engine/session-manager.ts` - Wire up deleteSession

- **IMPLEMENT**: Call `contextStore.deleteSession()` instead of returning false
- **PATTERN**: Follow existing method patterns in same file
- **IMPORTS**: None needed
- **GOTCHA**: Invalidate stats cache before deletion
- **VALIDATE**: `npx vitest run src/lib/engine/session-manager.test.ts`

---

### Task 4: CREATE `rlm-chat/src/lib/agent/action-parser.ts`

- **IMPLEMENT**: Parser to extract JSON actions from LLM content
- **PATTERN**: Mirror `final-parser.ts` structure
- **IMPORTS**: None (pure function)
- **GOTCHA**: Handle malformed JSON gracefully; return null on failure

```typescript
export interface ParsedAction {
    action: string;
    params: Record<string, unknown>;
}

export function extractJsonActions(content: string): ParsedAction[] {
    // Look for JSON objects with "action" field
    // Return empty array if none found
}
```

- **VALIDATE**: `npx vitest run src/lib/agent/action-parser.test.ts`

---

### Task 5: CREATE `rlm-chat/src/lib/agent/action-parser.test.ts`

- **IMPLEMENT**: Tests for action parser
- **PATTERN**: Follow `final-parser.test.ts` structure
- **TEST CASES**:
  - Single action in content
  - Multiple actions in content
  - Malformed JSON returns empty array
  - No actions returns empty array
  - Actions with various parameter types
- **VALIDATE**: `npx vitest run src/lib/agent/action-parser.test.ts`

---

### Task 6: UPDATE `rlm-chat/src/lib/agent/prompts.ts` - Add fallback instructions

- **IMPLEMENT**: Add JSON action format instructions to ROOT_SYSTEM_PROMPT
- **PATTERN**: Append to existing prompt text
- **GOTCHA**: Only use as fallback; tool calls are preferred
- **VALIDATE**: `npx vitest run` (no breaking changes)

Add to prompt:
```
If tool calling is unavailable, you may return actions as JSON:
{"action": "tool_name", "params": {"param1": "value1"}}
```

---

### Task 7: UPDATE `rlm-chat/src/lib/engine/rlm-engine.ts` - Integrate action parser

- **IMPLEMENT**: In `runLoop()`, if no tool calls, try extracting JSON actions from content
- **PATTERN**: Follow existing tool call handling (lines 246-267)
- **IMPORTS**: `import { extractJsonActions } from '@/lib/agent/action-parser';`
- **GOTCHA**: Only use fallback if toolCalls array is empty AND no FINAL
- **VALIDATE**: `npx vitest run src/lib/engine/rlm-engine.test.ts`

---

### Task 8: REFACTOR `rlm-chat/src/lib/engine/rlm-engine.ts` - Fix transaction safety

- **IMPLEMENT**: Move all INSERT operations to sync block, async operations after
- **PATTERN**: Collect all data first, then single sync transaction
- **GOTCHA**: IndexingService and compaction must run AFTER commit, not inside
- **VALIDATE**: `npx vitest run src/lib/engine/rlm-engine.test.ts`

Refactored structure:
```typescript
async commitRunToContext(...): Promise<void> {
    // 1. Prepare all entries (sync data gathering)
    const userEntry = { ... };
    const assistantEntry = { ... };

    // 2. Single sync transaction for all writes
    this.contextStore.runInTransaction(() => {
        this.contextStore.addEntrySync(userEntry);
        this.contextStore.addEntrySync(assistantEntry);
        // ... all trace entries
    });

    // 3. Async operations AFTER transaction
    if (shouldIndex) await this.indexingService.buildConversationIndexSnapshot(...);
    if (shouldCompact) await this.compactContext(...);
}
```

---

### Task 9: UPDATE `rlm-chat/src/lib/db/context-store.ts` - Add sync addEntry variant

- **IMPLEMENT**: Add `addEntrySync()` that doesn't use async validation
- **PATTERN**: Copy `addEntry()` but remove async, return entry directly
- **GOTCHA**: Validation must be sync; move async validation to caller if needed
- **VALIDATE**: `npx vitest run src/lib/db/context-store.test.ts`

---

### Task 10: CREATE `rlm-chat/src/lib/engine/compaction-service.ts`

- **IMPLEMENT**: Dedicated service for context compaction logic
- **PATTERN**: Follow IndexingService structure
- **IMPORTS**: ContextStore, LLMClient types

```typescript
export class CompactionService {
    constructor(
        private contextStore: ContextStore,
        private llmClient: LLMClient
    ) {}

    async compactOldTurns(sessionId: string, maxTurns: number = 20): Promise<void> {
        // 1. Find oldest N un-summarized turns
        // 2. Build summarization prompt
        // 3. Call sub-agent
        // 4. Create summary entry
        // 5. Mark originals with supersededBy
    }
}
```

- **VALIDATE**: `npx vitest run src/lib/engine/compaction-service.test.ts`

---

### Task 11: CREATE `rlm-chat/src/lib/engine/compaction-service.test.ts`

- **IMPLEMENT**: Tests for compaction service
- **PATTERN**: Follow existing test patterns with dedicated test DBs
- **TEST CASES**:
  - Compacts oldest turns when threshold exceeded
  - Creates summary entry with correct metadata
  - Marks original entries with supersededBy
  - Does nothing if under threshold
  - Handles LLM errors gracefully
- **VALIDATE**: `npx vitest run src/lib/engine/compaction-service.test.ts`

---

### Task 12: UPDATE `rlm-chat/src/lib/engine/rlm-engine.ts` - Wire up CompactionService

- **IMPLEMENT**: Replace faked `compactContext()` with real CompactionService call
- **PATTERN**: Follow indexingService integration pattern
- **IMPORTS**: `import { CompactionService } from './compaction-service';`
- **GOTCHA**: Compaction runs AFTER transaction commit (from Task 8)
- **VALIDATE**: `npx vitest run src/lib/engine/rlm-engine.test.ts`

---

### Task 13: UPDATE `rlm-chat/src/lib/db/types.ts` - Add supersededBy to meta

- **IMPLEMENT**: Update ContextEntryMeta type to include optional supersededBy field
- **PATTERN**: Follow existing meta field patterns
- **VALIDATE**: `npx vitest run` (type check)

```typescript
export interface ContextEntryMeta {
    // ... existing fields
    supersededBy?: string; // entryId of summary that supersedes this entry
}
```

---

### Task 14: ADD comprehensive integration tests

- **IMPLEMENT**: End-to-end tests for the full flow
- **PATTERN**: Follow existing test patterns
- **TEST CASES**:
  - Transaction atomicity (simulate failure mid-commit)
  - Compaction triggers at 50k chars
  - JSON action fallback when tool calls missing
  - Session deletion cascades properly
- **VALIDATE**: `npx vitest run`

---

## TESTING STRATEGY

### Unit Tests

- **action-parser.test.ts**: All parsing edge cases
- **compaction-service.test.ts**: Summarization logic
- **context-store.test.ts**: Add deleteSession tests
- **session-manager.test.ts**: Add deleteSession integration tests

### Integration Tests

- **rlm-engine.test.ts**: Full run with compaction trigger
- Transaction atomicity verification
- JSON fallback integration

### Edge Cases

- [ ] Empty content from LLM
- [ ] Malformed JSON in fallback
- [ ] LLM timeout during summarization
- [ ] Concurrent session operations
- [ ] Very large context (>100k chars)

---

## VALIDATION COMMANDS

Execute every command to ensure zero regressions and 100% feature correctness.

### Level 1: Syntax & Style

```bash
cd rlm-chat && npm run lint
```

### Level 2: Unit Tests

```bash
cd rlm-chat && npx vitest run
```

### Level 3: Type Check

```bash
cd rlm-chat && npx tsc --noEmit
```

### Level 4: Manual Validation

```bash
# Test compaction trigger (create test script)
npx tsx scripts/test-compaction.ts

# Test session deletion
npx tsx scripts/test-session-delete.ts
```

---

## ACCEPTANCE CRITERIA

- [ ] Transaction commits are atomic (all-or-nothing)
- [ ] Compaction creates summary entries when context > 50k chars
- [ ] Original entries marked with `meta.supersededBy` after compaction
- [ ] JSON action fallback works when tool calling fails
- [ ] Session deletion removes all related entries and traces
- [ ] All 82+ tests pass
- [ ] No TypeScript errors
- [ ] No ESLint errors

---

## COMPLETION CHECKLIST

- [ ] All 14 tasks completed in order
- [ ] Each task validation passed immediately
- [ ] All validation commands executed successfully
- [ ] Full test suite passes (unit + integration)
- [ ] No linting or type checking errors
- [ ] Manual testing confirms features work
- [ ] Acceptance criteria all met
- [ ] Code reviewed for quality and maintainability
- [ ] tasks.md updated to reflect completion status

---

## NOTES

### Design Decisions

1. **Sync-only transactions**: better-sqlite3 requires sync operations within transactions. We accept this constraint and move async operations outside.

2. **Compaction as separate service**: Keeps RLMEngine focused on orchestration; CompactionService handles summarization logic.

3. **JSON fallback is last resort**: Tool calling is preferred; JSON actions only used when tool calling completely fails.

4. **Cascade via triggers**: SQLite doesn't support ALTER CONSTRAINT; triggers provide equivalent functionality.

### Risks

- **LLM summarization quality**: Sub-agent may produce poor summaries. Mitigation: Careful prompt engineering, test with real conversations.

- **Performance at scale**: Compaction adds latency. Mitigation: Run async after commit, implement batching if needed.

### Dependencies

- Tasks 1-3 (session deletion) are independent of 4-7 (action parser)
- Tasks 8-9 (transaction fix) should be done before 10-12 (compaction)
- Task 13 (types) should be done early as other tasks depend on it

### Estimated Confidence Score: 8/10

High confidence due to:
- Clear patterns established in Phase 1
- Well-defined requirements from design.md
- Comprehensive test coverage planned

Risk factors:
- LLM summarization quality unknown
- Transaction refactor may surface edge cases
