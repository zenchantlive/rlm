/**
 * Chat API Route with SSE Streaming
 *
 * POST /api/sessions/[sessionId]/chat - Execute RLM chat with optional streaming
 * GET  /api/sessions/[sessionId]/chat - SSE connection for real-time updates
 */

import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { getRLMEngine, RLMEngine } from "@/lib/engine/rlm-engine";
import { validateUUID, validateString, validateBoolean } from "@/lib/api/validation";
import { createApiError, mapToApiError, sessionNotFound, ErrorCodes } from "@/lib/api/errors";
import { ApiResponse, ChatResponse } from "@/lib/api/types";
import { createSSEResponse } from "@/lib/api/sse";
import { RunProgressEvent } from "@/lib/engine/types";
import { CancellationToken } from "@/lib/engine/cancellation";

// ============================================================================
// In-Memory Pub/Sub for SSE Coordination
// ============================================================================

interface StreamSubscriber {
    controller: ReadableStreamDefaultController;
    encoder: TextEncoder;
    sessionId: string;
    connectedAt: Date;
}

interface PendingRun {
    runId: string;
    query: string;
    isComplete: boolean;
    createdAt: Date;
}

// Global maps for pub/sub coordination (module-level for single-instance)
// Key: sessionId, Value: PendingRun (metadata about the current run)
const _sessionRuns = new Map<string, PendingRun>();
// Key: subscriber, Value: sessionId (ALL active subscribers)
const _allSubscribers = new Map<StreamSubscriber, string>();

// Event buffer to catch late subscribers
// Key: sessionId, Value: Array of recent events
const _eventBuffers = new Map<string, Array<{ event: string, data: unknown }>>();
const EVENT_BUFFER_SIZE = 20;

/**
 * Get or create a pending run for a session
 */
function getOrCreatePendingRun(sessionId: string, query: string): PendingRun {
    let pendingRun = _sessionRuns.get(sessionId);
    if (!pendingRun || pendingRun.isComplete) {
        pendingRun = {
            runId: crypto.randomUUID(),
            query,
            isComplete: false,
            createdAt: new Date(),
        };
        _sessionRuns.set(sessionId, pendingRun);
    }
    return pendingRun;
}

/**
 * Get pending run for session if exists
 */
function getPendingRun(sessionId: string): PendingRun | undefined {
    return _sessionRuns.get(sessionId);
}

/**
 * Broadcast event to ALL subscribers for a session (not just pendingRun subscribers)
 * This ensures early GET subscribers receive events even if they connected before POST
 */
function broadcastToSubscribers(sessionId: string, event: string, data: Record<string, unknown>): void {
    // 1. Buffer the event for late arrivals
    if (!_eventBuffers.has(sessionId)) {
        _eventBuffers.set(sessionId, []);
    }
    const buffer = _eventBuffers.get(sessionId)!;
    buffer.push({ event, data });

    // Maintain buffer size
    if (buffer.length > EVENT_BUFFER_SIZE) {
        buffer.shift();
    }

    // 2. Broadcast to currently connected subscribers
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    const encoded = new TextEncoder().encode(message);

    for (const [subscriber, subSessionId] of _allSubscribers.entries()) {
        if (subSessionId === sessionId) {
            try {
                subscriber.controller.enqueue(encoded);
            } catch {
                // Subscriber disconnected, will be cleaned up on next iteration
                _allSubscribers.delete(subscriber);
            }
        }
    }
}

/**
 * Clean up old pending runs (older than 5 minutes)
 */
function cleanupStaleRuns(): void {
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    for (const [sessionId, pendingRun] of _sessionRuns.entries()) {
        if (pendingRun.createdAt.getTime() < fiveMinutesAgo) {
            // Close all subscribers for this session
            for (const [subscriber, subSessionId] of _allSubscribers.entries()) {
                if (subSessionId === sessionId) {
                    try {
                        subscriber.controller.close();
                    } catch {
                        // Already closed
                    }
                    _allSubscribers.delete(subscriber);
                }
            }
            _sessionRuns.delete(sessionId);
        }
    }

    // Cleanup stale event buffers (older than 10 mins empty or just strictly time based cleanup could be better, 
    // but here we clean up if no pending run exists or session inactive)
    for (const sessionId of _eventBuffers.keys()) {
        if (!_sessionRuns.has(sessionId) && ![..._allSubscribers.values()].includes(sessionId)) {
            _eventBuffers.delete(sessionId);
        }
    }
}

// Run cleanup every 5 minutes
setInterval(cleanupStaleRuns, 5 * 60 * 1000);

// ============================================================================
// GET /api/sessions/[sessionId]/chat - SSE Connection
// ============================================================================

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<Response> {
    try {
        const { sessionId } = await params;

        // Validate sessionId
        validateUUID(sessionId, "sessionId");

        const sessionManager = getSessionManager();

        // Verify session exists
        const session = sessionManager.getSession(sessionId);
        if (!session) {
            return NextResponse.json(
                { success: false, error: sessionNotFound(sessionId) },
                { status: 404 }
            );
        }

        // Check for any pending run that might have started before this connection
        const pendingRun = getPendingRun(sessionId);

        // Create the SSE stream
        const stream = new ReadableStream({
            start(controller) {
                const encoder = new TextEncoder();
                const subscriber: StreamSubscriber = {
                    controller,
                    encoder,
                    sessionId,
                    connectedAt: new Date(),
                };

                // Register ALL subscribers in the global map (regardless of pending run status)
                _allSubscribers.set(subscriber, sessionId);

                // Send initial connection event
                controller.enqueue(
                    encoder.encode(`event: connected\ndata: ${JSON.stringify({ sessionId, pendingRun: !!pendingRun })}\n\n`)
                );

                // Replay recent buffered events to catch up
                const buffer = _eventBuffers.get(sessionId);
                if (buffer && buffer.length > 0) {
                    for (const { event, data } of buffer) {
                        try {
                            const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
                            controller.enqueue(encoder.encode(msg));
                        } catch (e) {
                            console.error("Failed to replay buffered event:", e);
                        }
                    }
                }

                // If there's a pending run but no events in buffer (rare race), send run_started
                // This is a fallback if buffer was cleared or empty
                if (pendingRun && (!buffer || !buffer.some(e => e.event === 'run_started'))) {
                    controller.enqueue(
                        encoder.encode(`event: run_started\ndata: ${JSON.stringify({ runId: pendingRun.runId, query: pendingRun.query.slice(0, 50) })}\n\n`)
                    );
                }
            },
            cancel() {
                // Client disconnected - remove from subscriptions
                // This will be cleaned up in the next broadcast iteration
            },
        });

        return createSSEResponse(stream, {
            headers: {
                "X-Accel-Buffering": "no", // Disable nginx buffering
            },
        });
    } catch (error) {
        if (error instanceof Error && error.name === "ValidationError") {
            const apiError = mapToApiError(error);
            return NextResponse.json(
                { success: false, error: apiError },
                { status: 400 }
            );
        }

        const apiError = mapToApiError(error, "Failed to establish SSE connection");
        console.error("[GET /api/sessions/[sessionId]/chat]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}

// ============================================================================
// POST /api/sessions/[sessionId]/chat
// ============================================================================

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<Response> {
    try {
        const { sessionId } = await params;

        // Validate sessionId
        validateUUID(sessionId, "sessionId");

        const sessionManager = getSessionManager();

        // Verify session exists
        const session = sessionManager.getSession(sessionId);
        if (!session) {
            return NextResponse.json(
                { success: false, error: sessionNotFound(sessionId) },
                { status: 404 }
            );
        }

        // Parse body
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
            return NextResponse.json(
                {
                    success: false, error: createApiError(ErrorCodes.INVALID_REQUEST, "Request body must be JSON"),
                },
                { status: 400 }
            );
        }

        // Validate query
        const query = validateString(body.query, 1, 10000, "query");

        // Parse options
        const enableStreaming = validateBoolean(body.enableStreaming ?? true, "enableStreaming");
        const skipGating = validateBoolean(body.skipGating ?? false, "skipGating");

        // Generate or use provided cancellationId
        const cancellationId = body.cancellationId
            ? validateUUID(body.cancellationId, "cancellationId")
            : crypto.randomUUID();

        // Create cancellation token and register it
        const cancellationToken = new CancellationToken();
        sessionManager.registerCancellationToken(cancellationId, cancellationToken);

        // Get engine
        const engine = getRLMEngine();

        if (enableStreaming) {
            return handleStreamingChat(sessionId, session.projectId, query, engine, cancellationId, cancellationToken, skipGating);
        } else {
            return handleNonStreamingChat(sessionId, session.projectId, query, engine, cancellationId, cancellationToken, skipGating);
        }
    } catch (error) {
        if (error instanceof Error && error.name === "ValidationError") {
            const apiError = mapToApiError(error);
            return NextResponse.json(
                { success: false, error: apiError },
                { status: 400 }
            );
        }

        const apiError = mapToApiError(error, "Failed to process chat");
        console.error("[POST /api/sessions/[sessionId]/chat]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}

// ============================================================================
// Streaming Handler (with Pub/Sub)
// ============================================================================

async function handleStreamingChat(
    sessionId: string,
    projectId: string,
    query: string,
    engine: RLMEngine,
    cancellationId: string,
    cancellationToken: CancellationToken,
    skipGating: boolean
): Promise<Response> {
    const sessionManager = getSessionManager();

    // Create new pending run for tracking
    const pendingRun = getOrCreatePendingRun(sessionId, query);
    const runId = pendingRun.runId;

    // Broadcast run_started to all GET subscribers immediately
    broadcastToSubscribers(sessionId, "run_started", {
        runId,
        query: query.slice(0, 50),
        enableStreaming: true,
        cancellationId,
    });

    // Execute the run in the background (don't await - return immediately)

    // Start async execution (this runs while the response is returned)
    executeRunInBackground(
        sessionId,
        projectId,
        query,
        engine,
        cancellationId,
        cancellationToken,
        pendingRun,
        sessionManager,
        skipGating
    );

    // Return JSON response immediately so the client knows the run started
    return NextResponse.json({
        success: true,
        data: {
            runId,
            status: "running",
            message: "Run started, events will be sent via SSE connection",
        },
    });
}

/**
 * Execute the RLM run in the background and broadcast events to SSE subscribers
 */
async function executeRunInBackground(
    sessionId: string,
    projectId: string,
    query: string,
    engine: RLMEngine,
    cancellationId: string,
    cancellationToken: CancellationToken,
    pendingRun: PendingRun,
    sessionManager: ReturnType<typeof getSessionManager>,
    skipGating: boolean
): Promise<void> {
    // Track stats
    const stats = {
        totalOps: 0,
        totalSubcalls: 0,
        entriesCreated: [] as string[]
    };

    try {
        // Execute the run with progress callback
        const result = await engine.executeRun(sessionId, projectId, query, {
            cancellationToken,
            skipGating,
            onProgress: (event: RunProgressEvent) => {
                // Convert engine events to SSE and broadcast to all subscribers
                switch (event.type) {
                    case "run_started":
                        console.log(`[SSE] Run started: ${event.data.runId}`);
                        // Already broadcast when POST was received, skip duplicate
                        break;
                    case "operation_started":
                        const opData = event.data as { operation: string; params: Record<string, unknown> };
                        console.log(`[SSE] Operation started: ${opData.operation}`);
                        broadcastToSubscribers(sessionId, "operation_started", {
                            operation: opData.operation,
                            paramCount: Object.keys(opData.params).length,
                        });
                        break;
                    case "operation_completed":
                        const completedData = event.data as { operation: string; result: unknown; duration: number };
                        stats.totalOps++;
                        console.log(`[SSE] Operation completed: ${completedData.operation} (${completedData.duration}ms)`);
                        // Privacy-safe: extract metadata only
                        const resultMeta: Record<string, unknown> = {};
                        if (typeof completedData.result === "object" && completedData.result !== null) {
                            const r = completedData.result as Record<string, unknown>;
                            if ("count" in r) resultMeta.count = r.count;
                            if ("cached" in r) resultMeta.cached = r.cached;
                            if ("additions" in r) resultMeta.additions = r.additions;
                            if ("deletions" in r) resultMeta.deletions = r.deletions;
                            if ("charLen" in r || "chars" in r) {
                                resultMeta.chars = r.charLen ?? r.chars;
                            }
                        }
                        broadcastToSubscribers(sessionId, "operation_completed", {
                            operation: completedData.operation,
                            resultMeta,
                            result: completedData.result, // Include raw result for MessageBubble
                            duration: completedData.duration,
                        });
                        break;
                    case "final_answer":
                        const finalData = event.data as { answer: string };
                        console.log(`[SSE] Final answer received: ${finalData.answer.substring(0, 50)}...`);
                        broadcastToSubscribers(sessionId, "final_answer", {
                            answer: finalData.answer,  // Send the actual answer!
                            answerLength: finalData.answer.length,
                        });
                        break;
                    case "run_finished":
                        const finishedData = event.data as { runId: string; status: string; totalTime: number };
                        broadcastToSubscribers(sessionId, "run_finished", {
                            status: finishedData.status,
                            totalTime: finishedData.totalTime,
                            totalOps: stats.totalOps,
                        });
                        break;
                }
            },
        });

        // Store result data
        stats.entriesCreated = result.entriesCreated;

        // Mark run as complete
        pendingRun.isComplete = true;

        // Send complete event with full result
        broadcastToSubscribers(sessionId, "complete", {
            runId: result.run.runId,
            status: result.run.status,
            runStatus: result.run.status, // Explicitly provide for frontend mapping
            finalAnswer: result.run.finalAnswer || null,
            entriesCreated: result.entriesCreated,
            indexSnapshotCreated: result.indexSnapshotCreated,
            compactionTriggered: result.compactionTriggered,
        });

        // Invalidate stats cache
        sessionManager.invalidateStatsCache(sessionId);

    } catch (error) {
        // Send error event to all subscribers
        broadcastToSubscribers(sessionId, "error", {
            code: "RUN_ERROR",
            message: error instanceof Error ? error.message : "Chat processing failed",
        });

        pendingRun.isComplete = true;
    } finally {
        // Cleanup cancellation token to prevent resource leak
        sessionManager.removeCancellationToken(cancellationId);
    }
}

// ============================================================================
// Non-Streaming Handler
// ============================================================================

async function handleNonStreamingChat(
    sessionId: string,
    projectId: string,
    query: string,
    engine: RLMEngine,
    cancellationId: string,
    cancellationToken: CancellationToken,
    skipGating: boolean
): Promise<NextResponse<ApiResponse<ChatResponse>>> {
    const sessionManager = getSessionManager();

    const result = await engine.executeRun(sessionId, projectId, query, { cancellationToken, skipGating });

    // Cleanup cancellation token
    sessionManager.removeCancellationToken(cancellationId);

    // Invalidate stats cache
    sessionManager.invalidateStatsCache(sessionId);

    return NextResponse.json({
        success: true,
        data: {
            runId: result.run.runId,
            status: result.run.status,
            finalAnswer: result.run.finalAnswer,
            entriesCreated: result.entriesCreated,
            indexSnapshotCreated: result.indexSnapshotCreated,
            compactionTriggered: result.compactionTriggered,
        },
    });
}
