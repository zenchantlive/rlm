# Frontend Design Spec: The "Refined Industrial" Studio

**Date:** 2026-01-24
**Status:** DRAFT
**Author:** Brainstormer Agent

## 1. Vision & Metaphor

The application acts as a **Creative Studio** for software development.
-   **The Lobby (Chat):** A warm, inviting space for discussion, planning, and high-level direction.
-   **The Workshop (Workspace):** A precision engineering environment for execution, verification, and detailed editing.

This duality solves the tension between **Simplicity** (Creative Non-Coder) and **Transparency** (Power Developer).

## 2. User Experience

### 2.1 The "Pulse" (Chat Experience)
Instead of exposing raw JSON logs or hiding activity completely, we use **Pulse Notes**.

*   **Visualization:** Small, pill-shaped indicators inline with the chat stream.
*   **States:**
    *   🔵 **Thinking:** Soft blue glow (Planning, Reasoning).
    *   🟠 **Searching:** Amber pulse (Retrieving context, RLM Search).
    *   🟢 **Writing:** Green steady light (Generating code, File I/O).
*   **Interaction:**
    *   *Hover:* Tooltip summary (e.g., "Reading `src/app/page.tsx`").
    *   *Click:* Expands a detailed "Thought Trace" card (Future/Power User).

### 2.2 The "Workshop" (Workspace Experience)
The Workspace is not always visible. It is **spawned** when work begins.

*   **Trigger:** "Open Workspace" button or auto-open on code generation.
*   **Transition:** Smooth drawer slide-out from the right (or split-pane reveal).
*   **Layout:** 3-Panel Grid (Resizable via `react-resizable-panels`).
    1.  **File Tree (Left):** Navigation.
    2.  **Editor (Center):** Monaco Editor. "Lightweight Edit" mode.
    3.  **Preview/Terminal (Right/Bottom):** Live Web Preview (iframe) and Agent Command Stream.

## 3. Visual Identity: "Refined Industrial"

*   **Theme:** Dark Mode Default.
*   **Backgrounds:** Deep Charcoal (`#111111`) to Soft Black (`#0A0A0A`).
*   **Borders:** Subtle, high-precision (`#333333`).
*   **Typography:**
    *   **Headers:** *Space Grotesk* (Character, Technical feel).
    *   **UI Text:** *Inter* (Legibility).
    *   **Code:** *JetBrains Mono* (Developer standard).
*   **Accents:**
    *   **Action:** Electric Blue (`#3B82F6`).
    *   **Success:** Emerald Green (`#10B981`).
    *   **Warning/Search:** Amber (`#F59E0B`).

## 4. Technical Implementation (MVP)

### 4.1 Dependencies to Add
```json
{
  "dependencies": {
    "lucide-react": "Icons",
    "@monaco-editor/react": "Code Editor",
    "react-resizable-panels": "VS Code-like Layouts",
    "clsx": "Class merging",
    "tailwind-merge": "Class merging"
  }
}
```

### 4.2 Component Architecture

```mermaid
graph TD
    App --> Layout
    Layout --> Sidebar(Chat)
    Layout --> WorkspaceDrawer
    WorkspaceDrawer --> ResizablePanelGroup
    ResizablePanelGroup --> FileTree
    ResizablePanelGroup --> CodeEditor(Monaco)
    ResizablePanelGroup --> PreviewTabs
    PreviewTabs --> WebPreview(Iframe)
    PreviewTabs --> TerminalStream
```

## 5. Tracer Bullet Plan (MVP)

To validate this design efficiently:
1.  **Install Deps:** Add the UI libraries.
2.  **Scaffold Layout:** Create the split-pane structure.
3.  **Implement Pulse:** Create a dummy chat with "Pulse" animations to test the "feel".
4.  **Implement Editor:** Embed Monaco and test basic file opening/editing.
5.  **Implement Preview:** Basic iframe rendering.

**Success Criteria:**
-   [ ] Non-coder feels the "Pulse" is informative but not overwhelming.
-   [ ] Developer can open the Workspace and fix a typo in the Editor.
