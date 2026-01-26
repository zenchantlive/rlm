# RLM Core Integration Tracer Bullet Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Empower the RLM Agent to autonomously read, reason about, and modify files on disk, ensuring all data flows through the RLM Context Store (SQLite) to maintain "Infinite Context".

**Architecture:**
- **Unified Tooling:** Register FS tools in `REPL_TOOLS`.
- **RLM Runtime:** `ToolRuntime` executes FS actions and **persists results to ContextStore**.
- **Data Flow:** Large file reads return *Entry IDs*, not raw text, forcing the model to use retrieval tools.

**Tech Stack:** RLM Engine, TypeScript, Node.js `fs/promises`.

---

### Task 1: Register Core Tools with Context Awareness

**Files:**
- Modify: `rlm-chat/src/lib/agent/tools.ts`
- Modify: `rlm-chat/src/lib/runtime/tool-runtime.ts`
- Modify: `rlm-chat/src/lib/engine/rlm-engine.ts`

**Step 1: Add Tool Definitions**

Add `read_file` and `write_file` to `REPL_TOOLS`.

```typescript
// src/lib/agent/tools.ts
{
    name: 'read_file',
    description: 'Read a file. If small, returns content. If large, stores in context and returns entryId.',
    parameters: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Relative path to the file.' }
        },
        required: ['path']
    }
},
{
    name: 'write_file',
    description: 'Write content to a file. Overwrites existing content.',
    parameters: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Relative path to the file.' },
            content: { type: 'string', description: 'The full content to write.' }
        },
        required: ['path', 'content']
    }
}
```

**Step 2: Implement Runtime Logic (The RLM Pattern)**

Update `ToolRuntime` to store read content in `ContextStore`.

```typescript
// src/lib/runtime/tool-runtime.ts
// Add read_file method
async read_file(sessionId: string, path: string) {
    // ... security check ...
    const content = await readFile(fullPath, 'utf-8');
    
    // RLM Persistence
    const entry = await this.contextStore.addEntry({
        sessionId,
        type: 'doc_chunk',
        text: content,
        meta: { path, source: 'read_file' }
    });

    // Budget tracking
    this.budget.recordSubcall(0, content.length); 

    // Hybrid Return Strategy
    if (content.length > 2000) {
        return { 
            status: "stored_large", 
            entryId: entry.entryId, 
            message: "Content too large for prompt. Stored in context. Use get_entry or search_terms to retrieve."
        };
    }
    
    return { 
        status: "read", 
        content, 
        entryId: entry.entryId 
    };
}

async write_file(sessionId: string, path: string, content: string) {
    // ... security check ...
    await writeFile(fullPath, content);
    
    // Store the WRITE action as a context entry too?
    // Yes, to maintain history of what was changed.
    await this.contextStore.addEntry({
        sessionId,
        type: 'system_meta',
        text: `Wrote file ${path} (${content.length} chars)`,
        meta: { path, operation: 'write_file' }
    });

    this.budget.recordSubcall(content.length, 0);
    return { success: true, path };
}
```

**Step 3: Update Dispatcher**

Wire `read_file` and `write_file` in `RLMEngine.dispatchToolCall`.

**Step 4: Commit**

```bash
git add .
git commit -m "feat(rlm): integrate fs tools with context store persistence"
```

---

### Task 2: Teach the Agent (Prompt Engineering)

**Files:**
- Modify: `rlm-chat/src/lib/agent/prompts.ts`

**Step 1: Update System Prompt**

Add instructions on handling "Stored Entries".

```typescript
// src/lib/agent/prompts.ts
export const ROOT_SYSTEM_PROMPT = `
...
## FILE SYSTEM
- Use 'read_file' to inspect. 
- If 'read_file' returns an entryId (for large files), you MUST use 'get_entry' or 'window_entry' to see the content.
- Do not hallucinate file content.
...
`;
```

**Step 2: Commit**

```bash
git add .
git commit -m "feat(rlm): update prompts for RLM data flow"
```

---

### Task 3: Verify RLM Loop

**Files:**
- Test: Manual E2E

**Step 1:** Create `public/large-test.txt` (5KB of text).
**Step 2:** Ask Agent: "What is the 500th word in public/large-test.txt?"
**Step 3:** Verify Trace: 
    - Agent calls `read_file` -> Returns "Stored... ID: X"
    - Agent calls `get_entry(X)` or `window_entry(X)` -> Returns text.
    - Agent answers.

**Step 4: Commit**

```bash
git add .
git commit -m "test(rlm): verify large file retrieval flow"
```