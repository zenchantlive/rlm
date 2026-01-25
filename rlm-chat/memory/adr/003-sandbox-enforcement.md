# ADR 003: Sandbox Enforcement for Autonomous Agents

## Status
Accepted

## Context
During initial testing of the autonomous file system tools (`write_file`), the agent mistakenly interpreted a request to "make a hello world webpage" as an instruction to overwrite the main application entry point (`src/app/page.tsx`). This resulted in the destruction of the functional Chat UI.

While prompt engineering can mitigate this, relying solely on LLM compliance for system integrity is insufficient for a production-grade or even a stable development tool.

## Decision
We implement a **Strict Sandbox Root** for all agent-driven file operations. 
- A new directory `workspace/` is created at the project root.
- The `File API` and `ToolRuntime` are hardcoded to resolve all relative paths against this `workspace/` directory.
- The agent is "blind" to any files outside this sandbox, including the application's own source code (`src/`), configuration, and dependencies.

## Rationale
- **Safety**: Prevents accidental or malicious overwrites of the core application.
- **Clarity**: Users can clearly distinguish between the "Agent's Work" and the "Tool's Code".
- **Focus**: Reduces noise in the File Tree for the user, showing only relevant artifacts created during the session.

## Consequences
- **Isolation**: The agent can no longer perform self-refactoring or bug fixes on the RLM system itself (unless we explicitly mount `src` as a read-only volume in the future).
- **Migration**: Existing demo files (like `hello_world.html`) must be moved to the sandbox to remain visible.
- **Security**: Path traversal checks (`startsWith`) now validate against the `SANDBOX_ROOT` instead of `process.cwd()`.
