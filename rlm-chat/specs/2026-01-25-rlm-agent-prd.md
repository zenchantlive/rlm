# PRD: RLM Autonomous Engineer (Walking Skeleton)

> **Linus Key Takeaway:** "Talk is cheap. Show me the code." But in an RLM, **"Planning is cheap. Refactoring broken agent code is expensive."** 

## 1. Executive Summary
The RLM Autonomous Engineer is an evolution of the RLM Chat System from a "fragile chatbot" into a robust, state-driven coding agent. It leverages Recursive Language Modeling to maintain infinite context while enforcing a rigorous engineering lifecycle: Specs -> Plans -> Checklists.

The core value proposition is **High-Fidelity Autonomy**. By persisting Git-like Unified Diffs and requiring explicit user gates for implementation plans, the system minimizes "hallucination loops" and maximizes code quality within a secure sandbox.

**MVP Goal**: Ship a "Walking Skeleton" that can autonomously build and preview a multi-file web application through a user-approved implementation plan.

## 2. Mission
To provide developers with an autonomous peer that reasons like a senior engineer, remembers like a Git repository, and executes with precision within a safe environment.

**Core Principles:**
- **Explicit > Implicit**: Intent must be written to disk (Specs/Plans) before execution.
- **Auditability**: Every change is stored as a standard Unified Diff.
- **Safety First**: Hard-root sandbox enforcement prevents accidental system corruption.
- **User-in-the-Loop**: The agent proposes; the human disposes.

## 3. Target Users
- **Primary Persona**: Senior Systems Engineers and Full-Stack Developers.
- **Technical Level**: High. Users expect production-grade code and standard toolchains.
- **Key Need**: An agent that can handle complex multi-file refactors without losing context or breaking existing imports.

## 4. MVP Scope

### Core Functionality
- ✅ **Engineer Mode**: Strict state machine enforcing Spec -> Plan -> Build.
- ✅ **Chat Mode**: Lightweight NLP for brainstorming and clarification.
- ✅ **Git-like Memory**: Storage of `file_diff` entries using standard `jsdiff` format.
- ✅ **User Approval UI**: Explicit "Approve/Reject/Edit" loop for implementation plans.
- ✅ **Multi-file Preview**: Iframe support for resolving CSS/JS dependencies within the sandbox.

### Technical & Integration
- ✅ **Shell Tool**: Controlled execution of `node`, `bun`, and `npm` inside `./workspace`.
- ✅ **RLM Context Store**: SQLite persistence for all turns, diffs, and tool traces.
- ✅ **Sandbox Hardening**: Absolute path resolution and prefix checks.

### Out of Scope (Future)
- ❌ Integrated Git version control (we simulate this with RLM diffs).
- ❌ External API deployments (Vercel/Netlify integration).
- ❌ Multi-agent collaboration (focused on a single "Engineer" peer).

## 5. User Stories
- **Story 1**: As a developer, I want the agent to write a technical spec before coding, so I can catch architectural flaws early.
- **Story 2**: As a developer, I want to see exactly which lines changed in the chat pulse, so I can monitor the agent's progress in real-time.
- **Story 3**: As a developer, I want to edit the agent's proposed plan, so I can guide its execution without rewriting the prompt.
- **Story 4**: As a developer, I want the preview iframe to load my `styles.css` automatically when I create it, so I can see the "pretty" app immediately.
- **Story 5**: As an engineer, I want the agent to use a `TODO.md` as its source of truth, so it doesn't get lost in multi-turn tasks.

## 6. Core Architecture & Patterns
- **Pattern**: Recursive Language Model (RLM). The LLM does not "remember"; it "reads" from a persistent SQLite log via tools.
- **Memory Strategy**: 
    - `turn_user`/`turn_assistant`: Conversation history.
    - `doc_chunk`: Large file content (indexed).
    - `file_diff`: High-fidelity code evolution (Unified Diff format).
    - `system_meta`: Operational logs.
- **State Machine**:
    1. **Brainstorm** (Chat)
    2. **Define** (`/workspace/specs/*.md`)
    3. **Plan** (`/workspace/plans/*.md`) -> **USER GATE**
    4. **Execute** (`/workspace/TODO.md` + Tool Calls)

## 7. Tools & Features

### Tool: `run_shell`
- **Purpose**: Execute terminal commands in the sandbox.
- **Operations**: `exec(command, args)`.
- **Safety**: Whitelist restricted to `node`, `bun`, `npm`, `ls`, `cat`.

### Tool: `write_file` (Upgraded)
- **Feature**: Automatic Diff generation. Calculates `oldContent` vs `newContent` and stores `file_diff` entry before writing to disk.

### UI: Approval Dashboard
- **Feature**: Intercepts LLM output when a `FINAL_PLAN` marker is detected. Renders "Approve" button which injects `status: approved` into RLM.

## 8. Technology Stack
- **Frontend**: Next.js 16 (App Router), React 19, TailwindCSS v4.
- **Backend**: Node.js, `better-sqlite3`.
- **Utilities**: `diff` (jsdiff) for patch generation, `Monaco Editor` for file viewing.
- **Runtime**: Bun (Preferred for speed and native TypeScript support).

## 9. Security & Configuration
- **Sandbox Root**: Strictly restricted to `rlm-chat/workspace/`.
- **Path Resolution**: Use `path.resolve` + `startsWith(sandboxRoot)` check on every I/O call.
- **API Keys**: OpenRouter API key stored in `.env.local` (Never committed).

## 10. Success Criteria
- [ ] Agent successfully builds a 3-file "Todo App" (HTML/CSS/JS) from a single user request.
- [ ] User can successfully "Reject" a plan and see the agent propose a correction.
- [ ] Preview iframe correctly renders styles from a separate `.css` file.
- [ ] RLM Database shows a clean history of `file_diff` entries for every code change.

## 11. Tracer Bullet Roadmap

### Tracer 1: The "Engineer's Handshake" (Modes & Approval Gate)
**Goal**: Implement the switch from Chat to Engineer Mode and the "Approve" UI gate.
- **Slice**:
    1. **Prompt**: Agent recognizes a project request and writes `specs/new-app.md`.
    2. **UI**: A new **Project Hub** sidebar appears. It displays the "Plan Pending" state.
    3. **Gate**: The LLM enters a wait state. It cannot use tools until the user clicks **"Approve"** in the Hub.
    4. **DB**: Approval is stored as a `system_meta` entry.
- **Proves**: Mode switching, the Project Hub UI foundation, and the RLM blocking state.

### Tracer 2: The "Interactive Checklist" (Live TODO Sync)
**Goal**: Prove the `TODO.md` as a live, bidirectional UI component.
- **Slice**:
    1. **Tool**: Agent writes/updates `/workspace/TODO.md`.
    2. **API**: A new observer service parses the Markdown into a JSON checklist.
    3. **UI**: The **Project Hub** renders the checklist with live check-marks as the agent works.
    4. **Verification**: Agent checks off "Step 1" -> UI updates immediately without chat turn.
- **Proves**: Bidirectional file-to-UI sync and the "Checklist as Source of Truth" logic.

### Tracer 3: The "Full-Stack Assets" (Iframe & Shell)
**Goal**: Complete the skeleton by fixing asset resolution and running code.
- **Slice**:
    1. **API**: Catch-all sandbox route resolved to serve multi-file dependencies.
    2. **Tool (Shell)**: Agent runs a build or install command.
    3. **UI**: Terminal output streams to the bottom of the **Project Hub**.
    4. **Verification**: Agent builds a functional React component -> Iframe shows it styled.
- **Proves**: Multi-file preview resolution and shell execution feedback.



## 12. Risks & Mitigations
- **Risk**: Agent loops in the planning phase.
- **Mitigation**: Standardize "FINAL_PLAN" marker and provide explicit "Trust the tool" instructions.
- **Risk**: Sandbox escape via shell commands.
- **Mitigation**: Strict argument whitelisting and absolute path enforcement in the shell runtime.
