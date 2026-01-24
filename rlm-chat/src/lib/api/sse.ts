/**
 * SSE (Server-Sent Events) Infrastructure
 *
 * Provides utilities for creating SSE streams in Next.js App Router.
 * Handles encoding, heartbeats, and client disconnect detection.
 */

import { SSEEvent, SSEEventType } from "./types";

// ============================================================================
// SSE Stream Builder
// ============================================================================

/**
 * Create an SSE-compatible ReadableStream
 * @param eventEmitter - Function that emits events and handles cleanup
 * @param options - Configuration options
 */
export function createSSEStream(
    eventEmitter: (send: (event: SSEEvent) => void) => { cleanup: () => void },
    options?: {
        heartbeatInterval?: number;  // ms between heartbeats (default: 15000)
        retryInterval?: number;      // ms for client retry (default: 3000)
    }
): ReadableStream<Uint8Array> {
    const heartbeatInterval = options?.heartbeatInterval ?? 15000;
    const retryInterval = options?.retryInterval ?? 3000;

    const encoder = new TextEncoder();

    // Track state outside the ReadableStream constructor so cancel() can access it
    const state = {
        isCancelled: false,
        heartbeatTimer: null as ReturnType<typeof setInterval> | null,
        cleanupFn: null as (() => void) | null,
    };

    return new ReadableStream({
        start(controller) {
            // Send retry interval to client
            controller.enqueue(
                encoder.encode(`: retry ${retryInterval}\n\n`)
            );

            // Send a heartbeat to keep connection alive
            const sendHeartbeat = () => {
                if (!state.isCancelled) {
                    try {
                        controller.enqueue(encoder.encode(`: heartbeat\n\n`));
                    } catch {
                        // Controller may be closed
                    }
                }
            };

            // Send an SSE event
            const send = (event: SSEEvent) => {
                if (state.isCancelled) return;

                try {
                    const data = JSON.stringify(event.data);
                    controller.enqueue(
                        encoder.encode(`event: ${event.type}\ndata: ${data}\n\n`)
                    );
                } catch {
                    // Controller may be closed
                }
            };

            // Start event emitter
            const emitter = eventEmitter(send);
            state.cleanupFn = emitter.cleanup;

            // Start heartbeat
            state.heartbeatTimer = setInterval(sendHeartbeat, heartbeatInterval);
        },
        cancel() {
            state.isCancelled = true;
            // Clean up heartbeat timer to prevent memory leak
            if (state.heartbeatTimer) {
                clearInterval(state.heartbeatTimer);
                state.heartbeatTimer = null;
            }
            // Clean up event emitter resources
            if (state.cleanupFn) {
                state.cleanupFn();
                state.cleanupFn = null;
            }
        },
    });
}

// ============================================================================
// SSE Event Helpers
// ============================================================================

/**
 * Create an SSE event object
 */
export function createSSEEvent(type: SSEEventType, data: Record<string, unknown>): SSEEvent {
    return { type, data };
}

/**
 * Run started event
 */
export function runStartedEvent(runId: string, query: string, enableStreaming: boolean): SSEEvent {
    return {
        type: "run_started",
        data: {
            runId,
            queryPreview: query.slice(0, 50),
            enableStreaming,
        },
    };
}

/**
 * Operation started event - privacy-safe (no raw text)
 */
export function operationStartedEvent(
    operation: string,
    paramCount: number
): SSEEvent {
    return {
        type: "operation_started",
        data: { operation, paramCount },
    };
}

/**
 * Operation completed event - privacy-safe (metadata only)
 */
export function operationCompletedEvent(
    operation: string,
    resultMeta: {
        count?: number;
        chars?: number;
        cached?: boolean;
    },
    duration: number
): SSEEvent {
    return {
        type: "operation_completed",
        data: { operation, resultMeta, duration },
    };
}

/**
 * Subcall started event
 */
export function subcallStartedEvent(model: string): SSEEvent {
    return {
        type: "subcall_started",
        data: { model },
    };
}

/**
 * Subcall completed event
 */
export function subcallCompletedEvent(
    inputChars: number,
    outputChars: number,
    cached: boolean
): SSEEvent {
    return {
        type: "subcall_completed",
        data: { inputChars, outputChars, cached },
    };
}

/**
 * Final answer event
 */
export function finalAnswerEvent(answerLength: number): SSEEvent {
    return {
        type: "final_answer",
        data: { answerLength },
    };
}

/**
 * Run finished event
 */
export function runFinishedEvent(
    status: string,
    totalTime: number,
    totalOps: number,
    totalSubcalls: number,
    entriesCreated: number
): SSEEvent {
    return {
        type: "run_finished",
        data: { status, totalTime, totalOps, totalSubcalls, entriesCreated },
    };
}

/**
 * Budget warning event
 */
export function budgetWarningEvent(
    percentUsed: number,
    limitType: "iterations" | "subcalls" | "runtime",
    remaining: number
): SSEEvent {
    return {
        type: "budget_warning",
        data: { percentUsed, limitType, remaining },
    };
}

/**
 * Error event
 */
export function errorEvent(code: string, message: string): SSEEvent {
    return {
        type: "error",
        data: { code, message },
    };
}

// ============================================================================
// SSE Response Helper
// ============================================================================

/**
 * Create a Next.js Response with SSE stream
 */
export function createSSEResponse(
    stream: ReadableStream<Uint8Array>,
    init?: ResponseInit
): Response {
    return new Response(stream, {
        ...init,
        headers: {
            ...init?.headers,
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
        },
    });
}

// ============================================================================
// Progress Callback Adapter
// ============================================================================

/**
 * Convert RLMEngine progress callback to SSE event emitter
 * This bridges the engine's internal progress system to SSE events
 */
export function createProgressEmitter(
    onProgress?: (event: SSEEvent) => void
): {
    onRunStarted: (runId: string, query: string, enableStreaming: boolean) => void;
    onOperationStarted: (operation: string, params: Record<string, unknown>) => void;
    onOperationCompleted: (
        operation: string,
        result: Record<string, unknown>,
        duration: number
    ) => void;
    onFinalAnswer: (answerLength: number) => void;
    onRunFinished: (
        status: string,
        totalTime: number,
        totalOps: number,
        totalSubcalls: number,
        entriesCreated: number
    ) => void;
    cleanup: () => void;
} {
    return {
        onRunStarted: (runId, query, enableStreaming) => {
            onProgress?.(runStartedEvent(runId, query, enableStreaming));
        },
        onOperationStarted: (operation, params) => {
            onProgress?.(operationStartedEvent(operation, Object.keys(params).length));
        },
        onOperationCompleted: (operation, result, duration) => {
            // Extract metadata, never send raw text
            const resultMeta: Record<string, unknown> = {};
            if (typeof result === "object" && result !== null) {
                const r = result as Record<string, unknown>;
                if ("count" in r) resultMeta.count = r.count;
                if ("cached" in r) resultMeta.cached = r.cached;
                if ("charLen" in r || "chars" in r) {
                    resultMeta.chars = r.charLen ?? r.chars;
                }
            }
            onProgress?.(operationCompletedEvent(operation, resultMeta, duration));
        },
        onFinalAnswer: (answerLength) => {
            onProgress?.(finalAnswerEvent(answerLength));
        },
        onRunFinished: (status, totalTime, totalOps, totalSubcalls, entriesCreated) => {
            onProgress?.(runFinishedEvent(status, totalTime, totalOps, totalSubcalls, entriesCreated));
        },
        cleanup: () => {
            // No cleanup needed for simple callback
        },
    };
}
