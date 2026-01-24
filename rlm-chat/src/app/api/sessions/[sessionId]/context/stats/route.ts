/**
 * Context Stats API Route
 *
 * GET /api/sessions/[sessionId]/context/stats - Get context statistics
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { validateUUID } from "@/lib/api/validation";
import { mapToApiError, sessionNotFound } from "@/lib/api/errors";
import { ApiResponse, ContextStatsResponse } from "@/lib/api/types";

// ============================================================================
// GET /api/sessions/[sessionId]/context/stats
// ============================================================================

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<ContextStatsResponse>>> {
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

        // Get cached stats
        const stats = sessionManager.getSessionStats(sessionId);
        if (!stats) {
            return NextResponse.json(
                { success: false, error: sessionNotFound(sessionId) },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: {
                totalChars: stats.totalChars,
                entryCount: stats.entryCount,
                countsByType: stats.countsByType,
                newestTurnId: stats.newestTurnId,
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

        const apiError = mapToApiError(error, "Failed to get stats");
        console.error("[GET /api/sessions/[sessionId]/context/stats]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
