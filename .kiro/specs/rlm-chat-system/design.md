# Design Document - RLM Chat System

## Architecture Overview

The RLM Chat System implements a Recursive Language Model pattern using Next.js App Router with a Node.js backend. The system maintains external context storage that grows with each conversation turn, while the root LLM accesses context through controlled operations rather than receiving full context in prompts.

### Core Components

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend UI   │    │  API Routes     │    │ Context Store   │
│                 │    │                 │    │                 │
│ • Context Panel │◄──►│ • Sessions      │◄──►│ • SQLite DB     │
│ • Chat Interface│    │ • Chat/Runs     │    │ • Entries       │
│ • Trace Viewer  │    │ • Context Mgmt  │    │ • Indexes       │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │  RLM Engine     │
                       │                 │
                       │ • Root Agent    │
                       │ • Tool Runtime  │
                       │ • Sub Agents    │
                       │ • Indexing      │
                       └─────────────────┘
```

## Data Layer Design

### Database Schema (SQLite)

```sql
-- Sessions table
CREATE TABLE sessions (
  session_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  active_context_version INTEGER DEFAULT 1
);

-- Context entries (append-only)
CREATE TABLE context_entries (
  entry_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('doc_chunk', 'turn_user', 'turn_assistant', 'summary', 'index_v1', 'system_meta')),
  turn_id INTEGER,
  source TEXT NOT NULL,
  text TEXT NOT NULL,
  meta TEXT NOT NULL, -- JSON
  FOREIGN KEY (session_id) REFERENCES sessions(session_id)
);

-- Run traces
CREATE TABLE run_traces (
  run_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  query TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'complete', 'error', 'canceled', 'budget_exceeded')),
  budget TEXT NOT NULL, -- JSON
  operations TEXT NOT NULL, -- JSON array
  model_config TEXT NOT NULL, -- JSON: root model, sub model, temperatures, etc
  final_answer TEXT,
  FOREIGN KEY (session_id) REFERENCES sessions(session_id)
);

-- Trace retention: keep last 50 runs per session
CREATE TRIGGER cleanup_old_traces 
AFTER INSERT ON run_traces
BEGIN
  DELETE FROM run_traces 
  WHERE session_id = NEW.session_id 
  AND run_id NOT IN (
    SELECT run_id FROM run_traces 
    WHERE session_id = NEW.session_id 
    ORDER BY started_at DESC 
    LIMIT 50
  );
END;

-- Indexes for performance
CREATE INDEX idx_context_entries_session_type ON context_entries(session_id, type);
CREATE INDEX idx_context_entries_session_turn ON context_entries(session_id, turn_id);
CREATE INDEX idx_context_entries_created_at ON context_entries(created_at);
CREATE INDEX idx_run_traces_session ON run_traces(session_id);
```

### Context Entry Types

#### Standard Entry Structure
```typescript
interface ContextEntry {
  entryId: string;
  sessionId: string;
  createdAt: string; // ISO timestamp
  type: 'doc_chunk' | 'turn_user' | 'turn_assistant' | 'summary' | 'index_v1' | 'system_meta';
  turnId?: number;
  source: string;
  text: string;
  meta: {
    charLen: number;
    tokenEst: number;
    hash: string;
    coveredEntryIds?: string[];
    supersededBy?: string;
    [key: string]: any;
  };
}
```

#### Index_v1 Entry Structure
```typescript
interface IndexV1Data {
  indexVersion: "v1";
  builtAt: string; // ISO timestamp
  covers: {
    fromTurnId: number;
    toTurnId: number;
  };
  tokenizer: "simple";
  stopwords: "default_en_small";
  termToEntryIds: Record<string, string[]>; // max 200 entryIds per term
  entryIdToTopTerms: Record<string, string[]>; // for debugging
  entryMeta: Record<string, {
    type: string;
    turnId?: number;
    createdAt: string;
    charLen: number;
  }>;
  notes?: string;
}
```

## RLM Engine Design

### Root Agent Flow

```typescript
interface RLMOperation {
  type: 'context_stats' | 'list_entries' | 'get_entry' | 'search_terms' | 'search_entries' | 'llm_query' | 'final';
  params: Record<string, any>;
  result?: any;
  timestamp: string;
  budgetUsed: {
    subcalls?: number;
    inputChars?: number;
    outputChars?: number;
  };
}

interface RLMRun {
  runId: string;
  sessionId: string;
  query: string;
  operations: RLMOperation[];
  budget: {
    maxIterations: number;
    maxSubcalls: number;
    maxInputCharsPerSubcall: number;
    maxRuntimeMs: number;
    usedIterations: number;
    usedSubcalls: number;
    startTime: number;
  };
  modelConfig: {
    rootModel: string;
    subModel: string;
    temperature?: number;
    maxTokens?: number;
  };
  status: 'running' | 'complete' | 'error' | 'canceled' | 'budget_exceeded';
  finalAnswer?: string;
}
```

### Root Agent Tool Calling Interface

The root agent uses provider-native tool/function calling (OpenAI/Anthropic style):

```typescript
interface ToolCall {
  name: string;
  arguments: Record<string, any>;
}

interface ToolResult {
  toolCallId: string;
  result: any;
  error?: string;
}

// Root agent flow:
// 1. Receives user query + available tools
// 2. Makes tool calls via provider's function calling
// 3. Receives tool results
// 4. Either makes more tool calls OR returns FINAL(answer)
// 5. Assistant content is ignored unless it contains FINAL(...)
```
```

### Tool Runtime Implementation

```typescript
class ToolRuntime {
  constructor(private contextStore: ContextStore, private budget: Budget) {}

  async context_stats(sessionId: string) {
    const stats = await this.contextStore.getStats(sessionId);
    return {
      totalChars: stats.totalChars,
      entryCount: stats.entryCount,
      countsByType: stats.countsByType,
      newestTurnId: stats.newestTurnId,
      newestEntryId: stats.newestEntryId
    };
  }

  async list_entries(sessionId: string, type?: string, limit = 50, offset = 0, newest_first = true) {
    return await this.contextStore.listEntries(sessionId, { type, limit, offset, newest_first });
  }

  async get_entry(sessionId: string, entryId: string, maxChars = 8000) {
    const entry = await this.contextStore.getEntry(sessionId, entryId);
    if (!entry) return null;
    
    if (entry.text.length > maxChars) {
      return entry.text.substring(0, maxChars) + '\n[TRUNCATED: content exceeds maxChars limit]';
    }
    return entry.text;
  }

  async search_terms(sessionId: string, query: string, limit = 20) {
    const index = await this.contextStore.getLatestIndex(sessionId);
    if (!index) {
      return []; // Fallback to search_entries will be used
    }

    const indexData: IndexV1Data = JSON.parse(index.text);
    const queryTerms = this.tokenizeQuery(query);
    
    return this.scoreAndRankEntries(indexData, queryTerms, limit);
  }

  async search_entries(sessionId: string, query: string, types?: string[], limit = 20) {
    // Fallback substring/regex search when index unavailable or insufficient results
    const entries = await this.contextStore.searchEntriesSubstring(sessionId, query, types, limit);
    
    return entries.map(entry => ({
      entryId: entry.entryId,
      score: this.calculateSubstringScore(entry.text, query),
      snippet: this.extractSnippet(entry.text, query, 200),
      metaPreview: {
        type: entry.type,
        turnId: entry.turnId,
        createdAt: entry.createdAt,
        charLen: entry.meta.charLen
      }
    }));
  }

  async llm_query(sessionId: string, text: string, instruction: string, opts?: any) {
    // Check budget
    if (!this.budget.canMakeSubcall(text.length)) {
      throw new Error('Budget exceeded: cannot make subcall');
    }

    // Check cache
    const cacheKey = this.getCacheKey(text, instruction, opts?.model);
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    // Make subcall
    const result = await this.makeSubAgentCall(text, instruction, opts);
    
    // Update budget
    this.budget.recordSubcall(text.length, result.length);
    
    // Cache result
    await this.setCache(cacheKey, result);
    
    return result;
  }
}
```

## Level 1 Indexing System

### Indexing Pipeline

```typescript
class IndexingService {
  private readonly STOPWORDS = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those'
  ]);

  tokenizeText(text: string): string[] {
    return text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(token => token.length >= 2 && !this.STOPWORDS.has(token));
  }

  extractTopTerms(text: string, maxTerms = 40): string[] {
    const tokens = this.tokenizeText(text);
    const termCounts = new Map<string, number>();
    
    tokens.forEach(token => {
      termCounts.set(token, (termCounts.get(token) || 0) + 1);
    });
    
    return Array.from(termCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, maxTerms)
      .map(([term]) => term);
  }

  async buildIndexSnapshot(sessionId: string, fromTurnId: number, toTurnId: number): Promise<IndexV1Data> {
    // Only index conversation entries with turnId
    const conversationEntries = await this.contextStore.getEntriesInTurnRange(sessionId, fromTurnId, toTurnId);
    
    const termToEntryIds = new Map<string, string[]>();
    const entryIdToTopTerms = new Map<string, string[]>();
    const entryMeta = new Map<string, any>();

    for (const entry of conversationEntries) {
      if (!['turn_user', 'turn_assistant', 'summary'].includes(entry.type) || !entry.turnId) {
        continue;
      }

      const topTerms = this.extractTopTerms(entry.text);
      entryIdToTopTerms.set(entry.entryId, topTerms);
      
      entryMeta.set(entry.entryId, {
        type: entry.type,
        turnId: entry.turnId,
        createdAt: entry.createdAt,
        charLen: entry.meta.charLen
      });

      topTerms.forEach(term => {
        if (!termToEntryIds.has(term)) {
          termToEntryIds.set(term, []);
        }
        const entryIds = termToEntryIds.get(term)!;
        if (!entryIds.includes(entry.entryId)) {
          entryIds.push(entry.entryId);
          // Cap at 200 entries per term, keep newest
          if (entryIds.length > 200) {
            entryIds.shift();
          }
        }
      });
    }

    return {
      indexVersion: "v1",
      builtAt: new Date().toISOString(),
      covers: { fromTurnId, toTurnId },
      tokenizer: "simple",
      stopwords: "default_en_small",
      termToEntryIds: Object.fromEntries(termToEntryIds),
      entryIdToTopTerms: Object.fromEntries(entryIdToTopTerms),
      entryMeta: Object.fromEntries(entryMeta)
    };
  }

  async buildDocIndexSnapshot(sessionId: string): Promise<IndexV1Data> {
    // Separate indexing for doc_chunk entries (no turnId)
    const docEntries = await this.contextStore.getEntriesByType(sessionId, 'doc_chunk');
    
    const termToEntryIds = new Map<string, string[]>();
    const entryIdToTopTerms = new Map<string, string[]>();
    const entryMeta = new Map<string, any>();

    for (const entry of docEntries) {
      const topTerms = this.extractTopTerms(entry.text);
      entryIdToTopTerms.set(entry.entryId, topTerms);
      
      entryMeta.set(entry.entryId, {
        type: entry.type,
        createdAt: entry.createdAt,
        charLen: entry.meta.charLen,
        source: entry.source
      });

      topTerms.forEach(term => {
        if (!termToEntryIds.has(term)) {
          termToEntryIds.set(term, []);
        }
        const entryIds = termToEntryIds.get(term)!;
        if (!entryIds.includes(entry.entryId)) {
          entryIds.push(entry.entryId);
          if (entryIds.length > 200) {
            entryIds.shift();
          }
        }
      });
    }

    return {
      indexVersion: "v1",
      builtAt: new Date().toISOString(),
      covers: { docChunkIds: docEntries.map(e => e.entryId) }, // Different cover format for docs
      tokenizer: "simple",
      stopwords: "default_en_small",
      termToEntryIds: Object.fromEntries(termToEntryIds),
      entryIdToTopTerms: Object.fromEntries(entryIdToTopTerms),
      entryMeta: Object.fromEntries(entryMeta)
    };
  }
}
```

### Search Scoring Algorithm

```typescript
class SearchScorer {
  scoreEntries(indexData: IndexV1Data, queryTerms: string[], limit: number) {
    const entryScores = new Map<string, number>();
    const entryTermMatches = new Map<string, Set<string>>();

    // Find entries for each query term
    queryTerms.forEach(term => {
      const entryIds = indexData.termToEntryIds[term] || [];
      entryIds.forEach(entryId => {
        if (!entryTermMatches.has(entryId)) {
          entryTermMatches.set(entryId, new Set());
        }
        entryTermMatches.get(entryId)!.add(term);
      });
    });

    // Score entries
    entryTermMatches.forEach((matchedTerms, entryId) => {
      let score = 0;
      
      // +3 for each exact term match
      score += matchedTerms.size * 3;
      
      // +2 if multiple query terms match
      if (matchedTerms.size > 1) {
        score += 2;
      }
      
      // Recency bonus (newer turnId = higher score)
      const entryMeta = indexData.entryMeta[entryId];
      if (entryMeta?.turnId) {
        score += Math.min(entryMeta.turnId / 10, 5); // Cap recency bonus at 5
      }
      
      entryScores.set(entryId, score);
    });

    // Sort by score, then recency, then createdAt, then entryId for deterministic tie-breaking
    return Array.from(entryScores.entries())
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1]; // Score descending
        
        const aEntry = indexData.entryMeta[a[0]];
        const bEntry = indexData.entryMeta[b[0]];
        
        // Tie-break by turnId (newer first)
        if (aEntry?.turnId && bEntry?.turnId && aEntry.turnId !== bEntry.turnId) {
          return bEntry.turnId - aEntry.turnId;
        }
        
        // Tie-break by createdAt (newer first)
        if (aEntry?.createdAt !== bEntry?.createdAt) {
          return bEntry.createdAt.localeCompare(aEntry.createdAt);
        }
        
        // Final tie-break by entryId (stable)
        return a[0].localeCompare(b[0]);
      })
      .slice(0, limit)
      .map(([entryId, score]) => ({
        entryId,
        score,
        terms: Array.from(entryTermMatches.get(entryId) || []),
        turnId: indexData.entryMeta[entryId]?.turnId,
        type: indexData.entryMeta[entryId]?.type
      }));
  }

  // Define "poor results" criteria for fallback
  shouldFallbackToSubstring(results: any[], queryTerms: string[]): boolean {
    return results.length < 3 || 
           results[0]?.score < 6 || 
           !results.some(r => r.terms.length > 1);
  }
}
```

## API Design

### REST Endpoints

```typescript
// Session Management
POST   /api/sessions                    → { sessionId }
GET    /api/sessions/:sessionId/context/stats → ContextStats
POST   /api/sessions/:sessionId/context/upload → ContextStats
POST   /api/sessions/:sessionId/context/compact → { newEntryIds, stats }

// Chat & Runs
POST   /api/sessions/:sessionId/chat   → SSE Stream
POST   /api/sessions/:sessionId/runs/:runId/cancel → { success }
GET    /api/sessions/:sessionId/runs/:runId → RunTrace
```

### SSE Event Types

```typescript
interface SSEEvents {
  run_started: { runId: string; query: string };
  operation_started: { operation: string; params: any };
  operation_completed: { operation: string; result: any; budgetUsed: any };
  subcall_started: { textCharLen: number; entryIds?: string[]; instruction: string }; // Privacy: no full text
  subcall_completed: { result: string; cached: boolean; latency: number };
  final_answer: { answer: string };
  run_finished: { runId: string; status: string; totalTime: number };
  error: { message: string; operation?: string };
}
```

## LLM Provider Abstraction

### LLMClient Interface

```typescript
interface LLMClient {
  callRoot(params: {
    messages: Message[];
    tools: ToolDefinition[];
    model: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{
    content?: string;
    toolCalls?: ToolCall[];
    finishReason: string;
  }>;

  callSub(params: {
    messages: Message[];
    model: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{
    content: string;
    finishReason: string;
  }>;
}

// Implementations: OpenRouterClient, OpenAIClient, AnthropicClient, etc.
class OpenRouterClient implements LLMClient {
  // Implementation details...
}
```

## RLM Engine Flow

### Post-Run Context Commit

```typescript
class RLMEngine {
  async executeRun(sessionId: string, query: string): Promise<RLMRun> {
    const run = this.initializeRun(sessionId, query);
    
    try {
      // Main RLM loop with tool calling
      let iterations = 0;
      while (iterations < run.budget.maxIterations) {
        const response = await this.llmClient.callRoot({
          messages: this.buildMessages(run),
          tools: this.getAvailableTools(),
          model: run.modelConfig.rootModel
        });

        if (response.content?.includes('FINAL(')) {
          run.finalAnswer = this.extractFinalAnswer(response.content);
          break;
        }

        if (response.toolCalls) {
          await this.executeToolCalls(run, response.toolCalls);
        }

        iterations++;
      }

      if (iterations >= run.budget.maxIterations) {
        run.status = 'budget_exceeded';
      } else {
        run.status = 'complete';
      }

      // Post-run commit: append context entries
      await this.commitRunToContext(sessionId, query, run.finalAnswer, run.runId);
      
    } catch (error) {
      run.status = 'error';
      throw error;
    }

    return run;
  }

  private async commitRunToContext(sessionId: string, userQuery: string, assistantAnswer: string, runId: string) {
    const nextTurnId = await this.contextStore.getNextTurnId(sessionId);
    
    // Append user entry
    await this.contextStore.addEntry({
      sessionId,
      type: 'turn_user',
      turnId: nextTurnId,
      source: 'chat',
      text: userQuery,
      meta: { runId }
    });

    // Append assistant entry
    await this.contextStore.addEntry({
      sessionId,
      type: 'turn_assistant', 
      turnId: nextTurnId,
      source: 'chat',
      text: assistantAnswer,
      meta: { runId }
    });

    // Maybe trigger index snapshot
    if (nextTurnId % 10 === 0) {
      await this.indexingService.createSnapshot(sessionId, nextTurnId - 9, nextTurnId);
    }

    // Maybe trigger compaction
    await this.checkAndTriggerCompaction(sessionId);
  }
}
```

## Frontend Architecture

### Component Structure

```
src/
├── app/
│   ├── page.tsx                 # Main chat interface
│   ├── api/
│   │   ├── sessions/
│   │   └── chat/
│   └── globals.css
├── components/
│   ├── ContextPanel.tsx         # Left panel: context management
│   ├── ChatInterface.tsx        # Right panel: chat + input
│   ├── TraceViewer.tsx          # Developer trace inspector
│   ├── StatusIndicator.tsx      # Real-time status updates
│   └── ui/                      # Reusable UI components
├── lib/
│   ├── context-store.ts         # Context storage layer
│   ├── rlm-engine.ts           # RLM execution engine
│   ├── indexing.ts             # Level 1 indexing
│   ├── api-client.ts           # Frontend API client
│   └── types.ts                # Shared TypeScript types
└── hooks/
    ├── useSession.ts           # Session management
    ├── useChat.ts              # Chat state & SSE
    └── useTrace.ts             # Trace viewing
```

### State Management

```typescript
// Session Context
interface SessionState {
  sessionId: string | null;
  contextStats: ContextStats | null;
  isLoading: boolean;
  error: string | null;
}

// Chat Context  
interface ChatState {
  messages: ChatMessage[];
  currentRun: RLMRun | null;
  isProcessing: boolean;
  status: string;
  trace: RLMOperation[];
}

// UI Context
interface UIState {
  showTrace: boolean;
  selectedTraceRun: string | null;
  contextPanelCollapsed: boolean;
}
```

## Security Considerations

### Input Validation
- Sanitize all user inputs before storage
- Validate file uploads (size, type, content)
- Escape content in UI to prevent XSS

### REPL Security
- No arbitrary code execution - only predefined operations
- Input size limits on all operations
- Output truncation to prevent memory exhaustion
- Timeout enforcement on all operations

### API Security
- Rate limiting on all endpoints
- Input validation and sanitization
- Proper error handling without information leakage

## Performance Optimizations

### Caching Strategy
```typescript
interface CacheConfig {
  subcallCache: {
    ttl: number; // 1 hour
    maxSize: number; // 1000 entries
    keyFormat: 'sha256(text + instruction + model)';
  };
  
  searchCache: {
    ttl: number; // 10 minutes
    maxSize: number; // 100 entries
    keyFormat: 'sha256(sessionId + query + limit)';
  };
  
  contextStatsCache: {
    ttl: number; // 5 minutes
    invalidateOn: ['new_entry', 'compaction'];
  };
}
```

### Database Optimizations
- Proper indexing on frequently queried columns
- Connection pooling for concurrent requests
- Prepared statements for common queries
- Pagination for large result sets

### Frontend Optimizations
- Virtual scrolling for large chat histories
- Debounced search inputs
- Lazy loading of trace data
- Optimistic UI updates where safe

## Configuration

### Environment Variables
```bash
# Database
DATABASE_URL=./data/rlm-chat.db

# LLM Configuration
OPENROUTER_API_KEY=sk-or-v1-...
ROOT_MODEL=anthropic/claude-3-sonnet
SUB_MODEL=anthropic/claude-3-haiku

# Budget Defaults
MAX_ITERATIONS=8
MAX_SUBCALLS_TOTAL=40
MAX_SUBCALLS_PER_ITER=8
MAX_RUNTIME_MS=90000
MAX_INPUT_CHARS_SUBCALL=200000
MAX_OUTPUT_CHARS_SUBCALL=4000

# Indexing Configuration
INDEX_SNAPSHOT_EVERY_TURNS=10
INDEX_TOP_TERMS_PER_ENTRY=40
INDEX_MAX_ENTRYIDS_PER_TERM=200
INDEX_MAX_UNIQUE_TERMS_PER_SNAPSHOT=10000  # Reduced from 50k to prevent bloat

# Compaction Triggers
COMPACTION_CHAR_THRESHOLD=2000000
COMPACTION_ENTRY_THRESHOLD=500
COMPACTION_TURN_THRESHOLD=50
```

## Testing Strategy

### Unit Tests
- Context store operations
- Indexing algorithms
- Search scoring
- REPL operations
- Budget enforcement

### Integration Tests
- Full RLM run execution
- SSE streaming
- Database operations
- API endpoints

### Acceptance Tests
- Growing context verification
- Index creation and usage
- Compaction triggers
- Budget limit enforcement
- UI trace visibility
- Fallback search behavior

## Deployment Architecture

### Development Setup
```bash
npm install
npm run dev          # Start Next.js dev server
npm run test         # Run test suite
npm run build        # Production build
npm run start        # Production server
```

### Production Considerations
- SQLite file persistence
- Log aggregation
- Health check endpoints
- Graceful shutdown handling
- Resource monitoring

This design provides a solid foundation for implementing the RLM chat system with all the specified requirements while maintaining simplicity and security.