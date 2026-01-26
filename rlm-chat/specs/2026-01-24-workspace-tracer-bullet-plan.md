# Workspace Tracer Bullet Plan: End-to-End File Editing

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement a single vertical slice where a user can view a file in the editor, modify it, and save it to disk.

**Architecture:** Vertical Slice (UI -> Hook -> API -> FS).
**Tech Stack:** Next.js, Monaco Editor, Node.js `fs/promises`.

---

### Task 1: The "Save" Slice (Backend + Hook)

**Files:**
- Create: `rlm-chat/src/app/api/files/route.ts`
- Create: `rlm-chat/src/hooks/useFile.ts`
- Test: `rlm-chat/e2e/api-files.spec.ts`

**Step 1: Create minimal Write API**

Implement `POST /api/files` to write content to `process.cwd()`.

```typescript
// src/app/api/files/route.ts
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { path, content } = await request.json();
    if (!path || content === undefined) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
    
    // Security: Simple root check for now
    const fullPath = join(process.cwd(), path);
    if (!fullPath.startsWith(process.cwd())) return NextResponse.json({ error: 'Invalid path' }, { status: 403 });

    await writeFile(fullPath, content, 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
```

**Step 2: Create minimal Frontend Hook**

```typescript
// src/hooks/useFile.ts
import { useState } from 'react';

export function useFile() {
  const [isSaving, setIsSaving] = useState(false);

  const saveFile = async (path: string, content: string) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, content }),
      });
      if (!res.ok) throw new Error('Failed to save');
      return true;
    } finally {
      setIsSaving(false);
    }
  };

  return { saveFile, isSaving };
}
```

**Step 3: Verify with Playwright API Test**

```typescript
// e2e/api-files.spec.ts
import { test, expect } from '@playwright/test';
import { readFile, unlink } from 'fs/promises';
import { join } from 'path';

test('API: Save file end-to-end', async ({ request }) => {
  const testPath = 'test-tracer.txt';
  const content = 'Hello Tracer Bullet';
  
  const response = await request.post('/api/files', {
    data: { path: testPath, content }
  });
  
  expect(response.ok()).toBeTruthy();
  
  // Verify on disk
  const onDisk = await readFile(join(process.cwd(), testPath), 'utf-8');
  expect(onDisk).toBe(content);
  
  // Cleanup
  await unlink(join(process.cwd(), testPath));
});
```

**Step 4: Run Test**

`npx playwright test e2e/api-files.spec.ts`

**Step 5: Commit**

```bash
git add .
git commit -m "feat(tracer): implement save file vertical slice (api + hook + test)"
```

---

### Task 2: The "Read" Slice (Backend + Hook)

**Files:**
- Modify: `rlm-chat/src/app/api/files/route.ts`
- Modify: `rlm-chat/src/hooks/useFile.ts`
- Modify: `rlm-chat/e2e/api-files.spec.ts`

**Step 1: Add Read to API**

```typescript
// src/app/api/files/route.ts (Add GET)
import { readFile } from 'fs/promises';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const path = searchParams.get('path');
  
  if (!path) return NextResponse.json({ error: 'Missing path' }, { status: 400 });
  
  try {
    const fullPath = join(process.cwd(), path);
    // Security check...
    const content = await readFile(fullPath, 'utf-8');
    return NextResponse.json({ content });
  } catch (error) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }
}
```

**Step 2: Add Read to Hook**

```typescript
// src/hooks/useFile.ts
// Add loadFile function...
const loadFile = async (path: string) => {
  const res = await fetch(`/api/files?path=${path}`);
  if (!res.ok) throw new Error('Failed to load');
  const data = await res.json();
  return data.content;
};
```

**Step 3: Update Test**

Add a test case that saves a file, then reads it back via API, then deletes it.

**Step 4: Commit**

```bash
git add .
git commit -m "feat(tracer): implement read file vertical slice"
```

---

### Task 3: The "Editor" Slice (UI + Integration)

**Files:**
- Modify: `rlm-chat/package.json` (Add `@monaco-editor/react`)
- Create: `rlm-chat/src/components/workspace/SimpleEditor.tsx`
- Modify: `rlm-chat/src/app/page.tsx` (Add the Editor to the page for testing)

**Step 1: Install Monaco**

`npm install @monaco-editor/react`

**Step 2: Create Editor Component**

Connects `useFile` to `MonacoEditor`.

```tsx
// src/components/workspace/SimpleEditor.tsx
'use client';
import { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { useFile } from '@/hooks/useFile';

export function SimpleEditor({ initialPath }: { initialPath: string }) {
  const { loadFile, saveFile, isSaving } = useFile();
  const [content, setContent] = useState('');
  
  useEffect(() => {
    loadFile(initialPath).then(setContent).catch(console.error);
  }, [initialPath]);

  const handleSave = () => {
    saveFile(initialPath, content);
  };

  return (
    <div className="h-[500px] border border-gray-700 flex flex-col">
      <div className="flex justify-between p-2 bg-gray-900 text-white">
        <span>{initialPath}</span>
        <button 
          onClick={handleSave} 
          disabled={isSaving}
          className="px-3 py-1 bg-blue-600 rounded text-sm disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save'}
        </button>
      </div>
      <Editor 
        height="100%" 
        theme="vs-dark"
        defaultLanguage="typescript"
        value={content}
        onChange={(val) => setContent(val || '')}
      />
    </div>
  );
}
```

**Step 3: Mount in Page (Temporary)**

In `src/app/page.tsx`, import `SimpleEditor` and render it pointing to a test file (e.g., `package.json`).

**Step 4: Verify Manually**
- Open browser.
- See `package.json` content in editor.
- Edit it (add a space).
- Click Save.
- Check disk to confirm change.

**Step 5: Commit**

```bash
git add .
git commit -m "feat(tracer): implement editor ui end-to-end"
```
