# Tracer 4: File Navigation Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement a file explorer sidebar in the Workspace so users can select and edit any file in the project.

**Architecture:**
- **Backend:** `GET /api/files?action=list` returns recursive file list.
- **Frontend:** `useFile` fetches list. `FileTree` renders it.
- **Layout:** `WorkspaceLayout` (Split Pane) replaces simple `div`.

**Tech Stack:** Next.js, Node.js `fs`, Tailwind CSS.

---

### Task 1: Backend List API

**Files:**
- Modify: `rlm-chat/src/app/api/files/route.ts`
- Test: `rlm-chat/src/app/api/files/route.test.ts`

**Step 1: Implement List Logic**

Update `GET` handler to support `action=list`.

```typescript
// src/app/api/files/route.ts
// Add recursive directory walker
async function getFiles(dir: string, base: string = ''): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const res = join(dir, entry.name);
    const rel = join(base, entry.name);
    if (entry.isDirectory()) {
      // Skip node_modules, .git, .next
      if (['node_modules', '.git', '.next'].includes(entry.name)) return [];
      return getFiles(res, rel);
    } else {
      return rel;
    }
  }));
  return files.flat();
}

// In GET handler:
const action = searchParams.get('action');
if (action === 'list') {
  const files = await getFiles(process.cwd());
  return NextResponse.json({ files });
}
```

**Step 2: Add Test Case**

```typescript
// route.test.ts
it('should list files', async () => {
  const req = new Request('http://localhost/api/files?action=list');
  const res = await GET(req);
  const body = await res.json();
  expect(body.files).toContain('package.json');
});
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat(api): implement recursive file listing"
```

---

### Task 2: Frontend File Tree UI

**Files:**
- Modify: `rlm-chat/src/hooks/useFile.ts`
- Create: `rlm-chat/src/components/workspace/FileTree.tsx`
- Modify: `rlm-chat/src/app/page.tsx`

**Step 1: Update Hook**

Add `listFiles` function to `useFile`.

**Step 2: Create Component**

```tsx
// src/components/workspace/FileTree.tsx
export function FileTree({ onSelect }: { onSelect: (path: string) => void }) {
  const { listFiles } = useFile();
  const [files, setFiles] = useState<string[]>([]);

  useEffect(() => {
    listFiles().then(setFiles);
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-[#111] border-r border-[#333] p-2">
      <div className="text-xs font-bold text-gray-500 mb-2">EXPLORER</div>
      {files.map(file => (
        <div 
          key={file} 
          onClick={() => onSelect(file)}
          className="text-sm text-gray-300 hover:bg-blue-900/30 cursor-pointer px-2 py-1 rounded truncate font-mono"
        >
          {file}
        </div>
      ))}
    </div>
  );
}
```

**Step 3: Integrate in Layout**

Replace `SimpleEditor` in `page.tsx` with a split view.

```tsx
// src/app/page.tsx (Workspace Tab)
<div className="flex h-full">
  <div className="w-64 flex-shrink-0">
    <FileTree onSelect={setSelectedFile} />
  </div>
  <div className="flex-1">
    <SimpleEditor initialPath={selectedFile} />
  </div>
</div>
```

**Step 4: Commit**

```bash
git add .
git commit -m "feat(ui): implement file tree sidebar"
```
