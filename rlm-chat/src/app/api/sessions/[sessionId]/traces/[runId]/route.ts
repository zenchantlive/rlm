/**
 * Single Trace API Route
 *
 * GET /api/sessions/[sessionId]/traces/[runId] - Get a specific trace
 */

import { NextRequest, NextResponse } from "next/server";
import { getContextStore } from "@/lib/db/context-store";
import { getSessionManager } from "@/lib/engine/session-manager";
import { validateUUID } from "@/lib/api/validation";
import { mapToApiError, sessionNotFound, traceNotFound } from "@/lib/api/errors";
import { ApiResponse, TraceResponse } from "@/lib/api/types";

// ============================================================================
// GET /api/sessions/[sessionId]/traces/[runId]
// ============================================================================

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string; runId: string }> }
): Promise<NextResponse<ApiResponse<TraceResponse>>> {
    try {
        const { sessionId, runId } = await params;

        // Validate IDs
        validateUUID(sessionId, "sessionId");
        validateUUID(runId, "runId");

        const sessionManager = getSessionManager();

        // Verify session exists
        const session = sessionManager.getSession(sessionId);
        if (!session) {
            return NextResponse.json(
                { success: false, error: sessionNotFound(sessionId) },
                { status: 404 }
            );
        }

        const contextStore = getContextStore();
        const trace = contextStore.getRunTrace(runId);

        if (!trace || trace.sessionId !== sessionId) {
            return NextResponse.json(
                { success: false, error: traceNotFound(runId) },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: {
                runId: trace.runId,
                sessionId: trace.sessionId,
                startedAt: trace.startedAt,
                endedAt: trace.endedAt,
                query: trace.query,
                status: trace.status,
                modelConfig: trace.modelConfig,
                budget: {
                    maxIterations: trace.budget.maxIterations,
                    maxSubcalls: trace.budget.maxSubcalls,
                    usedIterations: trace.budget.usedIterations,
                    usedSubcalls: trace.budget.usedSubcalls,
                    maxRuntimeMs: trace.budget.maxRuntimeMs,
                    usedRuntimeMs: trace.endedAt
                        ? new Date(trace.endedAt).getTime() - new Date(trace.startedAt).getTime()
                        : undefined,
                },
                operations: trace.operations.map((op) => ({
                    type: op.type,
                    params: op.params,
                    timestamp: op.timestamp,
                    durationMs: op.durationMs,
                    result: op.result,
                    budgetUsed: op.budgetUsed,
                })),
                finalAnswer: trace.finalAnswer,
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

        const apiError = mapToApiError(error, "Failed to get trace");
        console.error("[GET /api/sessions/[sessionId]/traces/[runId]]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
