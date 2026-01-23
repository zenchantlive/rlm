# Phase 5 Technical Specification - RLM Chat System

## Technical Context

**Language/Framework**: Next.js 14+ App Router, Node.js backend, SQLite database
**Dependencies**: `better-sqlite3` (database), `uuid` (identifiers), native `fetch` (LLM calls)
**Current State**: Empty `rlm-chat/` directory; backend partially defined in design docs

**Key Design Decision (from user feedback)**: Remove all compaction functionality. The system grows context indefinitely using Level 1 indexing and summaries only (no compaction/summary compression). Indexes provide O(1) term lookup; context grows but remains queryable.

---

## Implementation Approach

### 17. Developer Trace Inspector

**Files to create/modify:**
- `rlm-chat/lib/types.ts` - Add trace operation types
- `rlm-chat/lib/db.ts` - Add trace query functions
- `rlm-chat/components/TraceViewer.tsx` - Accordion trace UI
- `rlm-chat/components/TraceOperation.tsx` - Individual operation display
- `rlm-chat/components/TraceFilters.tsx` - Filter/search controls

**Data structure:**
```typescript
interface TraceOperation {
  type: RLMOperation['type'];
  params: Record<string, any>;
  result?: any;
  timestamp: string;
  durationMs: number;
  budgetUsed: { subcalls?: number; inputChars?: number; outputChars?: number };
}

interface TraceEntry {
  runId: string;
  status: 'running' | 'complete' | 'error' | 'canceled' | 'budget_exceeded';
  startedAt: string;
  operations: TraceOperation[];
  budget: {
    maxSubcalls: number;
    usedSubcalls: number;
    maxIterations: number;
    usedIterations: number;
  };
}
```

**UI Requirements:**
- Accordion layout: click to expand operation details
- Show timing (durationMs) and budget consumption per operation
- Display subcall caching status (cache hit/miss indicators)
- Filter by operation type, status, or search in params/results

---

### 18. Configuration & Environment

**Files to create/modify:**
- `rlm-chat/lib/config.ts` - Configuration loader with validation
- `rlm-chat/.env.example` - Environment template
- `rlm-chat/app/api/health/route.ts` - Health check endpoint
- `rlm-chat/lib/graceful-shutdown.ts` - Shutdown handler

**Configuration schema:**
```typescript
interface Config {
  // Database
  dbPath: string;
  
  // LLM Providers
  rootModel: string;
  subModel: string;
  rootApiKey?: string;
  subApiKey?: string;
  apiBaseUrl?: string;
  
  // Budgets
  maxSubcallsTotal: number;
  maxSubcallsPerIter: number;
  maxRuntimeMs: number;
  maxInputCharsSubcall: number;
  maxOutputCharsSubcall: number;
  
  // Indexing
  indexSnapshotEveryTurns: number;
  indexTopTermsPerEntry: number;
  indexMaxEntryIdsPerTerm: number;
  
  // Server
  port: number;
  nodeEnv: 'development' | 'production';
}
```

**Validation rules:**
- All numeric limits must be positive
- API keys required if corresponding provider is used
- Port must be 1-65535

**Health check endpoint:** `GET /api/health` returns `{ status: 'ok' | 'degraded', checks: { db: boolean } }`

**Graceful shutdown:** Handle SIGTERM/SIGINT, close database connections, finish in-flight requests up to timeout.

---

### 19. Performance Optimization

**Files to create/modify:**
- `rlm-chat/lib/cache.ts` - Subcall result caching (LRU, hash-based keys)
- `rlm-chat/lib/stats-cache.ts` - Context stats caching
- `rlm-chat/lib/db-optimized.ts` - Database query optimization
- `rlm-chat/hooks/useDebounce.ts` - Debounce hook
- `rlm-chat/components/VirtualList.tsx` - Virtual scrolling for long trace lists

**Caching strategy:**
```typescript
// Subcall cache: (hash(text), instruction, model) -> result
// LRU with 1000 entry limit, TTL of 1 hour

// Stats cache: sessionId -> { stats, expiresAt }
// Invalidate on new entries, TTL 10 seconds
```

**Database optimizations:**
- Prepared statements for frequent queries
- Connection pooling (1 writer, up to 5 readers)
- Batch inserts for context entries (transaction per run)

**Frontend optimizations:**
- Debounced search input (300ms delay)
- Virtual scrolling for trace viewer (render only visible items)
- Lazy load trace details on expand

---

### Removed: Compaction (per user directive)

All compaction-related code removed from Phase 5:
- No automatic summary generation when thresholds exceeded
- No `compact()` API endpoint
- No compaction UI controls
- Context grows indefinitely; relies on indexes for performance

**Updated acceptance criteria:**
- A5 removed (compaction generates summary entry)
- A3 updated: After 10 turns, index_v1 entry exists with covers.toTurnId >= 10
- P1 updated: System remains responsive with 200+ turns using indexes only

---

## Source Code Structure

```
rlm-chat/
├── lib/
│   ├── types.ts           # TypeScript interfaces (Trace, Config, etc.)
│   ├── config.ts          # Environment config with validation
│   ├── db.ts              # Database layer with trace queries
│   ├── db-optimized.ts    # Query optimization, prepared statements
│   ├── cache.ts           # Subcall LRU cache
│   ├── stats-cache.ts     # Context stats caching
│   ├── graceful-shutdown.ts
│   └── debounce.ts        # Debounce utilities
├── components/
│   ├── TraceViewer.tsx    # Main trace accordion component
│   ├── TraceOperation.tsx # Individual operation detail
│   ├── TraceFilters.tsx   # Filter/search controls
│   ├── VirtualList.tsx    # Virtual scrolling
│   └── StatusIndicator.tsx
├── hooks/
│   ├── useDebounce.ts
│   └── useTrace.ts
├── app/
│   ├── api/
│   │   ├── health/
│   │   │   └── route.ts
│   │   └── traces/
│   │       └── route.ts
│   └── layout.tsx
├── .env.example
└── package.json
```

---

## Data Model Changes

No schema changes. Existing `run_traces` table captures all trace data.

**Trace query API:**
```
GET /api/traces?sessionId=xxx&limit=50&offset=0
GET /api/traces/:runId  (full trace with operations)
```

---

## Verification Approach

```bash
# Type checking
npm run typecheck  # or npx tsc --noEmit

# Linting
npm run lint       # or npx eslint . --ext .ts,.tsx

# Unit tests (to be created)
npm test          # Jest/Vitest tests for cache, config validation

# Manual verification
1. Create session, send 3+ chat messages
2. Open trace viewer, verify accordion expands/collapses
3. Verify timing and budget shown per operation
4. Test filter by operation type
5. Test health endpoint: curl http://localhost:3000/api/health
6. Test config validation with invalid .env values
```

**Test coverage requirements:**
- Config validation: invalid values rejected with clear errors
- Cache: hit/miss behavior, eviction under limit
- Trace viewer: renders empty state, renders with data, filtering works
- Health check: returns correct status, handles db unavailability

---

## Implementation Plan

### Task 1: Configuration System (2-3 hours)
- Create `lib/config.ts` with environment loading and validation
- Create `.env.example`
- Add health check endpoint
- Add graceful shutdown handler

### Task 2: Trace Viewer UI (4-5 hours)
- Define types in `lib/types.ts`
- Build `TraceViewer.tsx` with accordion layout
- Build `TraceOperation.tsx` for details
- Add `TraceFilters.tsx` for search/filter

### Task 3: Caching Layer (2-3 hours)
- Implement subcall cache in `lib/cache.ts`
- Implement stats cache in `lib/stats-cache.ts`
- Add cache invalidation on new entries

### Task 4: Performance UI (2 hours)
- Add debounce hook for search inputs
- Implement virtual scrolling for trace lists

### Task 5: Verification (2 hours)
- Add unit tests for config, cache
- Manual testing of all features
- Lint and typecheck pass

**Total estimated: 12-15 hours**
