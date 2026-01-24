# 🧠 MEMORY_SYSTEM.md - Operating Instructions

This file defines HOW the AI assistant should interact with the Memory System.

## 🔄 Core Loop

1.  **Start of Session**:
    *   **Action**: Read all files in `/memory/`.
    *   **Goal**: Orient yourself to the project status, architecture, and current objectives.
    *   **Command**: `cat memory/*.md` (or equivalent tool usage).

2.  **During Execution**:
    *   **Action**: Consult `system_patterns.md` when encountering uncertain architectural choices.
    *   **Action**: Create an ADR in `adr/` if a significant architectural decision is made (e.g., choosing a specific library for a major feature).
    *   **Action**: Update `MOCK_VS_REAL_AUDIT.md` if you implement a feature that was previously mocked.

3.  **End of Session**:
    *   **Action**: Update `active_state.md`.
    *   **Goal**: Record what was completed, what is in progress, and exactly what the next steps are.
    *   **Content**:
        *   **Current Status**: High-level summary.
        *   **Recent Accomplishments**: Bullet points of completed tasks.
        *   **Next Steps**: Specific, actionable items for the next session.
        *   **Open Questions/Blockers**: Anything preventing progress.

## 📝 File-Specific Instructions

### `project_brief.md`
*   **Keep it high-level**: This is the "elevator pitch" and architectural overview.
*   **Sync with Specs**: Ensure it aligns with `.kiro/specs/rlm-chat-system/`.

### `active_state.md`
*   **Be specific**: Don't just say "Worked on UI". Say "Implemented ChatInterface component with SSE streaming hooks".
*   **Update often**: Ideally at every logical task boundary if the session is long.

### `system_patterns.md`
*   **Capture wisdom**: If you spent 30 minutes debugging a weird Tailwind v4 config issue, record the fix here so future-you doesn't suffer the same fate.
*   **Define standards**: "We use Zod for all API validation" - explicit rules go here.

### `MOCK_VS_REAL_AUDIT.md`
*   **Be honest**: It's okay if things are mocked. It's dangerous if we *think* they are real when they aren't.
*   **Binary states**: `[Real]` or `[Mock]`. Partial implementations should be noted as `[Partial]`.

## 🚫 Anti-Patterns

*   **Do not** put temporary scratchpad notes here. Use `active_state.md` for current context, but keep it clean.
*   **Do not** duplicate code here. Reference files by path.
*   **Do not** hallucinate progress. Only mark things done if they are verified.
