# Tracer 5: Live Preview Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Provide a live preview of the files created by the agent in the sandbox.

**Architecture:**
- **Server:** `GET /api/sandbox/[...path]` serves static files from `workspace/`.
- **Frontend:** `PreviewPanel` iframe points to this route.
- **Layout:** 3-Pane Grid (Sidebar | Editor | Preview).

**Tech Stack:** Next.js Route Handlers, mime-types (or basic mapping).

---

### Task 1: Sandbox File Server

**Files:**
- Create: `rlm-chat/src/app/api/sandbox/[...path]/route.ts`
- Test: `rlm-chat/src/app/api/sandbox/route.test.ts`

**Step 1: Implement Route**

```typescript
// src/app/api/sandbox/[...path]/route.ts
import { readFile, stat } from 'fs/promises';
import { join, extname } from 'path';
import { NextResponse } from 'next/server';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
};

export async function GET(request: Request, { params }: { params: { path: string[] } }) {
  const { path } = params;
  const relPath = path.join('/');
  
  // Security: Check for traversal (though Next.js params usually safe)
  if (relPath.includes('..')) return new NextResponse('Invalid path', { status: 403 });

  const root = join(process.cwd(), 'workspace');
  const fullPath = join(root, relPath);

  try {
    // Check if exists and is file
    const s = await stat(fullPath);
    if (!s.isFile()) return new NextResponse('Not a file', { status: 404 });

    const content = await readFile(fullPath);
    const ext = extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    return new NextResponse(content, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, must-revalidate',
      },
    });
  } catch {
    return new NextResponse('File not found', { status: 404 });
  }
}
```

**Step 2: Add Test Case**

Test serving `index.html`.

**Step 3: Commit**

```bash
git add .
git commit -m "feat(api): add sandbox file server route"
```

---

### Task 2: Preview Panel UI

**Files:**
- Create: `rlm-chat/src/components/workspace/PreviewPanel.tsx`
- Modify: `rlm-chat/src/app/page.tsx`

**Step 1: Create Component**

```tsx
// src/components/workspace/PreviewPanel.tsx
'use client';
import { useState } from 'react';
import { RefreshCw, ExternalLink } from 'lucide-react';

export function PreviewPanel({ entryFile = 'index.html' }: { entryFile?: string }) {
  const [key, setKey] = useState(0); // Force refresh
  const url = `/api/sandbox/${entryFile}`;

  return (
    <div className="flex flex-col h-full bg-white border-l border-neutral-800">
      <div className="flex items-center justify-between p-2 bg-neutral-100 border-b border-neutral-200">
        <span className="text-xs font-bold text-neutral-500 uppercase tracking-widest font-mono">
          Preview
        </span>
        <div className="flex gap-2">
          <button onClick={() => setKey(k => k + 1)} className="text-neutral-500 hover:text-black">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <a href={url} target="_blank" rel="noreferrer" className="text-neutral-500 hover:text-black">
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
      <iframe 
        key={key}
        src={url} 
        className="flex-1 w-full h-full border-none bg-white"
        sandbox="allow-scripts allow-same-origin" 
      />
    </div>
  );
}
```

**Step 2: Integrate Layout**

Update `page.tsx` to 3 columns.

```tsx
<div className="flex h-full">
  <div className="w-48 ..."><FileTree /></div>
  <div className="flex-1 ..."><SimpleEditor /></div>
  <div className="w-1/3 min-w-[300px] ..."><PreviewPanel /></div>
</div>
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat(ui): implement live preview panel"
```
