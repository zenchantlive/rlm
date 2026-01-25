# Sandbox Enforcement Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Restrict the Agent and Workspace UI to a specific subdirectory (`./workspace`), ensuring complete isolation from the main application code.

**Architecture:**
- **Root:** Change from `process.cwd()` to `path.join(process.cwd(), 'workspace')`.
- **Filesystem:** Create the directory and seed it with a basic structure.

**Tech Stack:** Next.js, Node.js `fs`.

---

### Task 1: Setup Sandbox Directory

**Files:**
- Create: `rlm-chat/workspace/README.md`
- Create: `rlm-chat/workspace/public/index.html` (for preview)

**Step 1: Create Directory**

```bash
mkdir -p rlm-chat/workspace
```

**Step 2: Seed Files**

Create a README explaining this is the agent's playground.

**Step 3: Commit**

```bash
git add rlm-chat/workspace
git commit -m "chore: setup workspace sandbox directory"
```

---

### Task 2: Enforce Sandbox in API

**Files:**
- Modify: `rlm-chat/src/app/api/files/route.ts`

**Step 1: Update Root Logic**

```typescript
const SANDBOX_ROOT = join(process.cwd(), 'workspace');

// In GET/POST:
const root = SANDBOX_ROOT;
```

**Step 2: Ensure Sandbox Exists**

Add check/mkdir in the route or module init? Better to do lazy check.

**Step 3: Commit**

```bash
git add .
git commit -m "feat(api): enforce workspace sandbox root"
```

---

### Task 3: Enforce Sandbox in ToolRuntime

**Files:**
- Modify: `rlm-chat/src/lib/runtime/tool-runtime.ts`

**Step 1: Update Root Logic**

Change `process.cwd()` to `join(process.cwd(), 'workspace')`.

**Step 2: Commit**

```bash
git add .
git commit -m "feat(rlm): enforce workspace sandbox in tools"
```

---

### Task 4: Verify Isolation

**Files:**
- Test: Manual

**Step 1:** Open Workspace UI.
**Step 2:** Verify you ONLY see `README.md` and `public/`, not `src/`.
**Step 3:** Ask Agent: "List files". Verify it only sees the sandbox.

---
