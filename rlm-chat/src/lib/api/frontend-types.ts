/**
 * Frontend Types
 * 
 * Type definitions specific to frontend state management.
 * These types bridge the gap between API responses and React state.
 */

import type {
    ContextStatsResponse,
    TraceSummary,
    RunTrace,
} from './types';

// ============================================================================
// Message Types
// ============================================================================

export type MessageRole = 'user' | 'assistant' | 'system';

export type MessageStatus = 'pending' | 'streaming' | 'complete' | 'error';

export interface Message {
    id: string;
    role: MessageRole;
    content: string;
    timestamp: Date;
    status: MessageStatus;
    runStatus?: 'running' | 'complete' | 'error' | 'canceled' | 'budget_exceeded' | 'awaiting_approval';
    preview?: string;
    toolCalls?: Array<{
        id: string;
        name: string;
        args: Record<string, unknown>;
        result?: unknown;
    }>;
    // Plan/_spec embedding for high-fidelity in-chat viewing
    embeddedPlan?: {
        type: 'spec' | 'plan';
        title: string;
        filePath: string;
        content: string;
        annotations?: Array<{
            line: number;
            text: string;
            type: 'question' | 'suggestion' | 'approved' | 'rejected';
            timestamp: string;
        }>;
    };
}

// ============================================================================
// Chat State
// ============================================================================

export interface ChatState {
    messages: Message[];
    isProcessing: boolean;
    error: string | null;
    currentRunId: string | null;
    cancellationId: string | null;
}

export interface ChatActions {
    sendMessage: (query: string) => Promise<void>;
    cancelRun: () => Promise<void>;
    clearError: () => void;
    resetChat: () => void;
}

// ============================================================================
// Budget State
// ============================================================================

export interface BudgetState {
    maxIterations: number;
    maxSubcalls: number;
    maxRuntimeMs: number;
    usedIterations: number;
    usedSubcalls: number;
    usedRuntimeMs: number;
}

export interface BudgetProgress {
    iterations: {
        used: number;
        max: number;
        percentage: number;
    };
    subcalls: {
        used: number;
        max: number;
        percentage: number;
    };
    runtime: {
        usedMs: number;
        maxMs: number;
        percentage: number;
    };
}

// ============================================================================
// Operation State
// ============================================================================

export type OperationStatus = 'started' | 'completed';

export interface OperationState {
    id: string;
    type: string;
    status: OperationStatus;
    params: Record<string, unknown>;
    resultMeta?: {
        count?: number;
        chars?: number;
        cached?: boolean;
        additions?: number;
        deletions?: number;
    };
    duration?: number;
    timestamp: Date;
}

// ============================================================================
// Run State
// ============================================================================

export interface RunState {
    runId: string;
    status: RunTrace['status'];
    totalOps: number;
    totalSubcalls: number;
    entriesCreated: number;
    startedAt: Date;
    finishedAt?: Date;
}

// ============================================================================
// Context State
// ============================================================================

export interface ContextState {
    stats: ContextStatsResponse | null;
    isLoading: boolean;
    error: string | null;
    lastUpdated: Date | null;
}

export interface TaskItem {
    id: string;
    description: string;
    status: 'pending' | 'done';
    order: number;
}

export interface UploadProgress {
    isUploading: boolean;
    progress: number;
    status: 'idle' | 'uploading' | 'success' | 'error';
    error?: string;
}

// ============================================================================
// Trace State
// ============================================================================

export interface TraceListState {
    traces: TraceSummary[];
    isLoading: boolean;
    error: string | null;
    hasMore: boolean;
}

export interface TraceFilter {
    status?: RunTrace['status'];
    dateRange?: {
        start: Date;
        end: Date;
    };
    searchQuery?: string;
}

// ============================================================================
// UI State
// ============================================================================

export type TabType = 'chat' | 'context' | 'traces' | 'workspace';

export interface TabState {
    activeTab: 'chat' | 'context' | 'traces';
    setActiveTab: (tab: 'chat' | 'context' | 'traces') => void;
}

export interface ExpandState {
    expandedTraceId: string | null;
    expandedOperationId: string | null;
    toggleTrace: (runId: string) => void;
    toggleOperation: (operationId: string) => void;
    collapseAll: () => void;
}

// ============================================================================
// Theme
// ============================================================================

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeState {
    mode: ThemeMode;
    resolvedMode: 'light' | 'dark';
    toggleTheme: () => void;
    setMode: (mode: ThemeMode) => void;
}

// ============================================================================
// Session State
// ============================================================================

export interface Project {
    projectId: string;
    name: string;
    rootPath: string;
    createdAt: Date;
}

export interface ProjectState {
    projects: Project[];
    currentProject: Project | null;
    isLoading: boolean;
    error: string | null;
}

export interface SessionState {
    sessionId: string | null;
    projectId: string | null;
    createdAt: Date | null;
    isInitialized: boolean;
    isLoading: boolean;
    error: string | null;
}

// ============================================================================
// Event Handler Types
// ============================================================================

export interface SSEHandlers {
    onRunStarted?: (data: { runId: string; queryPreview: string }) => void;
    onOperationStarted?: (data: { operation: string; params: Record<string, unknown> }) => void;
    onOperationCompleted?: (data: { operation: string; resultMeta: Record<string, unknown>; duration: number; result?: unknown }) => void;
    onFinalAnswer?: (data: { answer?: string; answerLength: number }) => void;
    onComplete?: (data: { runId: string; status: string; runStatus?: string; finalAnswer: string | null; entriesCreated: string[]; indexSnapshotCreated: boolean; compactionTriggered: boolean }) => void;
    onRunFinished?: (data: { status: RunTrace['status']; totalTime: number; totalOps: number; totalSubcalls: number; entriesCreated: number }) => void;
    onError?: (data: { code: string; message: string }) => void;
    onBudgetWarning?: (data: { percentUsed: number; limitType: string; remaining: number }) => void;
}
