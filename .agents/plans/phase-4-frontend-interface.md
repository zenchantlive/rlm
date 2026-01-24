# Feature: Phase 4 - Frontend Interface Implementation

The following plan should be complete, but its important that you validate documentation and codebase patterns and task sanity before you start implementing.

Pay special attention to naming of existing utils types and models. Import from the right files etc.

## Feature Description

Phase 4 implements the complete frontend interface for the RLM Chat System, transforming the current Next.js boilerplate into a functional chat application with real-time updates, context management, developer trace inspection, and a distinctive "Scientific Laboratory" aesthetic that reflects the engineering nature of the RLM system.

**Core Components to Build:**
- **ChatInterface**: Main chat interaction area with message display, input, and real-time streaming updates
- **ContextPanel**: Context statistics, file upload, and compaction controls
- **StatusIndicator**: Real-time system status and budget tracking during runs
- **TraceViewer**: Developer inspection tool for run traces, operations, and subcall details
- **State Management**: React hooks for session, chat (with SSE), and trace data management

## User Story

As a **user of the RLM Chat System**
I want to **interact with a polished web interface that shows real-time processing, context management, and developer trace inspection**
So that **I can effectively use the RLM system while monitoring its internal operations and resource usage**

As a **developer debugging the RLM system**
I want to **inspect detailed run traces showing operations, subcalls, budget usage, and timing**
So that **I can understand how the system behaves and identify issues**

## Problem Statement

The RLM Chat System backend (Phases 1-3) is complete with:
- SQLite context store with indexing and search
- LLM orchestration with budget enforcement
- REST API with SSE streaming
- Session management and cancellation

**The missing frontend lacks:**
1. Chat interface for user interaction with real-time feedback
2. Context management UI (upload, stats, compaction)
3. Trace inspection capabilities for developers
4. Proper state management and SSE integration
5. Production-ready aesthetic matching the engineering domain

## Solution Statement

Build a complete React frontend using Next.js App Router with:
1. **Atomic UI components** (ChatInterface, ContextPanel, StatusIndicator, TraceViewer) with Tailwind CSS styling
2. **Custom React hooks** (useSession, useChat, useTrace) for state management and API integration
3. **SSE integration** for real-time run progress updates without polling
4. **"Scientific Laboratory" aesthetic**: Slate/teal color palette, monospaced technical accents, grid patterns, visible system metrics
5. **Code review discipline** using linus-style rigorous review of all frontend code
6. **Playwright E2E tests** generated via the playwright-test agents for comprehensive browser testing

## Feature Metadata

**Feature Type**: New Capability (Frontend)
**Estimated Complexity**: High (9 core components + hooks + tests)
**Primary Systems Affected**: 
- `rlm-chat/src/app/` - Next.js App Router pages
- `rlm-chat/src/components/` - New UI components
- `rlm-chat/src/hooks/` - New React hooks
- `rlm-chat/src/lib/api/` - API client utilities

**Dependencies**:
- Next.js 16.1.4 (already installed)
- React 19 (already installed)
- Tailwind CSS 4 (already installed)
- Playwright (for E2E testing - needs installation)
- No external UI library - pure Tailwind implementation

---

## CONTEXT REFERENCES

### Relevant Codebase Files YOU MUST READ BEFORE IMPLEMENTING!

**API Types and Endpoints:**
- `rlm-chat/src/lib/api/types.ts` (entire file) - All API request/response types, SSE event types
- `rlm-chat/src/app/api/sessions/[sessionId]/chat/route.ts` (entire file) - Chat endpoint with SSE streaming implementation
- `rlm-chat/src/app/api/sessions/[sessionId]/context/stats/route.ts` (entire file) - Stats endpoint pattern
- `rlm-chat/src/app/api/sessions/[sessionId]/traces/route.ts` (entire file) - Traces listing pattern
- `rlm-chat/src/app/api/sessions/[sessionId]/traces/[runId]/route.ts` (entire file) - Single trace retrieval

**Engine Types (for TraceViewer):**
- `rlm-chat/src/lib/engine/types.ts` (entire file) - RLMOperation, RLMRun, RunProgressEvent types

**Current Frontend Structure:**
- `rlm-chat/src/app/page.tsx` (entire file) - Current boilerplate to replace
- `rlm-chat/src/app/layout.tsx` (entire file) - Root layout with font setup
- `rlm-chat/src/app/globals.css` (entire file) - Tailwind CSS 4 configuration

**Design System:**
- `rlm-chat/tailwind.config.js` (entire file) - Tailwind configuration
- `rlm-chat/package.json` (entire file) - Dependencies and scripts

**Skills to Apply:**
- `.claude/skills/mobile-frontend/skill.md` - For UI design and aesthetics
- `.claude/skills/code-review-linus/skill.md` - For code review discipline

### New Files to Create

**Components Directory Structure:**
```
rlm-chat/src/components/
├── ui/
│   ├── Button.tsx
│   ├── Input.tsx
│   ├── Badge.tsx
│   ├── Card.tsx
│   └── Panel.tsx
├── chat/
│   ├── ChatInterface.tsx
│   ├── MessageList.tsx
│   ├── MessageInput.tsx
│   └── MessageBubble.tsx
├── context/
│   ├── ContextPanel.tsx
│   ├── ContextStats.tsx
│   └── FileUpload.tsx
├── status/
│   ├── StatusIndicator.tsx
│   ├── BudgetDisplay.tsx
│   └── OperationFeed.tsx
└── traces/
    ├── TraceViewer.tsx
    ├── TraceList.tsx
    ├── TraceDetail.tsx
    └── OperationPanel.tsx
```

**Hooks Directory:**
```
rlm-chat/src/hooks/
├── useSession.ts
├── useChat.ts
├── useTrace.ts
├── useSSE.ts
└── useApi.ts
```

**API Client:**
```
rlm-chat/src/lib/api/client.ts
```

**Test Files:**
```
rlm-chat/tests/e2e/
├── chat.spec.ts
├── context.spec.ts
├── traces.spec.ts
└── fixtures/
    └── test-session.ts
```

### Patterns to Follow

**Naming Conventions:**
- Components: PascalCase (`ChatInterface`, `ContextPanel`)
- Hooks: camelCase with `use` prefix (`useSession`, `useChat`)
- Files: kebab-case for components/hooks (`chat-interface.tsx`)
- CSS classes: Tailwind utility classes with kebab-case

**Tailwind CSS 4 Pattern (from globals.css):**
```css
@import "tailwindcss";

:root {
  --background: #ffffff;
  --foreground: #171717;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #0a0a0a;
    --foreground: #ededed;
  }
}
```

**TypeScript Strict Pattern (from CLAUDE.md):**
```typescript
// ✅ Correct - Full typing
interface SessionResponse {
    sessionId: string;
    createdAt: string;
    activeContextVersion: number;
}

// ❌ Wrong - Using any
interface SessionResponse {
    sessionId: any;
    createdAt: any;
}
```

**SSE Event Handling Pattern (from chat/route.ts):**
```typescript
// Create SSE stream with proper encoding
const stream = new ReadableStream({
    async start(controller) {
        const encoder = new TextEncoder();
        controller.enqueue(
            encoder.encode(`event: run_started\ndata: ${JSON.stringify({ runId, query })}\n\n`)
        );
    },
});
```

**Error Handling Pattern (from API routes):**
```typescript
try {
    // operation
} catch (error) {
    if (error instanceof Error && error.name === "ValidationError") {
        const apiError = mapToApiError(error);
        return NextResponse.json({ success: false, error: apiError }, { status: 400 });
    }
    const apiError = mapToApiError(error, "Operation failed");
    return NextResponse.json({ success: false, error: apiError }, { status: 500 });
}
```

---

## IMPLEMENTATION PLAN

### Phase 1: Foundation & API Client

**Tasks:**
- Set up API client utility with proper error handling
- Create TypeScript types for frontend-specific data
- Configure base styling and theme variables

### Phase 2: Core React Hooks

**Tasks:**
- Implement `useSession` hook for session management
- Implement `useChat` hook with SSE integration
- Implement `useTrace` hook for trace data handling
- Implement `useSSE` hook for real-time event streaming

### Phase 3: Core UI Components

**Tasks:**
- Build `StatusIndicator` for real-time updates
- Build `BudgetDisplay` for budget tracking
- Build `OperationFeed` for operation streaming

### Phase 4: Chat Interface

**Tasks:**
- Build `ChatInterface` main component
- Build `MessageList` with virtual scrolling support
- Build `MessageInput` with submission handling
- Build `MessageBubble` for user/assistant messages

### Phase 5: Context Management UI

**Tasks:**
- Build `ContextPanel` container
- Build `ContextStats` display component
- Build `FileUpload` with progress indicators
- Implement compaction trigger UI

### Phase 6: Trace Inspector

**Tasks:**
- Build `TraceViewer` main component
- Build `TraceList` for run history
- Build `TraceDetail` for single trace inspection
- Build `OperationPanel` for operation details

### Phase 7: Main Application Integration

**Tasks:**
- Update `page.tsx` with new application layout
- Update `layout.tsx` with proper metadata
- Configure global styles and theme

### Phase 8: Testing & Validation

**Tasks:**
- Install Playwright for E2E testing
- Create E2E test fixtures
- Generate tests using playwright-test agents
- Run and validate all tests

---

## STEP-BY-STEP TASKS

### Phase 1: Foundation & API Client

#### {CREATE} rlm-chat/src/lib/api/client.ts

- **IMPLEMENT**: Create API client with methods:
  - `createSession()` → POST /api/sessions
  - `getSession(sessionId)` → GET /api/sessions/[sessionId]
  - `uploadContext(sessionId, source, text)` → POST /api/sessions/[sessionId]/context/upload
  - `getContextStats(sessionId)` → GET /api/sessions/[sessionId]/context/stats
  - `compactContext(sessionId, force?)` → POST /api/sessions/[sessionId]/context/compact
  - `sendChat(sessionId, query, options?)` → POST /api/sessions/[sessionId]/chat
  - `cancelRun(sessionId, cancellationId)` → POST /api/sessions/[sessionId]/cancel
  - `listTraces(sessionId, limit?)` → GET /api/sessions/[sessionId]/traces
  - `getTrace(sessionId, runId)` → GET /api/sessions/[sessionId]/traces/[runId]
- **PATTERN**: Follow error handling from `rlm-chat/src/lib/api/errors.ts`
- **IMPORTS**: `ApiResponse`, `ChatRequest`, `ContextStatsResponse` from `./types`
- **GOTCHA**: Handle SSE streams separately - don't use fetch for streaming
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/lib/api/frontend-types.ts

- **IMPLEMENT**: Frontend-specific types:
  - `Message` (user/assistant with content, timestamp, status)
  - `ChatState` (messages, isLoading, error, runId)
  - `TraceWithStatus` (trace summary with expanded state)
  - `BudgetState` (used vs max for iterations, subcalls, runtime)
- **PATTERN**: Mirror backend types from `rlm-chat/src/lib/api/types.ts`
- **GOTCHA**: Add strict typing, no `any` or `unknown`
- **VALIDATE**: `cd rlm-chat && npx tsc --noEmit`

---

### Phase 2: React Hooks

#### {CREATE} rlm-chat/src/hooks/useSSE.ts

- **IMPLEMENT**: Custom hook for SSE connection management:
  - Connect to SSE endpoint on mount
  - Parse event types and dispatch to handlers
  - Handle reconnection on disconnect
  - Cleanup on unmount
  - Return connection state
- **PATTERN**: Follow SSE implementation from `rlm-chat/src/app/api/sessions/[sessionId]/chat/route.ts`
- **IMPORTS**: `SSEEvent` from `@/lib/api/types`
- **GOTCHA**: Handle browser EventSource vs Node.js ReadableStream - use `eventsource` polyfill for client
- **VALIDATE**: `cd rlm-chat && npm run test -- --run src/hooks/useSSE.test.ts`

#### {CREATE} rlm-chat/src/hooks/useSession.ts

- **IMPLEMENT**: Session management hook:
  - `createSession()` → creates new session
  - `session` → current session state
  - `stats` → context statistics
  - `refreshStats()` → refetch stats
- **PATTERN**: Follow session patterns from `rlm-chat/src/lib/engine/session-manager.ts`
- **IMPORTS**: `SessionResponse`, `ContextStatsResponse` from `@/lib/api/types`
- **VALIDATE**: `cd rlm-chat && npm run test -- --run src/hooks/useSession.test.ts`

#### {CREATE} rlm-chat/src/hooks/useChat.ts

- **IMPLEMENT**: Chat interaction hook:
  - `sendMessage(query)` → sends chat message, returns runId
  - `cancelRun()` → cancels current run
  - `messages` → array of messages
  - `isProcessing` → boolean state
  - `budgetUsed` → current budget consumption
- **PATTERN**: Follow SSE event handling from `rlm-chat/src/app/api/sessions/[sessionId]/chat/route.ts`
- **IMPORTS**: `useSSE` from `./useSSE`, `ChatRequest` from `@/lib/api/types`
- **GOTCHA**: Handle SSE events: run_started, operation_started, operation_completed, final_answer, run_finished
- **VALIDATE**: `cd rlm-chat && npm run test -- --run src/hooks/useChat.test.ts`

#### {CREATE} rlm-chat/src/hooks/useTrace.ts

- **IMPLEMENT**: Trace data hook:
  - `listTraces(limit?)` → fetch trace list
  - `getTrace(runId)` → fetch single trace
  - `traces` → trace list state
  - `selectedTrace` → currently selected trace
  - `isLoading` → loading state
- **PATTERN**: Follow trace patterns from `rlm-chat/src/lib/engine/types.ts`
- **IMPORTS**: `TraceSummary`, `TraceResponse` from `@/lib/api/types`
- **VALIDATE**: `cd rlm-chat && npm run test -- --run src/hooks/useTrace.test.ts`

---

### Phase 3: Core UI Components

#### {CREATE} rlm-chat/src/components/ui/Button.tsx

- **IMPLEMENT**: Reusable button component with variants:
  - `primary` - Main action buttons
  - `secondary` - Secondary actions
  - `danger` - Destructive actions (cancel)
  - `ghost` - Subtle actions
- **STYLE**: Use distinctive "Scientific Laboratory" aesthetic
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/ui/Input.tsx

- **IMPLEMENT**: Text input with label, error state, focus states
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/ui/Badge.tsx

- **IMPLEMENT**: Status badges for:
  - `success` - Completed
  - `warning` - Running/warning
  - `error` - Error/failed
  - `info` - Neutral info
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/status/BudgetDisplay.tsx

- **IMPLEMENT**: Visual budget consumption display:
  - Progress bars for maxIterations, maxSubcalls, maxRuntimeMs
  - Color coding (green/yellow/red based on percentage)
  - Numeric display with units (ms, ops, calls)
- **PATTERN**: Budget types from `rlm-chat/src/lib/runtime/budget.ts`
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/status/OperationFeed.tsx

- **IMPLEMENT**: Real-time operation log during runs:
  - Operation name, timestamp, duration
  - Expandable for params and results
  - Cached indicator for subcalls
- **PATTERN**: RLMOperation from `rlm-chat/src/lib/engine/types.ts`
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/status/StatusIndicator.tsx

- **IMPLEMENT**: Main status display:
  - Current run state (idle/running/complete/error)
  - BudgetDisplay integration
  - OperationFeed integration
  - Cancel button when running
- **VALIDATE**: `cd rlm-chat && npm run lint`

---

### Phase 4: Chat Interface

#### {CREATE} rlm-chat/src/components/chat/MessageBubble.tsx

- **IMPLEMENT**: Message display component:
  - User vs Assistant styling differentiation
  - Timestamp display with formatting
  - Copy-to-clipboard action
  - Markdown rendering for assistant responses
- **STYLE**: "Scientific Laboratory" aesthetic - monospaced metadata, clean typography
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/chat/MessageList.tsx

- **IMPLEMENT**: Scrollable message container:
  - Virtual scrolling for large message histories
  - Auto-scroll to bottom on new messages
  - Smooth animations for new messages
  - Loading indicator while processing
- **PATTERN**: Follow React 19 patterns from existing codebase
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/chat/MessageInput.tsx

- **IMPLEMENT**: Chat input component:
  - Multi-line textarea with auto-resize
  - Submit button with loading state
  - Character count display
  - Keyboard shortcuts (Cmd/Ctrl+Enter to submit)
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/chat/ChatInterface.tsx

- **IMPLEMENT**: Main chat container:
  - MessageList integration
  - MessageInput integration
  - Connection status indicator
  - Error display and recovery options
- **PATTERN**: Follow hook patterns from Phase 2
- **VALIDATE**: `cd rlm-chat && npm run lint`

---

### Phase 5: Context Management UI

#### {CREATE} rlm-chat/src/components/context/ContextStats.tsx

- **IMPLEMENT**: Context statistics display:
  - Total characters count
  - Entry count by type (doc_chunk, turn_user, turn_assistant, summary)
  - Newest turn ID indicator
  - Visual progress indicators
- **PATTERN**: ContextStatsResponse from `rlm-chat/src/lib/api/types.ts`
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/context/FileUpload.tsx

- **IMPLEMENT**: File upload component:
  - Drag-and-drop zone
  - File type validation (.txt, .md, .json, .py, .ts, etc.)
  - Progress indicator during upload
  - Upload status feedback (success/error)
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/context/ContextPanel.tsx

- **IMPLEMENT**: Context management container:
  - ContextStats integration
  - FileUpload integration
  - Manual compaction trigger
  - Compact status feedback
- **VALIDATE**: `cd rlm-chat && npm run lint`

---

### Phase 6: Trace Inspector

#### {CREATE} rlm-chat/src/components/traces/TraceList.tsx

- **IMPLEMENT**: Trace history list:
  - List of runs with status, duration, timestamp
  - Expandable summary view
  - Click to select trace
  - Empty state handling
- **PATTERN**: TraceSummary from `rlm-chat/src/lib/api/types.ts`
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/traces/OperationPanel.tsx

- **IMPLEMENT**: Operation detail display:
  - Operation type, params, result
  - Duration and timestamp
  - Expandable nested subcalls
  - Cached indicator for repeated calls
- **PATTERN**: RLMOperation from `rlm-chat/src/lib/engine/types.ts`
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/traces/TraceDetail.tsx

- **IMPLEMENT**: Single trace detail view:
  - Run metadata (runId, status, duration, model config)
  - Budget usage display
  - OperationPanel integration for operations list
  - Final answer display
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {CREATE} rlm-chat/src/components/traces/TraceViewer.tsx

- **IMPLEMENT**: Main trace inspector:
  - TraceList integration
  - TraceDetail integration
  - Split view (list + detail)
  - Keyboard navigation
- **VALIDATE**: `cd rlm-chat && npm run lint`

---

### Phase 7: Main Application Integration

#### {UPDATE} rlm-chat/src/app/globals.css

- **IMPLEMENT**: Extend Tailwind theme with "Scientific Laboratory" colors:
  - Slate foundation palette
  - Teal accent colors for system indicators
  - Amber for warnings, red for errors
  - Grid pattern backgrounds
  - Monospace font for technical data
- **PATTERN**: Follow Tailwind CSS 4 pattern from current file
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {UPDATE} rlm-chat/src/app/layout.tsx

- **IMPLEMENT**: Update root layout:
  - Change title to "RLM Chat System"
  - Add description metadata
  - Set proper viewport
- **VALIDATE**: `cd rlm-chat && npm run lint`

#### {UPDATE} rlm-chat/src/app/page.tsx

- **IMPLEMENT**: Replace boilerplate with full application:
  - Session initialization on first load
  - Main layout with ChatInterface, ContextPanel, StatusIndicator
  - Developer mode toggle for TraceViewer
  - Responsive design for mobile/tablet/desktop
- **PATTERN**: Use hooks from Phase 2 and components from Phases 3-6
- **VALIDATE**: `cd rlm-chat && npm run build`

---

### Phase 8: Testing & Validation

#### {INSTALL} Playwright

- **IMPLEMENT**: Install Playwright for E2E testing:
  - `cd rlm-chat && npm install -D @playwright/test`
  - `npx playwright install`
- **VALIDATE**: `cd rlm-chat && npx playwright --version`

#### {CREATE} rlm-chat/tests/e2e/fixtures/test-session.ts

- **IMPLEMENT**: Test fixture:
  - Create test session before tests
  - Cleanup session after tests
  - Helper methods for common operations
- **PATTERN**: Follow test patterns from existing `*.test.ts` files
- **VALIDATE**: `cd rlm-chat && npm run test -- --run tests/e2e/fixtures/test-session.ts`

#### {GENERATE} rlm-chat/tests/e2e/chat.spec.ts

- **IMPLEMENT**: Generate chat E2E test using playwright-test-generator agent:
  - Test user journey: create session → send message → receive response
  - Test real-time updates during processing
  - Test cancellation functionality
  - Test error handling (invalid session, network errors)
- **VALIDATE**: `cd rlm-chat && npx playwright test tests/e2e/chat.spec.ts`

#### {GENERATE} rlm-chat/tests/e2e/context.spec.ts

- **IMPLEMENT**: Generate context management E2E test:
  - Test file upload flow
  - Test stats display updates
  - Test compaction trigger
- **VALIDATE**: `cd rlm-chat && npx playwright test tests/e2e/context.spec.ts`

#### {GENERATE} rlm-chat/tests/e2e/traces.spec.ts

- **IMPLEMENT**: Generate trace inspector E2E test:
  - Test trace list display
  - Test trace detail view
  - Test operation expansion
- **VALIDATE**: `cd rlm-chat && npx playwright test tests/e2e/traces.spec.ts`

#### {RUN} All Tests

- **VALIDATE**: Execute full test suite:
  - `cd rlm-chat && npm run test`
  - `cd rlm-chat && npx playwright test`
  - `cd rlm-chat && npm run build`

---

## TESTING STRATEGY

### Unit Tests

**Scope:** All React hooks and utility functions
**Framework:** Vitest (same as backend)
**Coverage Requirement:** 80%+

**Test Files:**
- `src/hooks/*.test.ts` - Each hook needs full test coverage
- `src/lib/api/client.test.ts` - API client tests

**Key Test Scenarios:**
- Hook state management (loading, error, success states)
- SSE event handling and parsing
- Error handling and retry logic
- Cleanup on unmount

### Integration Tests

**Scope:** Component integration with hooks
**Framework:** React Testing Library + Vitest
**Approach:** Test user workflows, not implementation details

**Key Scenarios:**
- Full chat flow (send message → receive response → display)
- Context upload flow (select file → upload → verify stats)
- Trace inspection flow (select trace → view detail → expand operation)

### E2E Tests

**Scope:** Full browser testing
**Framework:** Playwright
**Approach:** Use playwright-test agents for test generation

**Critical User Journeys:**
1. Create session → send first message → see response
2. Upload document → verify stats update
3. Run multiple turns → trigger compaction → verify summary
4. View trace → expand operations → see subcall details

### Edge Cases

- Network disconnection during chat
- Session expiration
- Large file uploads
- Rapid successive messages
- Budget exhaustion mid-run
- Invalid API responses

---

## VALIDATION COMMANDS

### Level 1: Syntax & Style

```bash
cd rlm-chat

# ESLint
npm run lint

# TypeScript check
npx tsc --noEmit

# Tailwind CSS (if applicable)
npm run lint:css
```

### Level 2: Unit Tests

```bash
cd rlm-chat

# Run all unit tests
npm run test

# Run specific test file
npm run test -- --run src/hooks/useChat.test.ts

# Watch mode
npm run test:watch
```

### Level 3: E2E Tests

```bash
cd rlm-chat

# Install Playwright browsers
npx playwright install

# Run all E2E tests
npx playwright test

# Run specific test file
npx playwright test tests/e2e/chat.spec.ts

# headed mode for debugging
npx playwright test --headed
```

### Level 4: Build Validation

```bash
cd rlm-chat

# Production build
npm run build

# Start production server (for manual testing)
npm run start
```

### Level 5: Playwright Test Healing

If E2E tests fail, use the playwright-test-healer agent:
- Run `test_debug` to diagnose failures
- Apply fixes using `browser_generate_locator` for dynamic elements
- Iterate until tests pass

---

## ACCEPTANCE CRITERIA

- [ ] API client with all 9 methods implemented and typed
- [ ] 4 React hooks (useSSE, useSession, useChat, useTrace) with 80%+ coverage
- [ ] 15+ UI components with "Scientific Laboratory" aesthetic
- [ ] Chat interface with real-time SSE updates
- [ ] Context management with file upload and compaction
- [ ] Trace inspector with operation details
- [ ] All validation commands pass (lint, tsc, unit tests)
- [ ] E2E tests generated via playwright-test agents pass
- [ ] Production build succeeds
- [ ] No regressions in existing backend functionality

---

## CODE REVIEW REQUIREMENTS (Linus Style)

All code must pass linus-style code review before merging:

### Review Checklist

**Correctness & Safety**
- [ ] No race conditions in SSE handling
- [ ] Proper cleanup on component unmount
- [ ] Error boundaries for component failures

**Performance**
- [ ] No unnecessary re-renders (use memoization)
- [ ] Efficient list rendering (virtual scrolling for message list)
- [ ] Proper dependency arrays in useEffect/useCallback

**Design**
- [ ] Clean component APIs (props interface)
- [ ] Consistent error handling patterns
- [ ] No prop drilling (use context or composition)

**Maintainability**
- [ ] Clear naming (components, variables, functions)
- [ ] JSDoc comments for public APIs
- [ ] No commented-out code

**Test Quality**
- [ ] Tests verify behavior, not implementation
- [ ] Tests cover error cases
- [ ] No brittle selectors (use data-testid sparingly)

### Self-Review Protocol

Before committing, score yourself:
1. **Specificity**: Every issue has line numbers (0-10)
2. **Actionability**: Every criticism has concrete fix (0-10)
3. **Prioritization**: Most impactful issues first (0-10)
4. **Balance**: Acknowledged strengths and weaknesses (0-10)
5. **Test Rigor**: Called out weak tests (0-10)

If any dimension scores <7, revise that section before submitting.

---

## COMPLETION CHECKLIST

- [ ] All 8 phases completed in order
- [ ] Each phase validation passed immediately
- [ ] All validation commands executed successfully
- [ ] Full test suite passes (unit + E2E)
- [ ] No linting or type checking errors
- [ ] Production build succeeds
- [ ] Code reviewed using linus criteria
- [ ] Acceptance criteria all met
- [ ] Documentation updated (if applicable)

---

## NOTES

### Design Direction: "Scientific Laboratory" Aesthetic

The frontend should have a distinctive, memorable aesthetic that reflects the engineering nature of RLM:

**Color Palette:**
- Base: Slate grays (50-900)
- Accents: Teal (500-700) for system/metrics
- Warnings: Amber (500-600)
- Errors: Red (500-600)
- Success: Emerald (500-600)

**Typography:**
- Display: Geist Sans (current)
- Body: Geist Sans
- Technical data: Geist Mono (budget, timestamps, operation names)

**Visual Elements:**
- Subtle grid patterns on backgrounds
- Monospaced technical labels
- Visible borders and separators
- Technical badge indicators (cached, iterations, runtime)
- Animated progress bars for budget consumption

**Motion:**
- Staggered entry for messages
- Smooth expansion for trace operations
- Pulse animation for active processing
- Fade transitions for status changes

### Avoiding Generic AI Aesthetic

Per the mobile-frontend skill, we avoid:
- ❌ Generic gradients and glowing effects
- ❌ Overused purple/blue color schemes
- ❌ Clichéd chat interface patterns
- ❌ Cookie-cutter component designs

Instead, embrace:
- ✅ Raw, technical precision
- ✅ Visible system metrics and data
- ✅ Functional, purposeful animations
- ✅ Distinctive color coding (teal for system, not purple for "AI")

### Code Review Integration

The code-review-linus skill should be applied to:
1. **All new components** before committing
2. **All hook implementations** for proper state management
3. **All test files** for test quality evaluation
4. **Integration points** for race conditions and edge cases

Use the skill's Self-Review Protocol before each commit.

### Playwright Agent Workflow

For E2E testing:
1. Use **playwright-test-planner** first to explore UI and design scenarios
2. Use **playwright-test-generator** to generate actual test code
3. Use **playwright-test-healer** if tests fail

This ensures comprehensive, maintainable test coverage.

