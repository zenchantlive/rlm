# Workspace Backend Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement a File System API to support the Workspace Editor's CRUD operations (List, Read, Write).

**Architecture:** Next.js API Routes using Node.js `fs/promises`. Restricted to the project root for safety.

**Tech Stack:** Next.js, Node.js `fs`.

---

### Task 1: File API Route (List & Read)

**Files:**
- Create: `rlm-chat/src/app/api/files/route.ts`

**Step 1: Implement GET handler**

Support two modes: `?action=list` (recursive file tree) and `?action=read&path=filename`.

```typescript
// src/app/api/files/route.ts
import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import { NextResponse } from 'next/server';

const ROOT = process.cwd(); // Secure this to a specific data dir if needed

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');
  const path = searchParams.get('path');

  if (action === 'list') {
    // Basic recursive list (can be optimized later)
    const files = await readdir(ROOT, { recursive: true });
    return NextResponse.json({ files });
  }

  if (action === 'read' && path) {
    const fullPath = join(ROOT, path);
    // TODO: Add path traversal protection
    const content = await readFile(fullPath, 'utf-8');
    return NextResponse.json({ content });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
```

**Step 2: Commit**

```bash
git add rlm-chat/src/app/api/files/route.ts
git commit -m "feat(api): add file list and read endpoints"
```

---

### Task 2: File API Route (Write)

**Files:**
- Modify: `rlm-chat/src/app/api/files/route.ts`

**Step 1: Implement POST handler**

Allow saving file content.

```typescript
export async function POST(request: Request) {
  const { path, content } = await request.json();
  const fullPath = join(ROOT, path);
  
  // TODO: Add path traversal protection
  await writeFile(fullPath, content, 'utf-8');
  return NextResponse.json({ success: true });
}
```

**Step 2: Commit**

```bash
git add rlm-chat/src/app/api/files/route.ts
git commit -m "feat(api): add file write endpoint"
```

---

### Task 3: Security & Path Validation

**Files:**
- Create: `rlm-chat/src/lib/utils/fs-security.ts`
- Modify: `rlm-chat/src/app/api/files/route.ts`

**Step 1: Implement path check**

Ensure requested paths stay within the project root.

```typescript
// src/lib/utils/fs-security.ts
import { resolve, normalize } from 'path';

export function validatePath(path: string, root: string) {
  const fullPath = resolve(root, path);
  if (!fullPath.startsWith(normalize(root))) {
    throw new Error('Path traversal detected');
  }
  return fullPath;
}
```

**Step 2: Integrate into Route**

Apply `validatePath` to all file operations.

**Step 3: Commit**

```bash
git add .
git commit -m "security: add path traversal protection for file api"
```
