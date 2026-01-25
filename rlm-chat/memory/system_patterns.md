# System Patterns & Architecture

## Project Architecture

The RLM (Recursive Language Model) Chat System is designed to handle unlimited context by separating storage from reasoning.

### Core Architecture (RLM Loop)
1. **Root Agent**: Receives user query + tool metadata. No raw context in prompt.
2. **Tool Selection**: Root agent selects REPL tools (search, list, read).
3. **Execution**: `ToolRuntime` executes calls against `ContextStore` (SQLite).
4. **Sub-Agents**: For heavy processing/summarization, sub-agents are called on specific chunks.
5. **Synthesis**: Root agent synthesizes tool results and either iterates or returns `FINAL()`.

### Data Layer
- **Append-only Context Store**: Every turn, document chunk, and summary is a permanent record.
- **Level 1 Indexing**: Automatic term frequency indexing for fast retrieval.
- **Compaction**: Periodic summarization of old turns into `summary` entries.

## System Patterns

### 1. Bounded Context Access
- No tool can return more than `maxChars` (default 8000).
- Prevents prompt bloat and maintains security.

### 2. Retrieval-First Policy
- Agents are instructed to use `search_terms` (Index) -> `search_entries` (Substring) -> `llm_query` (Sub-agent).
- Optimizes for cost and speed.

### 3. Resource Budgeting
- Every "run" has a hard budget: `MAX_ITERATIONS`, `MAX_SUBCALLS`, `MAX_RUNTIME`.
- Prevents infinite loops and runaway costs.

### 4. Deterministic Ranking
- Search uses a stable scoring algorithm: `+3 match, +2 multiple, +recency bonus`.
- Tie-breaks are stable via `turnId` and `entryId`.

### 5. Strict Sandbox Isolation
- All agent-driven file operations (Read/Write/List) are restricted to the `./workspace/` directory.
- Prevents the agent from modifying the host application or accessing sensitive source code.
- Ensures a clear boundary between the "Generator" and the "Generated".
