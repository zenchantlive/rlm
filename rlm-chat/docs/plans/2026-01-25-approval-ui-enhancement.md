# Approval & Plan Editing UI Implementation Plan

> **For Gemini:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Close the User-in-the-Loop feedback cycle by allowing users to edit proposed plans/specs directly and provide textual feedback to the agent.

**Architecture:**
1.  **State Management**: Elevate `activeTab` and `selectedFile` to a context or shared state if needed, or pass setters to `ProjectHub`.
2.  **Navigation**: The "Edit" button in `ProjectHub` will switch the UI to the 'workspace' tab and automatically select the most recent file in `specs/` or `plans/`.
3.  **Feedback Loop**: Add a "Request Changes" input in the approval gate to allow NLP-based plan refinement without clicking "Approve".

**Tech Stack:** React 19, Lucide Icons, Tailwind CSS.

---

### Task 1: Shared Workspace State in Home

**Files:**
- Modify: `rlm-chat/src/app/page.tsx`

**Step 1: Update Home to pass tab/file setters to ChatInterface**
The `Home` component already owns `activeTab` and `selectedFile`. We need to pass these to `ChatInterface` so it can pass them to `ProjectHub`.

---

### Task 2: Implement "Edit" Navigation in ProjectHub

**Files:**
- Modify: `rlm-chat/src/components/status/ProjectHub.tsx`
- Modify: `rlm-chat/src/components/chat/ChatInterface.tsx`

**Step 1: Update ProjectHub to use the onEditPlan callback**
The `onEditPlan` callback should now trigger a search for the most recent spec/plan and switch the view.

---

### Task 3: "Request Changes" Feedback UI

**Files:**
- Modify: `rlm-chat/src/components/status/ProjectHub.tsx`

**Step 1: Add a text input and "Submit Feedback" button to the Approval Gate**
Allow the user to type "Actually, make the calculator use a grid layout" and send it as a chat message, which will clear the `awaiting_approval` state and trigger a re-plan.

---

### Task 4: Auto-Select Latest Plan Logic

**Files:**
- Create: `rlm-chat/src/lib/utils/workspace-utils.ts`

**Step 1: Write utility to find the most recently modified file in specs/plans**
Used by the "Edit" button to provide a "Magic Jump" to the file being proposed.

---

## Verification Criteria
1.  Clicking "Edit" on a Plan Pending gate switches to Workspace tab.
2.  The relevant `.md` file is automatically selected in the FileTree and Editor.
3.  Typing into a new "Feedback" box and hitting Enter sends a message to the agent and clears the gate.
