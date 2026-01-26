# Hardened Checklist Lifecycle & Execution Momentum Implementation Plan

> **For Gemini:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Resolve agent execution loops and "lazy" discovery behavior by making `TODO.md` the authoritative state machine for the engineering lifecycle.

**Architecture:**
1.  **Prompt Hardening**: Update `ROOT_SYSTEM_PROMPT` to enforce `TODO.md` checks before generic discovery tools.
2.  **Resumption Logic**: Add a "Resume Context" system message in the engine when `TODO.md` is detected at the start of a run.
3.  **Phase Enforcement**: Clearly separate "Discovery" from "Action" phases in the persona.

**Tech Stack:** TypeScript, RLM Engine.

---

### Task 1: Prompt Refactoring for Momentum

**Files:**
- Modify: `rlm-chat/src/lib/agent/prompts.ts`

**Step 1: Elevate TODO.md to the "Primary Execution State"**
Change the mandatory first step from `list_files` to checking `TODO.md`.

**Step 2: Harden the ACT Phase instructions**
Explicitly forbid redundant discovery calls (context_stats, search_terms) once a plan is approved and `TODO.md` has pending items.

---

### Task 3: Verification with Repro Script

**Files:**
- Modify: `rlm-chat/scripts/repro/repro-lazy-agent.ts`

**Step 1: Update the repro script to check for specific "lazy" tool sequences**
Expected: After approval, the first tool should be `read_file('TODO.md')` or `write_file` for the first task, NOT `list_files` or `context_stats`.

---

## Verification Criteria
1.  Repro script shows agent skipping redundant discovery tools.
2.  Agent successfully updates `TODO.md` after implementation steps.
3.  "Plan Pending" gate still functions correctly.
