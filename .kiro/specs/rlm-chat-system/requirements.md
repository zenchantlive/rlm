# Requirements Document

## Introduction

The RLM (Recursive Language Model) Chat System is a Next.js application that implements a novel pattern where context grows with each conversation turn and is stored externally. The root LLM never receives full context in its prompt but accesses it through a sandboxed REPL environment, bounded outputs, and controlled sub-agent calls. This enables scalable conversations with unlimited context while maintaining security and performance.

## Glossary

- **RLM_System**: The complete Recursive Language Model chat application
- **Root_Agent**: The primary LLM that orchestrates the conversation using REPL and sub-agents
- **External_Context_Store**: Append-only storage for all conversation context and artifacts including documents, turns, summaries, and Level 1 indexes
- **REPL_Environment**: Sandboxed code execution environment for the Root_Agent
- **Sub_Agent**: Specialized LLM instances that process context chunks for the Root_Agent
- **Context_Entry**: Individual items stored in External_Context_Store (docs, turns, summaries, indexes)
- **Compaction_System**: Memory management system that summarizes and indexes old context
- **Trace_Inspector**: Developer tool for examining system execution traces
- **Session**: A conversation instance with its own context store and state
- **Budget_System**: Resource management system tracking iterations, subcalls, and runtime limits

## Data Model & Invariants (Normative)

### ContextEntry Schema
Each stored entry MUST be an append-only record:

- entryId: UUID (primary key)
- sessionId: UUID (partition key)
- createdAt: ISO timestamp
- type: enum { doc_chunk, turn_user, turn_assistant, summary, index, index_v1, system_meta }
- turnId: integer | null (required for turn_*; monotonically increasing per session)
- source: string (e.g., filename, "chat", "compaction", "indexing")
- text: string (may be chunked; see Chunking)
- meta: JSON
  - charLen: int
  - tokenEst: int
  - hash: string (sha256 of text)
  - coveredEntryIds: UUID[] (required for summary entries)
  - supersededBy: UUID | null (optional pointer for entries covered by a summary)

### Index_v1 Entry Schema
For entries with type=index_v1, the text field contains JSON with this structure:

- indexVersion: "v1"
- builtAt: ISO timestamp
- covers: { fromTurnId: int, toTurnId: int }
- tokenizer: "simple" (lowercase, split on non-alphanum)
- stopwords: "default_en_small" (hardcoded small English stopword list)
- termToEntryIds: { [term: string]: string[] } (entryId list, capped at 200 per term)
- entryIdToTopTerms: { [entryId: string]: string[] } (top terms for debugging)
- entryMeta: { [entryId: string]: { type, turnId?, createdAt, charLen } }
- notes: string (optional)

### Invariants
1. Append-only: entries MUST NOT be mutated except optional meta fields `supersededBy`
2. Ordering: (createdAt, entryId) defines stable ordering; turnId strictly increases per session
3. Root prompt MUST NOT include raw entry.text beyond small bounded snippets (<= 8k chars) and only as the result of REPL tool calls

### Chunking
- doc uploads MUST be chunked into doc_chunk entries with configurable chunk size (default 200k chars)
- REPL retrieval APIs MUST enforce maxChars for any returned text

## REPL Tool Contract (Normative)

The REPL environment SHALL provide ONLY predefined operations (no arbitrary code execution):

**Context Introspection:**
- context_stats(): { totalChars, entryCount, countsByType, newestTurnId, newestEntryId }
- list_entries(type?, limit=50, offset=0, newest_first=true): returns [{ entryId, type, createdAt, source, charLen, turnId, metaPreview }]
- get_entry(entryId, maxChars=8000): string (TRUNCATED with marker if needed)
- get_entries(entryIds[], maxCharsEach=8000): array of truncated strings
- window_entry(entryId, start, length): string (bounded)
- regex_find(entryId, pattern, limit=50): [{ start, end, match }]

**Level 1 Index Search:**
- get_latest_index(): { indexEntryId, covers: { fromTurnId, toTurnId }, builtAt } | null
- search_terms(query, limit=20): [{ entryId, score, terms, turnId?, type }]
  - Tokenizes query using same algorithm as indexing
  - Returns candidates scored by: +3 exact term match, +2 multiple query terms, +recency bonus
  - Uses latest index_v1 entry if available

**Fallback Search:**
- search_entries(query, types?, limit=20): [{ entryId, score, snippet, metaPreview }]
  - Substring/regex search when index unavailable or insufficient results

**Sub-agent:**
- llm_query(text, instruction, opts?): string
  - MUST enforce: maxInputChars (default 200k), maxOutputChars (default 4k)
  - MUST cache by (hash(text), instruction, model)

**Implementation Note:** Root_Agent requests operations by specifying function calls, not by writing arbitrary code. The system parses and validates these requests before execution.

## Level 1 Indexing Policy (Normative)

### Indexing Algorithm
For each new entry of type doc_chunk, turn_user, turn_assistant, summary:
1. Normalize: lowercase text
2. Tokenize: split on [^a-z0-9]+
3. Drop stopwords and tokens with length < 2
4. Count term frequency
5. Keep top K terms per entry (default K=40)
6. Update rolling inverted index: term → recent entryIds (newest first)

### Index Snapshot Schedule
Create new index_v1 entries (append-only):
- Every N turns (default N=10), OR
- When in-memory index size exceeds threshold
- Never rewrite existing index entries

### Index Budgets/Caps
- INDEX_SNAPSHOT_EVERY_TURNS = 10
- INDEX_TOP_TERMS_PER_ENTRY = 40
- INDEX_MAX_ENTRYIDS_PER_TERM = 200 (keep newest)
- INDEX_MAX_UNIQUE_TERMS_PER_SNAPSHOT = 50000 (or 10000 for demo)
- INDEX_MAX_SNAPSHOTS_TO_KEEP = 20 (optional retention)

### Retrieval Preference Policy
Root agent MUST follow this order:
1. Try search_terms() first using latest index
2. If poor results, fallback to search_entries() substring search
3. Only then use llm_query() sub-agent calls on top candidates

## Compaction Policy (Normative)

### Triggers (defaults)
Compaction MUST run automatically when ANY is true:
- totalChars > 2,000,000
- OR entryCount > 500
- OR turnsSinceLastCompaction >= 50

### Outputs
Compaction MUST produce:
1. One summary entry (type=summary) covering a contiguous range of older turn entries
2. One index entry (type=index) containing:
   - keywords/entities/topics
   - pointers to relevant entryIds and turnId ranges

### Index Integration
When compaction produces a summary entry:
- Index the summary text using Level 1 algorithm (top K terms)
- Ensure next index_v1 snapshot includes summary terms
- Mark covered entries with meta.supersededBy = summaryEntryId (optional)

### Coverage Behavior
- Summary.meta.coveredEntryIds MUST list all entries it summarizes
- Covered entries MAY be marked meta.supersededBy = summary.entryId
- No entries are deleted

### Retrieval Preference
RLM retrieval SHOULD prefer summary/index entries first and only drill into raw turns when needed

## Budget Defaults (Normative)
Unless overridden by config:
- maxSubcallsTotal=40
- maxSubcallsPerIter=8
- maxRuntimeMs=90000
- maxInputCharsSubcall=200000
- maxOutputCharsSubcall=4000

## Requirements

### Requirement 1: Context Management Foundation

**User Story:** As a user, I want to upload source documents and manage external context, so that I can have conversations with growing context that doesn't overwhelm the root model.

#### Acceptance Criteria

1. WHEN a user uploads documents, THE RLM_System SHALL store them in the External_Context_Store as UploadedDocs entries
2. WHEN context grows during conversation, THE RLM_System SHALL append new entries without modifying existing ones
3. THE External_Context_Store SHALL store entries with a type enum including doc_chunk, turn_user, turn_assistant, summary, index, and system_meta types
4. WHEN the Root_Agent needs context, THE RLM_System SHALL provide only metadata and tool descriptions, never full context in the prompt
5. THE RLM_System SHALL support SQLite storage as the primary option with in-memory storage available for development/testing

### Requirement 2: RLM Loop Execution

**User Story:** As a system architect, I want the root model to use the RLM pattern, so that it can access unlimited context without prompt bloat.

#### Acceptance Criteria

1. WHEN processing a user query, THE Root_Agent SHALL execute the RLM loop: request REPL operations → call sub-agents on chunks → return FINAL(...)
2. THE Root_Agent SHALL receive only metadata, tools description, last query, and last operation outputs in its prompt
3. WHEN the Root_Agent requests REPL operations, THE REPL_Environment SHALL execute predefined functions and return bounded results
4. WHEN the Root_Agent calls sub-agents, THE RLM_System SHALL pass specific context chunks to Sub_Agent instances
5. THE Root_Agent SHALL terminate by returning FINAL(...) or continue with additional REPL operation requests

### Requirement 3: Restricted REPL Operations

**User Story:** As a security-conscious operator, I want controlled context access without arbitrary code execution, so that the system remains secure and predictable.

#### Acceptance Criteria

1. THE REPL_Environment SHALL NOT execute arbitrary code but instead provide a restricted set of predefined operations
2. WHEN the Root_Agent requests operations, THE REPL_Environment SHALL only allow functions from the approved REPL Tool Contract
3. THE REPL_Environment SHALL enforce output size limits to prevent resource exhaustion
4. THE REPL_Environment SHALL parse and validate operation calls before execution
5. THE REPL_Environment SHALL reject any requests that don't match the exact function signatures in the tool contract

### Requirement 4: Sub-Agent System

**User Story:** As the root agent, I want to delegate context processing to specialized sub-agents, so that I can analyze large amounts of context efficiently.

#### Acceptance Criteria

1. WHEN the Root_Agent requests sub-agent processing, THE RLM_System SHALL create Sub_Agent instances with specific context chunks
2. THE Sub_Agent SHALL process assigned context chunks and return bounded outputs to the Root_Agent
3. THE RLM_System SHALL enforce output size limits on Sub_Agent responses
4. WHEN multiple sub-agents run concurrently, THE RLM_System SHALL manage their execution and resource usage
5. THE RLM_System SHALL track and budget sub-agent calls to prevent resource exhaustion

### Requirement 5: Context Compaction and Indexing

**User Story:** As a user with long conversations, I want the system to manage memory efficiently, so that performance remains good as context grows.

#### Acceptance Criteria

1. WHEN context size exceeds thresholds, THE Compaction_System SHALL summarize old ConversationTurns into SystemSummaries
2. THE Compaction_System SHALL create IndexArtifacts to enable efficient context retrieval
3. WHEN compacting context, THE Compaction_System SHALL preserve essential information while reducing storage size
4. THE RLM_System SHALL use IndexArtifacts to quickly locate relevant context for queries
5. THE Compaction_System SHALL operate automatically based on configurable size and age thresholds

### Requirement 6: Simple Budget Management

**User Story:** As a system administrator, I want basic resource limits, so that the system operates within reasonable bounds without complex accounting.

#### Acceptance Criteria

1. THE Budget_System SHALL track subcall counts per session/run with configurable limits
2. THE Budget_System SHALL enforce maximum input character limits per subcall (default 200k chars)
3. THE Budget_System SHALL implement wall-clock timeouts for operations (default 90 seconds)
4. WHEN budget limits are exceeded, THE RLM_System SHALL halt processing and return appropriate error messages
5. THE Budget_System SHALL provide simple counters visible in the UI showing remaining subcalls and elapsed time

### Requirement 7: Real-Time User Interface

**User Story:** As a user, I want a responsive interface with real-time updates, so that I can monitor system progress and interact efficiently.

#### Acceptance Criteria

1. THE RLM_System SHALL provide a left/top card for context management showing upload, stats, and compaction controls
2. THE RLM_System SHALL provide a right/bottom card for chat interface with real-time status updates
3. WHEN processing occurs, THE RLM_System SHALL stream status updates via Server-Sent Events (SSE)
4. THE RLM_System SHALL display context statistics including entry counts, storage size, and compaction status
5. WHEN users upload documents, THE RLM_System SHALL provide immediate feedback and progress indicators
6. WHEN users cancel processing, THE RLM_System SHALL halt execution gracefully and preserve partial trace data for inspection

### Requirement 8: Developer Trace Inspector

**User Story:** As a developer, I want detailed execution traces, so that I can debug and optimize system behavior.

#### Acceptance Criteria

1. THE Trace_Inspector SHALL capture detailed logs of Root_Agent decisions, REPL executions, and sub-agent calls
2. WHEN trace inspection is enabled, THE RLM_System SHALL provide a drawer interface for viewing execution details
3. THE Trace_Inspector SHALL display timing information, resource usage, and decision trees for each processing step
4. THE Trace_Inspector SHALL allow filtering and searching through trace data
5. THE Trace_Inspector SHALL export trace data for external analysis and debugging

### Requirement 9: Session Management

**User Story:** As a user, I want to manage multiple conversation sessions, so that I can organize different topics and contexts separately.

#### Acceptance Criteria

1. THE RLM_System SHALL create unique sessions with isolated External_Context_Store instances
2. WHEN users create new sessions, THE RLM_System SHALL initialize empty context stores and reset budgets
3. WHEN a session has an empty context store, THE RLM_System SHALL behave gracefully and inform the Root_Agent of the empty state
4. THE RLM_System SHOULD create a small initial system_meta entry on session creation for bootstrapping
5. THE RLM_System SHALL persist session state and allow resuming previous conversations
6. WHEN switching sessions, THE RLM_System SHALL load the appropriate context and conversation history
7. THE RLM_System SHALL provide session management UI for creating and organizing sessions; session deletion SHALL remove all entries for that session

### Requirement 10: API and Integration Layer

**User Story:** As a developer integrating with the system, I want well-defined APIs, so that I can build additional tools and integrations.

#### Acceptance Criteria

1. THE RLM_System SHALL provide REST APIs for session management, context upload, and chat execution
2. THE RLM_System SHALL support SSE endpoints for real-time streaming of processing updates
3. WHEN API requests are made, THE RLM_System SHALL validate inputs and return appropriate error responses
4. THE RLM_System SHALL provide API documentation and examples for integration developers
5. THE RLM_System SHALL support authentication and rate limiting for API access

### Requirement 11: Level 1 Indexing System

**User Story:** As a user with growing conversation context, I want efficient term-based search capabilities, so that the system can quickly locate relevant information without scanning all entries.

#### Acceptance Criteria

1. WHEN new entries are added to context, THE RLM_System SHALL extract and index top terms using deterministic tokenization (lowercase, split on non-alphanum, drop stopwords)
2. WHEN 10 turns have been completed, THE RLM_System SHALL create an index_v1 entry containing term-to-entryId mappings covering those turns
3. WHEN the Root_Agent searches for information, THE RLM_System SHALL use search_terms() first, falling back to substring search only if needed
4. THE RLM_System SHALL score search results by exact term matches (+3), multiple query terms (+2), and recency bonus (newer turnId higher)
5. THE RLM_System SHALL cap each term's entryId list to 200 entries (keeping newest) and limit total unique terms per snapshot to 50,000
6. WHEN no index exists, THE RLM_System SHALL gracefully fallback to substring search without errors
7. THE Trace_Inspector SHALL show index usage including query terms extracted, candidate entryIds returned, scores, and fallback search usage
8. THE Context panel SHALL display latest index coverage (turns X-Y) and snapshot count for user awareness

### Requirement 12: Configuration and Deployment

**User Story:** As a system operator, I want flexible configuration options, so that I can deploy the system in different environments with appropriate settings.

#### Acceptance Criteria

1. THE RLM_System SHALL support configuration via environment variables for all major settings
2. THE RLM_System SHALL provide default configurations suitable for development and production environments
3. WHEN deployed, THE RLM_System SHALL validate configuration and report any missing or invalid settings
4. THE RLM_System SHALL support both local development and cloud deployment scenarios
5. THE RLM_System SHALL provide health check endpoints for monitoring and load balancing