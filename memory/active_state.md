# Active State

## Current Status
**Phase 1: Core Backend Functions** - Complete
**Phase 2: RLM Engine & Orchestration** - Complete
**Phase 3: API Routes** - Complete
**Phase 4: Frontend UI** - Complete (with gaps below)
**Phase 5: Integration** - In Progress

## Session: 2026-01-22/23 - Debugging & Fixes

### What Was Fixed

1. **401 API Key Error** - User had invalid/old OpenRouter API key

2. **Empty Chat Responses** - SSE `final_answer` event only sent `answerLength`, not actual answer
   - Fixed: `route.ts` now sends `answer` field
   - Fixed: `useChat.ts` `onFinalAnswer` handler updates message content

3. **Tool Parameter Mismatch (ROOT CAUSE of infinite loop)**
   - `rlm-engine.ts` used snake_case (`args.entry_id`) but tool definitions use camelCase (`entryId`)
   - Fixed: Updated `dispatchToolCall` to use correct parameter names
   - Fixed: Added validation in `tool-runtime.ts` for invalid entryIds

4. **Endless Message Re-submission**
   - POST `/chat` returned SSE stream but client expected JSON (10s timeout)
   - Fixed: POST now returns JSON immediately, runs engine in background
   - Events broadcast only to GET SSE subscribers

5. **Compaction Disabled** - Pure RLM doesn't need pre-computed summaries
   - Set `compactionTriggered = false` in `rlm-engine.ts`

6. **File Upload Regex** - Didn't allow dots in filenames
   - Fixed: `SOURCE_REGEX = /^[a-zA-Z0-9_\-. ()[\]]+$/`

### Current Architecture

```
Message Storage:
- User queries -> context_store as `turn_user` entries
- Assistant responses -> context_store as `turn_assistant` entries
- Uploaded files -> context_store as `doc_chunk` entries
- All persisted in SQLite: data/rlm-chat.db

Frontend State:
- useChat.messages[] -> EPHEMERAL (in-memory, lost on refresh)
- No history loading from context store yet
```

### What's Still Missing

1. **Chat History Persistence on Frontend**
   - Messages array in `useChat` is ephemeral
   - Need: Load `turn_user`/`turn_assistant` entries on session init
   - API exists: `GET /api/sessions/[sessionId]/context/entries`

2. **Session Deletion** - Returns `false` always (placeholder)

3. **Transaction Safety** - Async ops in sync transaction boundary

### Key Files Modified This Session

| File | Change |
|------|--------|
| `src/lib/engine/rlm-engine.ts` | Fixed parameter names, disabled compaction, added logging |
| `src/app/api/sessions/[sessionId]/chat/route.ts` | Fixed SSE to send answer, POST returns JSON |
| `src/hooks/useChat.ts` | Fixed onFinalAnswer handler |
| `src/hooks/useSSE.ts` | Added 'complete' event handling |
| `src/lib/api/types.ts` | Added 'complete' to SSEEventType |
| `src/lib/runtime/tool-runtime.ts` | Added entryId validation, logging |
| `src/lib/agent/prompts.ts` | Better tool usage guidance |
| `src/lib/agent/tools.ts` | Clarified entryId requirements |
| `src/app/api/sessions/[sessionId]/context/upload/route.ts` | Fixed filename regex |

## Next Actions

1. **Load chat history on frontend** - Fetch `turn_user`/`turn_assistant` from context store on session init
2. Test the current fixes work end-to-end
3. Implement session deletion

## Commands

```bash
cd rlm-chat
npm rebuild better-sqlite3  # After switching WSL<->PowerShell
npx next dev --port 3000    # Start dev server (use Node, NOT bun)
./node_modules/.bin/vitest.exe run  # Run tests on Windows
```

## Context to Remember

- **DO NOT use `bun run dev`** - Bun doesn't support better-sqlite3
- Messages persist in SQLite but frontend doesn't load them yet
- SSE: GET connection receives events, POST just triggers run
- Tool IDs use camelCase (entryId, maxChars), not snake_case

---

**Last Updated:** 2026-01-23T07:15:00Z
