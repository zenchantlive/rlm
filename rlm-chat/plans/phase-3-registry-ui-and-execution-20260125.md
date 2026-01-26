# Implementation Plan: Phase 3 - Task Registry UI & Execution Environment Hardening

## Approach
This phase focuses on the **User Experience of Autonomy** and **Environment Stability**. We need to bridge the gap between the "Hard State" in the database and the user's view, while simultaneously hardening the environment where the code actually runs.

1.  **Frontend Task Registry**: Refactor `ProjectHub.tsx` to consume the `/api/sessions/[sessionId]/tasks` endpoint. This ensures the user sees the *exact* state the engine is using for its mission injection.
2.  **Execution Environment**: Hardening the sandbox preview by implementing an asset proxy to resolve relative dependencies (CSS/JS).
3.  **Linus Principles**:
    *   **Technical Correctness**: Single source of truth (DB) for tasks.
    *   **Performance**: Optimized API polling for UI state.
    *   **Simplicity**: Removal of complex Markdown parsing logic from the React layer.

---

## Steps

### 1. Task API Frontend Integration (30 min)
**Files to modify:**
- `rlm-chat/src/components/status/ProjectHub.tsx`
- `rlm-chat/src/lib/api/frontend-types.ts` (if needed for TaskItem)

**Action:**
Refactor `refreshTodo` to use the new Tasks API. Update `handleToggleTodo` to call the `PATCH` endpoint.

### 2. Sandbox Asset Proxy (40 min)
**Files to create:**
- `rlm-chat/src/app/api/sandbox/[...path]/route.ts`

**Files to modify:**
- `rlm-chat/src/components/workspace/PreviewPanel.tsx`

**Action:**
Implement a catch-all route that serves files from the `./workspace` directory. Update the preview iframe to load its entry point through this proxy so that `<link rel="stylesheet" href="style.css">` resolves correctly.

### 3. Shell Tool Hardening & Logs (30 min)
**Files to modify:**
- `rlm-chat/src/lib/runtime/tool-runtime.ts`
- `rlm-chat/src/components/status/OperationFeed.tsx`

**Action:**
Ensure shell command output is captured and passed back to the engine results so the agent (and user) can see build failures.

---

## Timeline
| Phase | Duration |
|-------|----------|
| Task UI Integration | 30 min |
| Sandbox Asset Proxy | 40 min |
| Shell Hardening | 30 min |
| Testing | 20 min |
| **Total** | **2 hours** |

---

## Rollback Plan
1. Revert `ProjectHub.tsx` to the Markdown-polling version.
2. Restore the original `PreviewPanel.tsx` URL handling.
3. Remove the `sandbox` API route.

---

## Security Checklist
- [x] Path sanitization in sandbox proxy (prevent reading outside workspace).
- [x] Shell command whitelisting enforcement.
- [x] CORS/Iframe security headers.
