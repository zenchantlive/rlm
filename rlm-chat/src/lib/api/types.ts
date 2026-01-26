/**
 * API Types
 * 
 * Type definitions for REST API requests and responses.
 * These types are separate from internal domain types to prevent
 * coupling between API and engine layers.
 */

import type { RunTrace } from '../db/context-store';

export type { RunTrace };

// ============================================================================
// Request Types
// ============================================================================

export interface CreateSessionRequest {
    sessionId?: string;  // Optional, generated if not provided
}

export interface UploadContextRequest {
    source: string;
    text: string;
}

export interface ChatRequest {
    query: string;
    enableStreaming?: boolean;
    cancellationId?: string;
    skipGating?: boolean; // NEW: Allow approved runs to bypass planning gates
}

export interface CancelRunRequest {
    cancellationId: string;
}

export interface CompactContextRequest {
    force?: boolean;  // Force compaction even below threshold
}

export interface ListEntriesQuery {
    type?: 'doc_chunk' | 'turn_user' | 'turn_assistant' | 'summary' | 'index_v1' | 'system_meta';
    limit?: number;
    offset?: number;
    newest_first?: boolean;
}

export interface ListTracesQuery {
    limit?: number;
}

// ============================================================================
// Response Types
// ============================================================================

export interface TaskItem {
    id: string;
    description: string;
    status: 'pending' | 'done';
    order: number;
}

export interface TaskRegistryResponse {
    tasks: TaskItem[];
}

export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: ApiError;
}

export interface ApiError {
    code: string;
    message: string;
    requestId: string;
}

export interface Project {
    projectId: string;
    name: string;
    rootPath: string;
    createdAt: string;
}

export interface SessionResponse {
    sessionId: string;
    projectId: string;
    createdAt: string;
    lastActive: string;
}

export interface SessionListResponse {
    sessions: SessionResponse[];
    total: number;
}

export interface ContextUploadResponse {
    entryIds: string[];
    chunks: number;
    totalChars: number;
}

export interface ContextStatsResponse {
    totalChars: number;
    entryCount: number;
    countsByType: Record<string, number>;
    newestTurnId?: number;
}

export interface CompactContextResponse {
    compacted: boolean;
    summaryEntryId?: string;
    fromTurnId?: number;
    toTurnId?: number;
}

export interface ChatResponse {
    runId: string;
    status: RunTrace['status'];
    finalAnswer?: string;
    entriesCreated: string[];
    indexSnapshotCreated: boolean;
    compactionTriggered: boolean;
}

export interface CancelRunResponse {
    canceled: boolean;
    status: 'canceled' | 'running' | 'complete' | 'error';
}

export interface TraceResponse {
    runId: string;
    sessionId: string;
    startedAt: string;
    endedAt?: string;
    query: string;
    status: RunTrace['status'];
    modelConfig: {
        rootModel: string;
        subModel: string;
    };
    budget: {
        maxIterations: number;
        maxSubcalls: number;
        usedIterations: number;
        usedSubcalls: number;
        maxRuntimeMs: number;
        usedRuntimeMs?: number;
    };
    operations: Array<{
        type: string;
        params: Record<string, unknown>;
        timestamp: string;
        durationMs?: number;
        result?: string | number | boolean | Record<string, unknown> | Array<unknown>;
        budgetUsed?: {
            subcalls?: number;
            inputChars?: number;
            outputChars?: number;
        };
    }>;
    finalAnswer?: string;
}

export interface TraceSummary {
    runId: string;
    startedAt: string;
    status: RunTrace['status'];
    duration: number;
    totalOps: number;
}

// ============================================================================
// SSE Event Types
// ============================================================================

export type SSEEventType =
    | 'connected'
    | 'run_started'
    | 'operation_started'
    | 'operation_completed'
    | 'subcall_started'
    | 'subcall_completed'
    | 'final_answer'
    | 'run_finished'
    | 'complete'
    | 'error'
    | 'budget_warning';

export interface SSEEvent {
    type: SSEEventType;
    data: Record<string, unknown>;
}

// Privacy-safe event payloads (no raw text)
export interface RunStartedEvent {
    type: 'run_started';
    data: {
        runId: string;
        queryPreview: string;  // First 50 chars only
        enableStreaming: boolean;
    };
}

export interface OperationStartedEvent {
    type: 'operation_started';
    data: {
        operation: string;
        paramCount: number;
    };
}

export interface OperationCompletedEvent {
    type: 'operation_completed';
    data: {
        operation: string;
        resultMeta: {
            count?: number;
            chars?: number;
            cached?: boolean;
        };
        duration: number;
    };
}

export interface FinalAnswerEvent {
    type: 'final_answer';
    data: {
        answerLength: number;
    };
}

export interface RunFinishedEvent {
    type: 'run_finished';
    data: {
        status: RunTrace['status'];
        totalTime: number;
        totalOps: number;
        totalSubcalls: number;
        entriesCreated: number;
    };
}

export interface BudgetWarningEvent {
    type: 'budget_warning';
    data: {
        percentUsed: number;
        limitType: 'iterations' | 'subcalls' | 'runtime';
        remaining: number;
    };
}

export interface ErrorEvent {
    type: 'error';
    data: {
        code: string;
        message: string;
    };
}
