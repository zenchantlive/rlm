# RLM Chat System Overview

## Purpose
RLM (Recursive Language Model) Chat System - a Next.js application implementing a novel pattern where:
- Context grows with each conversation turn and is stored externally
- Root LLM never receives full context in its prompt
- Context is accessed through a sandboxed REPL environment with bounded outputs and controlled sub-agent calls
- Enables scalable conversations with unlimited context while maintaining security and performance

## Tech Stack
- **Framework**: Next.js 16.1.4 (App Router)
- **UI**: React 19, Tailwind CSS 4
- **Language**: TypeScript 5
- **Database**: SQLite via better-sqlite3
- **Testing**: Vitest
- **Linting**: ESLint 9 with next/core-web-vitals and next/typescript

## Project Structure
```
rlm/                          # Root (monorepo style)
├── rlm-chat/                 # Main Next.js application
│   ├── src/
│   │   ├── app/              # Next.js App Router
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   └── globals.css
│   │   └── lib/              # Core library
│   │       ├── agent/        # Agent prompts, tools, parsing
│   │       ├── db/           # Database layer, context store, migrations
│   │       ├── indexing/     # Term indexing service
│   │       ├── llm/          # LLM provider abstraction (OpenRouter)
│   │       ├── runtime/      # Tool runtime, budget management
│   │       └── search/       # Search scoring service
│   ├── specs/                # Specifications
│   ├── public/               # Static assets
│   └── package.json
├── .kiro/specs/              # Requirements and design documents
└── .claude/                  # Claude Code skills and commands
```

## Path Alias
`@/*` maps to `./src/*` in TypeScript config

## Development Status

**Phase 1: Core Backend Functions** - Complete ✅
**Phase 2: RLM Engine & Orchestration** - Partially Complete (Critical Gaps)

### Phase 2 Status (as of 2026-01-22)
- ✅ RLMEngine orchestration loop
- ✅ Session management (create, get, list)
- ✅ Indexing integration (every 10 turns)
- ✅ Budget tracking and cancellation
- ⚠️ Transaction safety - UNSAFE (async in sync boundary)
- ❌ Compaction - FAKED (just console.log)
- ❌ JSON action fallback - NOT IMPLEMENTED
- ❌ Session deletion - PLACEHOLDER (returns false)

**Next Step**: Execute `.agents/plans/phase-2-completion.md`
