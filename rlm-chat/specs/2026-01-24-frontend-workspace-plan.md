# Frontend Workspace Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement the "Refined Industrial" Studio interface with Pulse animations and a split-pane Workspace.

**Architecture:** Next.js App Router, using `react-resizable-panels` for the layout and `@monaco-editor/react` for the editor. State managed via React Context (`WorkspaceContext`).

**Tech Stack:** Next.js, Tailwind CSS, Lucide React, Monaco Editor, React Resizable Panels.

---

### Task 1: Dependencies & Theme Setup

**Files:**
- Modify: `rlm-chat/package.json`
- Modify: `rlm-chat/src/app/globals.css` (or equivalent theme file)
- Create: `rlm-chat/src/lib/theme.ts` (Theme constants)

**Step 1: Install Dependencies**

```bash
cd rlm-chat
npm install lucide-react @monaco-editor/react react-resizable-panels clsx tailwind-merge
```

**Step 2: Define Theme Constants**

Create `src/lib/theme.ts` to export common colors/classes for the "Refined Industrial" look.

```typescript
export const THEME = {
  bg: {
    app: 'bg-[#0A0A0A]',
    panel: 'bg-[#111111]',
    active: 'bg-[#1A1A1A]',
  },
  border: 'border-[#333333]',
  accent: {
    blue: 'text-[#3B82F6]',
    amber: 'text-[#F59E0B]',
    green: 'text-[#10B981]',
  }
};
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat(ui): add workspace dependencies and theme constants"
```

---

### Task 2: Pulse Indicator Component

**Files:**
- Create: `rlm-chat/src/components/ui/PulseIndicator.tsx`
- Test: `rlm-chat/src/components/ui/PulseIndicator.test.tsx` (if setup)

**Step 1: Create Pulse Component**

Implement a small pill component that accepts a state (`thinking` | `searching` | `writing`) and renders the appropriate color/animation.

```tsx
// src/components/ui/PulseIndicator.tsx
import { cn } from '@/lib/utils'; // assume utils exist or use clsx directly

type PulseState = 'thinking' | 'searching' | 'writing';

export function PulseIndicator({ state, label }: { state: PulseState; label?: string }) {
  const colors = {
    thinking: 'bg-blue-500 shadow-blue-500/50',
    searching: 'bg-amber-500 shadow-amber-500/50',
    writing: 'bg-emerald-500 shadow-emerald-500/50',
  };

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 w-fit">
      <div className={cn("w-2 h-2 rounded-full animate-pulse shadow-[0_0_8px]", colors[state])} />
      <span className="text-xs font-medium text-gray-400">{label || state}</span>
    </div>
  );
}
```

**Step 2: Verify Visually (Manual Check or Storybook if avail)**
*Since we don't have Storybook, we will integrate it in the next step to verify.*

**Step 3: Commit**

```bash
git add rlm-chat/src/components/ui/PulseIndicator.tsx
git commit -m "feat(ui): add PulseIndicator component"
```

---

### Task 3: Workspace Layout (Split Pane)

**Files:**
- Create: `rlm-chat/src/components/workspace/WorkspaceLayout.tsx`
- Modify: `rlm-chat/src/app/page.tsx` (To integrate the layout)

**Step 1: Create Workspace Layout**

Use `react-resizable-panels` to create a generic split view.

```tsx
// src/components/workspace/WorkspaceLayout.tsx
'use client';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { ReactNode } from 'react';

export function WorkspaceLayout({ 
  leftPanel, 
  rightPanel, 
  isOpen 
}: { 
  leftPanel: ReactNode; 
  rightPanel: ReactNode; 
  isOpen: boolean 
}) {
  if (!isOpen) return <div className="h-full">{leftPanel}</div>;

  return (
    <PanelGroup direction="horizontal" className="h-full">
      <Panel defaultSize={40} minSize={30}>
        {leftPanel}
      </Panel>
      <PanelResizeHandle className="w-1 bg-[#333] hover:bg-blue-500 transition-colors" />
      <Panel minSize={30}>
        {rightPanel}
      </Panel>
    </PanelGroup>
  );
}
```

**Step 2: Update App Page**

Refactor `app/page.tsx` to use this layout.

```tsx
// simplified pseudo-code for app/page.tsx
export default function Home() {
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);

  return (
    <main className="h-screen bg-[#0A0A0A] text-white">
      <WorkspaceLayout
        isOpen={isWorkspaceOpen}
        leftPanel={<ChatInterface />} // Existing Chat
        rightPanel={<div className="p-10">Workspace Content Placeholder</div>}
      />
      {/* Add a temporary toggle button for testing */}
      <button 
        className="fixed bottom-4 right-4 z-50 px-4 py-2 bg-blue-600 rounded"
        onClick={() => setIsWorkspaceOpen(!isWorkspaceOpen)}
      >
        Toggle Workspace
      </button>
    </main>
  );
}
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat(ui): implement split-pane workspace layout"
```

---

### Task 4: Workspace Panels (Tree, Editor, Preview)

**Files:**
- Create: `rlm-chat/src/components/workspace/EditorPanel.tsx`
- Create: `rlm-chat/src/components/workspace/PreviewPanel.tsx`
- Create: `rlm-chat/src/components/workspace/FileTree.tsx`
- Create: `rlm-chat/src/components/workspace/Studio.tsx` (The container)

**Step 1: Implement Editor Panel**

```tsx
import Editor from '@monaco-editor/react';

export function EditorPanel() {
  return (
    <div className="h-full w-full bg-[#111]">
      <div className="h-10 border-b border-[#333] flex items-center px-4">
        <span className="text-sm text-gray-400">script.ts</span>
      </div>
      <Editor 
        height="calc(100% - 40px)" 
        defaultLanguage="typescript" 
        theme="vs-dark"
        defaultValue="// Agent code goes here..."
      />
    </div>
  );
}
```

**Step 2: Implement Studio Container**

Combine the 3 components into a grid.

```tsx
// src/components/workspace/Studio.tsx
export function Studio() {
  return (
    <div className="h-full flex flex-col">
       {/* Top: Editor + FileTree (Split vertically if needed, for MVP just Editor) */}
       <div className="flex-1 border-b border-[#333]">
         <EditorPanel />
       </div>
       {/* Bottom: Preview */}
       <div className="h-1/3 bg-black">
         <iframe src="http://localhost:3000" className="w-full h-full" />
       </div>
    </div>
  );
}
```

**Step 3: Update Layout**

Replace the placeholder in `page.tsx` with `<Studio />`.

**Step 4: Commit**

```bash
git add .
git commit -m "feat(ui): implement studio panels with monaco editor"
```
