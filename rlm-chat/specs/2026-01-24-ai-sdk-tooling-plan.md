# AI SDK Tooling Tracer Bullet Plan (Integrated)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Integrate a `list_files` tool into the existing RLM Engine and render it in the chat UI.

**Architecture:**
- **Backend:** Register tool in `REPL_TOOLS`, handle in `RLMEngine.dispatchToolCall`.
- **Frontend:** Update `ChatInterface` to render the custom operation type.

**Tech Stack:** Existing RLM Engine, Zod, React.

---

### Task 1: Backend Tool Integration

**Files:**
- Create: `rlm-chat/src/lib/tools/fs-tools.ts`
- Modify: `rlm-chat/src/lib/agent/tools.ts` (Add definition)
- Modify: `rlm-chat/src/lib/engine/rlm-engine.ts` (Add dispatch logic)
- Modify: `rlm-chat/src/lib/runtime/tool-runtime.ts` (Implement runtime logic)

**Step 1: Define Tool Implementation in Runtime**

Modify `ToolRuntime` to add `list_files`.

```typescript
// src/lib/runtime/tool-runtime.ts
// Add method:
async list_files(path: string = '.'): Promise<{ files: string[] }> {
    const root = process.cwd();
    const fullPath = join(root, path);
    if (!fullPath.startsWith(root)) throw new Error('Access denied');
    const files = await readdir(fullPath);
    return { files };
}
```

**Step 2: Add Tool Definition**

```typescript
// src/lib/agent/tools.ts
export const REPL_TOOLS: ToolDefinition[] = [
    // ... existing tools
    {
        type: 'function',
        function: {
            name: 'list_files',
            description: 'List files in the current directory.',
            parameters: {
                type: 'object',
                properties: {
                    path: { type: 'string', description: 'Relative path to list (default: .)' }
                }
            }
        }
    }
];
```

**Step 3: Update Dispatcher**

```typescript
// src/lib/engine/rlm-engine.ts
// In dispatchToolCall switch:
case 'list_files':
    return toolRuntime.list_files(args.path as string);
```

**Step 4: Commit**

```bash
git add .
git commit -m "feat(backend): register list_files tool in RLM engine"
```

---

### Task 2: Frontend Tool Rendering

**Files:**
- Modify: `rlm-chat/src/app/page.tsx` (Update Operations list rendering)
- Create: `rlm-chat/src/components/chat/tools/FileListTool.tsx`

**Step 1: Create Component**

(Same as previous plan)

**Step 2: Update Page Rendering**

In `src/app/page.tsx`, where `operations` are mapped, check if `op.type === 'list_files'`.

**Step 3: Commit**

```bash
git add .
git commit -m "feat(ui): render list_files tool results"
```