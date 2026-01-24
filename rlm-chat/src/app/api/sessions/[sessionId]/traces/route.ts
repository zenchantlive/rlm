/**
 * Traces API Route
 *
 * GET /api/sessions/[sessionId]/traces - List traces for a session
 */

import { NextRequest, NextResponse } from "next/server";
import { getContextStore } from "@/lib/db/context-store";
import { getSessionManager } from "@/lib/engine/session-manager";
import { validateUUID, parseLimitQueryParam } from "@/lib/api/validation";
import { mapToApiError, sessionNotFound } from "@/lib/api/errors";
import { ApiResponse, TraceSummary } from "@/lib/api/types";

// ============================================================================
// GET /api/sessions/[sessionId]/traces
// ============================================================================

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<{
    traces: TraceSummary[];
    total: number;
}>>> {
    try {
        const { sessionId } = await params;
        const searchParams = request.nextUrl.searchParams;

        // Validate sessionId
        validateUUID(sessionId, "sessionId");

        // Parse query params
        const limit = parseLimitQueryParam(searchParams.get("limit"), 20);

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
        const traces = contextStore.getRunTraces(sessionId, limit);

        return NextResponse.json({
            success: true,
            data: {
                traces: traces.map((t) => ({
                    runId: t.runId,
                    startedAt: t.startedAt,
                    status: t.status,
                    duration: t.endedAt
                        ? new Date(t.endedAt).getTime() - new Date(t.startedAt).getTime()
                        : 0,
                    totalOps: t.operations.length,
                })),
                total: traces.length,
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

        const apiError = mapToApiError(error, "Failed to list traces");
        console.error("[GET /api/sessions/[sessionId]/traces]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
