# Root Cause Analysis: Editor Infinite Refresh Loop

## Issue Summary

- **Title**: Workspace Editor Refreshes Infinitely
- **Severity**: Critical (Blocks Feature)
- **Status**: Identified

## Problem Description

When opening the Workspace tab, the editor constantly refreshes the file content, causing flickering and preventing any edits. The network tab shows `GET /api/files` requests firing continuously in a loop.

**Expected Behavior:**
File loads once on mount (or path change) and stays stable.

**Actual Behavior:**
File loads -> State Updates -> Re-render -> File loads again...

## Root Cause

### Analysis

The `SimpleEditor` component uses a `useEffect` hook to load the file content. This effect depends on `[initialPath, loadFile]`.

The `loadFile` function is provided by the `useFile` hook.
However, in `useFile.ts`, `loadFile` is defined as a standard async function inside the component body **without `useCallback`**.

```typescript
// src/hooks/useFile.ts
export function useFile() {
  // ...
  // Re-created on every render!
  const loadFile = async (path: string) => { ... }
  // ...
  return { loadFile, ... };
}
```

**The Cycle:**
1. `SimpleEditor` mounts.
2. `useEffect` calls `loadFile`.
3. `loadFile` sets `isLoading` state (in `useFile`? No, `useFile` has local state).
   *Wait, `useFile` state is local to the hook instance.*
   
   Actually, `SimpleEditor` re-renders when `loadFile` completes because it calls `setContent`.
   
   Cycle:
   1. `SimpleEditor` renders. Gets `loadFile` (ID: A).
   2. `useEffect` runs (dep: A). Calls `loadFile(A)`.
   3. `loadFile` finishes, calls `setContent`.
   4. `SimpleEditor` re-renders (State Change). Gets `loadFile` (ID: B).
   5. `useEffect` runs (dep: B != A). Calls `loadFile(B)`.
   6. Repeat.

### Affected Components
- `rlm-chat/src/hooks/useFile.ts`
- `rlm-chat/src/components/workspace/SimpleEditor.tsx`

## Proposed Fix

Wrap `loadFile` and `saveFile` in `useCallback` within `useFile.ts`.

```typescript
const loadFile = useCallback(async (path: string) => {
  // ...
}, []);
```

This ensures the function identity remains stable across renders unless dependencies change.

## Verification

1. Apply fix.
2. Open Workspace.
3. Observe Network tab - should see exactly **one** GET request per file.
