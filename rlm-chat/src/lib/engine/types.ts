// src/lib/engine/types.ts

import { RunBudget, ModelConfig } from '../db/context-store';

/**
 * Execution mode for RLM runs.
 * - chat: Pure NLP responses, quick answers, no engineering lifecycle
 * - engineer: Full Spec->Plan->Build workflow with approval gates
 */
export type ExecutionMode = 'chat' | 'engineer';

/**
 * Valid statuses for an RLM run.
 */
export type RLMRunStatus = 'running' | 'complete' | 'error' | 'canceled' | 'budget_exceeded' | 'awaiting_approval';

/**
 * Configuration for the RLM engine execution.
 */
export interface RLMEngineConfig {
    // Root model for the main agent
    rootModel: string;
    // Sub model for llm_query tool calls
    subModel: string;
    // Temperature for LLM calls (default 0.7)
    temperature?: number;
    // Max tokens for responses
    maxTokens?: number;
    // Budget defaults
    defaultBudget: RunBudget;
}

/**
 * Record of a single tool execution or internal operation during a run.
 */
export interface RLMOperation {
    // The tool/operation name (e.g., 'search_terms', 'llm_query')
    type: string;
    // The project this operation is scoped to
    projectId?: string;
    // Parameters passed to the operation
    params: Record<string, string | number | boolean | undefined>;
    // Result of the operation (if completed)
    result?: string | number | boolean | Record<string, unknown> | Array<unknown>;
    // ISO timestamp when operation started
    timestamp: string;
    // Budget consumed by this specific operation
    budgetUsed: {
        subcalls?: number;
        inputChars?: number;
        outputChars?: number;
    };
    // Duration in milliseconds (extension of RunOperation)
    durationMs?: number;
}

/**
 * Complete state and metadata for a single RLM run.
 */
export interface RLMRun {
    // Unique run identifier
    runId: string;
    // Session this run belongs to
    sessionId: string;
    // Project this run belongs to
    projectId: string;
    // Original user query
    query: string;
    // Execution mode (chat vs engineer)
    mode: ExecutionMode;
    // All operations executed during this run
    operations: RLMOperation[];
    // Current budget configuration and usage state
    budget: RunBudget;
    // Model configuration used for this run
    modelConfig: ModelConfig;
    // Current run status
    status: RLMRunStatus;
    // Final answer extracted from the agent's output
    finalAnswer?: string;
    // Start time (Unix timestamp ms)
    startTime: number;
    // Optional error message if status is 'error'
    error?: string;
}

/**
 * Callback function for real-time progress updates.
 */
export type RunProgressCallback = (event: RunProgressEvent) => void;

/**
 * Event emitted during run execution for streaming or UI updates.
 */
export interface RunProgressEvent {
    type: 'run_started' | 'operation_started' | 'operation_completed' |
    'subcall_started' | 'subcall_completed' | 'final_answer' |
    'run_finished' | 'error';
    data: Record<string, unknown>;
}

/**
 * Result returned after a complete RLM run execution.
 */
export interface RLMRunResult {
    // The completed run record
    run: RLMRun;
    // Entry IDs of the new turns added to context (user + assistant)
    entriesCreated: string[];
    // Whether compaction was triggered during this commit
    compactionTriggered: boolean;
    // Whether a new index snapshot was created
    indexSnapshotCreated: boolean;
}