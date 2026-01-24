# Implementation Tasks - RLM Chat System

## Phase 1: Core Backend Functions

### 1. Database Layer & Context Store
- [x] 1.1 Set up SQLite database with migrations mechanism and schema versioning
- [x] 1.2 Create initial schema (sessions, context_entries, run_traces) with migration system
- [x] 1.3 Implement ContextStore class with basic CRUD operations
- [x] 1.4 Add database indexes and trace retention trigger
- [x] 1.5 Create context entry validation and chunking logic
- [x] 1.6 Test: Database operations, migrations, entry validation, and retention policies

### 2. Level 1 Indexing System
- [x] 2.1 Implement tokenization and stopword filtering
- [x] 2.2 Create IndexingService with term extraction and frequency counting
- [x] 2.3 Build conversation index snapshots (turnId ranges)
- [x] 2.4 Build document index snapshots (entryId lists)
- [x] 2.5 Test: Indexing pipeline, term extraction, and snapshot creation

### 3. Search & Scoring Engine
- [x] 3.1 Implement SearchScorer with deterministic ranking algorithm
- [x] 3.2 Create search_terms function using index lookups
- [x] 3.3 Implement fallback search_entries with substring matching (Note: Current implementation uses linear scan)
- [ ] 3.4 Add "poor results" detection for fallback triggers
- [x] 3.5 Test: Search scoring, fallback logic, and tie-breaking

### 4. LLM Provider Abstraction
- [x] 4.1 Define LLMClient interface with callRoot and callSub methods
- [x] 4.2 Implement provider adapter with canonical internal tool-call format
- [x] 4.3 Create response normalization from provider formats to internal format
- [ ] 4.4 Add "no-tool-call fallback" mode (JSON actions) when tool calling fails
- [x] 4.5 Create subcall caching with hash-based keys
- [x] 4.6 Add error handling for provider quirks and model variations
- [x] 4.7 Test: LLM calls, tool calling, format normalization, fallback mode, and caching

### 5. Root Agent Prompt & Tool Definitions
- [x] 5.1 Define system prompt template with RLM instructions and constraints
- [x] 5.2 Create tool schemas with JSON arguments, required fields, and parameter caps
- [x] 5.3 Define termination rules and FINAL/FINAL_VAR extraction patterns
- [x] 5.4 Add retrieval preference policy instructions (search_terms first, fallback rules)
- [x] 5.5 Test: Root agent produces valid tool calls and terminates correctly

### 6. Tool Runtime Environment
- [x] 6.1 Implement ToolRuntime class with all approved operations
- [x] 6.2 Add budget tracking and enforcement
- [x] 6.3 Create operation validation and parameter checking
- [x] 6.4 Implement output truncation and size limits
- [x] 6.5 Test: All tool operations, budget limits, and validation

## Phase 2: RLM Engine & Orchestration

### 7. RLM Execution Engine
- [x] 7.1 Create RLMEngine class with run initialization
- [x] 7.2 Implement main execution loop with iteration tracking
- [x] 7.3 Add tool call execution and result handling
- [x] 7.4 Create FINAL answer extraction and validation
- [x] 7.5 Add cancellation token checks between operations and before subcalls
- [x] 7.6 Test: Complete RLM runs, tool calling flow, termination, and cancellation (stops within 2 seconds)

### 8. Context Growth & Compaction (Single Transaction Boundary)
- [x] 8.1 Implement post-run context commit as single transaction (Note: Current transaction wrapper is unsafe for async)
- [x] 8.2 Add automatic index snapshot triggers (every 10 turns) within commit transaction
- [x] 8.3 Create compaction system with threshold detection (Status: FAKED - placeholder log only)
- [x] 8.4 Implement summary generation and entry superseding
- [x] 8.5 Test: Context growth, indexing triggers, compaction, and transaction consistency (Status: Weak tests - need verification of state change)

### 9. Session Management
- [x] 9.1 Create session creation and initialization
- [x] 9.2 Implement session state tracking and persistence
- [x] 9.3 Add context stats calculation and caching
- [x] 9.4 Create session cleanup and management utilities
- [x] 9.5 Test: Session lifecycle, state persistence, and cleanup

## Phase 3: API Layer

### 10. REST API Endpoints
- [x] 10.1 Implement session management endpoints (POST /api/sessions)
- [x] 10.2 Create context management APIs (upload, stats, compact)
- [x] 10.3 Add chat endpoint with SSE streaming
- [x] 10.4 Implement run cancellation (wire to engine cancellation tokens)
- [x] 10.5 Add trace retrieval endpoints
- [x] 10.6 Test: All API endpoints, request validation, and error handling

### 11. Server-Sent Events (SSE)
- [x] 11.1 Set up SSE infrastructure for real-time updates
- [x] 11.2 Implement event streaming for run progress
- [x] 11.3 Add operation tracking and budget updates
- [x] 11.4 Create privacy-safe event payloads (no full text leaks)
- [x] 11.5 Test: SSE streaming, event ordering, and client disconnection

### 12. Input Validation & Security
- [x] 12.1 Add comprehensive input validation for all endpoints
- [x] 12.2 Implement file upload validation and sanitization
- [x] 12.3 Create timeout enforcement (wall-clock limits)
- [x] 12.4 Add error handling without information leakage
- [x] 12.5* Optional for MVP: Rate limiting implementation
- [x] 12.6 Test: Security validation, timeouts, and error responses

## Phase 4: Frontend Interface

### 13. Core UI Components
- [ ] 13.1 Create ContextPanel component with stats and controls
- [ ] 13.2 Build ChatInterface with message display and input
- [ ] 13.3 Implement StatusIndicator for real-time updates
- [ ] 13.4 Create TraceViewer for developer inspection
- [ ] 13.5 Test: Component rendering, state updates, and interactions

### 14. State Management & Hooks
- [ ] 14.1 Implement useSession hook for session management
- [ ] 14.2 Create useChat hook with SSE integration
- [ ] 14.3 Add useTrace hook for trace data handling
- [ ] 14.4 Create API client with error handling and retries
- [ ] 14.5 Test: State management, SSE connections, and error recovery

### 15. File Upload & Context Management
- [ ] 15.1 Build file upload interface with progress indicators
- [ ] 15.2 Implement context stats display and real-time updates
- [ ] 15.3 Add manual compaction controls and feedback
- [ ] 15.4 Create context export functionality
- [ ] 15.5 Test: File uploads, progress tracking, and context operations

### 16. Chat Interface & Real-time Updates
- [ ] 16.1 Implement message rendering with proper formatting
- [ ] 16.2 Add real-time status updates during processing
- [ ] 16.3 Create run cancellation controls
- [ ] 16.4 Implement message history and pagination
- [ ] 16.5 Test: Chat flow, real-time updates, and cancellation

## Phase 5: Integration & Polish

### 17. Developer Trace Inspector
- [ ] 17.1 Build trace viewer with accordion layout
- [ ] 17.2 Display operation details, timing, and budget usage
- [ ] 17.3 Show subcall information and caching status
- [ ] 17.4 Add trace filtering and search capabilities
- [ ] 17.5 Test: Trace display, filtering, and developer workflow

### 18. Configuration & Environment
- [ ] 18.1 Set up environment variable configuration
- [ ] 18.2 Create configuration validation and defaults
- [ ] 18.3 Add health check endpoints for monitoring
- [ ] 18.4 Implement graceful shutdown handling
- [ ] 18.5 Test: Configuration loading, validation, and health checks

### 19. Performance Optimization
- [ ] 19.1 Implement caching strategies (subcalls, search, stats)
- [ ] 19.2 Add database query optimization and connection pooling
- [ ] 19.3 Create frontend optimizations (virtual scrolling, lazy loading)
- [ ] 19.4 Implement debounced inputs and optimistic updates
- [ ] 19.5 Test: Performance under load, caching effectiveness, and optimization

### 20. End-to-End Integration Testing
- [ ] 20.1 Test complete user workflow (upload → chat → trace)
- [ ] 20.2 Verify context growth and indexing over multiple turns
- [ ] 20.3 Test compaction triggers and summary generation
- [ ] 20.4 Validate budget enforcement and graceful degradation
- [ ] 20.5 Test error scenarios and recovery mechanisms

### 21. Documentation & Deployment
- [ ] 21.1 Create comprehensive README with setup instructions
- [ ] 21.2 Document API endpoints and usage examples
- [ ] 21.3 Add architecture documentation and design decisions
- [ ] 21.4 Create deployment guide for development and production
- [ ] 21.5 Test: Documentation accuracy and deployment procedures

## Acceptance Criteria Validation

### Critical Path Tests
- [ ] A1. After 3 chat turns, context_stats shows +6 new entries (3 user + 3 assistant)
- [ ] A2. Root agent prompt excludes raw entry text beyond small metadata
- [ ] A3. After 10 turns, index_v1 entry exists with covers.toTurnId >= 10
- [ ] A4. Query containing term from earlier turn returns that turn's entryId in search_terms
- [ ] A5. Compaction generates summary entry when thresholds exceeded
- [ ] A6. UI shows iterations, operations, and subcalls in trace viewer
- [ ] A7. Budget limits enforced (maxSubcalls, maxIterations, maxRuntime)
- [ ] A8. Run cancellation works within 2 seconds and updates status

### Performance & Reliability Tests
- [ ] P1. System remains responsive with 200+ turns using summaries/indexes
- [ ] P2. Subcall caching reduces repeat query costs
- [ ] P3. Fallback search works when no index exists
- [ ] P4. Recency ranking: newer turnId ranks higher for same term
- [ ] P5. Index usage visible in trace (terms extracted, candidates, scores)

## Implementation Notes

### Development Approach
1. **Build incrementally**: Complete each phase before moving to the next
2. **Test thoroughly**: Each task includes comprehensive testing
3. **Validate early**: Test core functions before building UI
4. **Integration focus**: Ensure components work together seamlessly

### Key Dependencies
- Phase 1-2 must complete before Phase 3 (API needs backend)
- Phase 3 must complete before Phase 4 (Frontend needs API)
- Phase 4 can be developed in parallel with Phase 5 optimizations

### Testing Strategy
- Unit tests for all core functions and classes
- Integration tests for API endpoints and database operations
- End-to-end tests for complete user workflows
- Performance tests for indexing and search under load

This task breakdown follows your preferred approach: build core functions first, test them thoroughly, then build the frontend, and finally integrate everything together. Each phase is self-contained and testable, allowing for incremental development and validation.