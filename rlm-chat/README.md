# 🐢 Turtlez - Web Interface

This is the Next.js frontend and API for **Turtlez**, the NPM implementation of the Recursive Language Model (RLM).

## Features

- **Recursive Reasoning**: Watch the agent think through complex tasks using the RLM loop.
- **Trace Inspector**: Real-time visualization of tool calls, search queries, and sub-agent reasoning.
- **Infinite Context**: Seamless management of large document sets via SQLite-backed context storage.
- **Agentic Design**: Built to support autonomous coding loops.

## Getting Started

### Development

```bash
bun install
npm rebuild better-sqlite3
bun run dev
```

### Testing

```bash
# Unit & Integration
bun run test

# E2E (Playwright)
npx playwright test
```

## Architecture

This package contains:
- `src/lib/engine`: The core RLM recursive logic.
- `src/lib/db`: SQLite schema and context store.
- `src/app/api`: SSE-enabled routes for streaming agent progress.
- `src/components`: React components for the chat and trace UIs.

For the full project vision, see the [root README](../README.md).