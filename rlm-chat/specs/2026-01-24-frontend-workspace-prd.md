# Frontend Workspace PRD: The "Refined Industrial" Studio

**Date:** 2026-01-24
**Status:** DRAFT
**Author:** Brainstormer Agent

## 1. Executive Summary
The RLM Chat frontend will evolve from a simple chat interface into a "Creative Studio" for software development. This new interface bridges the gap between non-technical "Creatives" and technical "Power Users" by introducing a **Dual-Mode Interface**:
1.  **The Lobby (Chat):** A friendly, accessible space for discussion, leveraging "Pulse" animations to show progress without overwhelming detail.
2.  **The Workshop (Workspace):** A precision engineering environment for execution, editing, and verification, available on demand.

The MVP (Tracer Bullet) focuses on establishing the split-pane architecture and the "Pulse" visualization, proving we can serve both audiences simultaneously.

## 2. Mission
To provide an infinite-context coding agent interface that is **accessible by default** but **transparent on demand**, allowing users to move seamlessly from high-level intent to low-level verification.

**Core Principles:**
*   **Progressive Disclosure:** Complexity is hidden until requested.
*   **Trust through Visibility:** Users must *feel* the agent working (Pulse) and *see* the results (Workspace).
*   **Refined Industrial:** The aesthetic combines the warmth of a creative tool with the precision of an IDE.

## 3. Target Users
*   **The Creative Non-Coder:** Needs simplicity, confidence, and to see their idea come to life without touching code.
*   **The Power Developer:** Needs transparency, access to logs/context, and the ability to intervene/edit code manually.

## 4. MVP Scope (Tracer Bullet)

### ✅ In Scope (Core Functionality)
*   **Pulse UI:** "Thinking/Action" status indicators in the chat stream (Blue/Amber/Green states).
*   **Studio Layout:** A collapsible, resizable split-pane system (Chat | Workspace).
*   **Workspace Panels:**
    *   **File Tree:** Read-only navigation of the project structure.
    *   **Editor:** Monaco Editor instance for viewing/editing files.
    *   **Preview:** Live `iframe` rendering of the target application.
*   **State Management:** Toggling the Workspace open/closed.

### ❌ Out of Scope (Future)
*   Full Terminal Emulation (xterm.js) - We will use a simple log stream for now.
*   Complex IDE features (LSP, Multi-cursor, Extensions).
*   Drag-and-drop file manipulation.
*   Context/Trace Visualization (migrating existing tabs into the Workspace).

## 5. User Stories
*   **As a Non-Coder**, I want to see a "Pulse" when the agent is working, so I know it hasn't crashed.
*   **As a Non-Coder**, I want to see a live preview of my app updates without looking at code.
*   **As a Developer**, I want to click "Open Workspace" to inspect the file the agent just changed.
*   **As a Developer**, I want to fix a small typo in the Editor and save it, so I don't have to wait for the agent to correct itself.

## 6. Core Architecture & Patterns
*   **Layout Engine:** `react-resizable-panels` to manage the Chat/Workspace split.
*   **Editor:** `@monaco-editor/react` for the code surface.
*   **State:** Reuse `useChat` for the "Pulse" (derived from `isProcessing` and `toolCalls`). Add `useWorkspace` for layout state.
*   **Styling:** Tailwind CSS with a "Refined Industrial" theme (Dark mode, subtle borders).

## 7. Technology Stack
*   **Frontend:** Next.js 14+ (App Router)
*   **Styling:** Tailwind CSS v4
*   **Icons:** Lucide React
*   **Editor:** Monaco Editor
*   **Layout:** React Resizable Panels

## 8. Success Criteria
*   [ ] **Pulse:** The chat shows distinct animations for "Thinking" vs "Tool Use".
*   [ ] **Layout:** The Workspace can be opened/closed and resized smoothly.
*   [ ] **Editor:** A user can open a file, edit text, and the change is persisted (mocked or real).
*   [ ] **Preview:** The iframe loads the target URL successfully.

## 9. Implementation Phases
1.  **Dependencies & Setup:** Install libraries, configure Tailwind theme.
2.  **Lobby (Chat) Upgrade:** Implement "Pulse" indicators in `MessageList`.
3.  **Workspace Scaffold:** Build the Drawer and Resizable Panels.
4.  **Editor & Preview:** Integrate Monaco and Iframe.
5.  **Integration:** Wire up the "Open Workspace" button in Chat to trigger the Drawer.

## 10. Risks & Mitigations
*   **Risk:** Monaco Editor is too heavy and slows down the initial load.
    *   *Mitigation:* Lazy load the Workspace component.
*   **Risk:** "Pulse" animations feel frantic or distracting.
    *   *Mitigation:* Use subtle CSS transitions and debounce state changes.
