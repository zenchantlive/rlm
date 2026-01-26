# Feature: Persistence & Synchronization (Tracer 6)

The following plan should be complete, but its important that you validate documentation and codebase patterns and task sanity before you start implementing.

Pay special attention to naming of existing utils types and models. Import from the right files etc.

## Feature Description

Implement robust persistence and synchronization for the RLM Chat System. This ensures that:
1.  **Chat History:** Persists across page refreshes by loading from the SQLite backend.
2.  **File Sync:** Edits made in the Workspace (Disk) are immediately synchronized to the RLM Context Store (SQLite), ensuring the agent is aware of manual changes.

## User Story

As a **Developer User**
I want to **refresh the page without losing my chat history** and **have the agent know about my manual code edits**
So that **I can work seamlessly between the Chat UI and the Code Editor without data loss or context drift.**

## Problem Statement

Currently, the chat history is ephemeral (in-memory `messages[]` in `useChat.ts`) and is lost on refresh. Additionally, while the Agent records its *own* writes to SQLite, manual edits by the user in the Workspace are saved to Disk but NOT recorded in the RLM Context, causing "Context Drift" where the agent's memory of a file diverges from reality.

## Solution Statement

1.  **Hydration:** Update `useChat` to fetch `turn_user` and `turn_assistant` entries from `GET /api/sessions/[id]/context/entries` on mount.
2.  **Sync:** Update `POST /api/files` to not only write to disk but also inject a `system_meta` or `doc_chunk` entry into the Context Store, recording the user's edit.

## Feature Metadata

**Feature Type**: Enhancement / Refactor
**Estimated Complexity**: Medium
**Primary Systems Affected**: `useChat.ts`, `api/files/route.ts`, `ContextStore`
**Dependencies**: SQLite, React Hooks

---

## CONTEXT REFERENCES

### Relevant Codebase Files

- `rlm-chat/src/hooks/useChat.ts` - Why: Needs `loadHistory` implementation.
- `rlm-chat/src/app/api/files/route.ts` - Why: Needs to write to ContextStore on POST.
- `rlm-chat/src/lib/db/context-store.ts` - Why: DB method definitions.
- `rlm-chat/src/app/api/sessions/[sessionId]/context/entries/route.ts` - Why: Existing API for fetching entries (need to verify it supports what we need).

---

## IMPLEMENTATION PLAN

### Phase 1: Chat Hydration (Frontend)

**Tasks:**
- Verify `GET /api/sessions/[sessionId]/context/entries` returns correct data structure.
- Update `useChat.ts` to fetch and map these entries to `Message[]`.
- Ensure strict ordering (chronological).

### Phase 2: File Sync (Backend)

**Tasks:**
- Modify `POST /api/files` to inject `doc_chunk` (or `system_meta`?) representing the user edit.
- *Decision:* Use `system_meta` to log "User edited file X", and optionally a fresh `doc_chunk` if the agent needs the new content immediately. Better: Just log the event. The agent can `read_file` if it needs content. If we auto-chunk, we waste tokens.
- *Refined Decision:* Log `system_meta` entry: `User updated file: path/to/file`. This keeps the agent informed without bloating context.

### Phase 3: Testing & Validation

**Tasks:**
- Manual Test: Refresh page -> History remains.
- Manual Test: Edit file -> Ask agent "What did I just do?" -> Agent sees the meta entry.

---

## STEP-BY-STEP TASKS

### Task 1: Verify & Update History API

**Files:**
- Check `rlm-chat/src/app/api/sessions/[sessionId]/context/entries/route.ts`

**Step 1: Check Implementation**
Ensure it supports filtering by `type=turn_user,turn_assistant`.

**VALIDATE:** `curl "http://localhost:3000/api/sessions/TEST_ID/context/entries?type=turn_user,turn_assistant"`

### Task 2: Implement Chat Hydration

**Files:**
- Modify `rlm-chat/src/hooks/useChat.ts`

**IMPLEMENT:**
- Update `loadHistory` to fetch from the API.
- Map `entry.type` ('turn_user' -> 'user', 'turn_assistant' -> 'assistant').
- Map `entry.text` -> `content`.
- Set `messages` state.

**VALIDATE:** Refresh page with active session. Messages should appear.

### Task 3: Implement File Sync (Write to Context)

**Files:**
- Modify `rlm-chat/src/app/api/files/route.ts`

**IMPLEMENT:**
- Import `getContextStore`.
- In `POST`, after `writeFile` success:
  - Call `contextStore.addEntry`
  - Type: `system_meta`
  - Text: `User updated file: {path}`
  - Meta: `{ path, operation: 'user_edit' }`
- **Crucial:** Need `sessionId`.
- **Constraint:** `POST /api/files` currently doesn't take `sessionId`.
- **Update:** Add `sessionId` to `POST` body payload in `useFile.ts` and `route.ts`.

**VALIDATE:** Edit file. Check SQLite `context_entries` for new row.

### Task 4: Update useFile to send SessionID

**Files:**
- Modify `rlm-chat/src/hooks/useFile.ts`
- Modify `rlm-chat/src/components/workspace/SimpleEditor.tsx` (to pass session? No, hook handles it? Hook needs access to session context).

**IMPLEMENT:**
- Update `useFile` to accept `sessionId` (optional).
- Or `useFile` reads from `useSession`? No, circular dependency risk.
- Pass `sessionId` to `SimpleEditor` props, then to `useFile` hook args.

---

## ACCEPTANCE CRITERIA

- [ ] Chat history restores after page reload.
- [ ] User file edits create a visible entry in the RLM Context Store.
- [ ] No regression in file saving or loading.
