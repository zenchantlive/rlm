/**
 * Session-specific API Route
 *
 * GET /api/sessions/[sessionId] - Get session with stats
 * DELETE /api/sessions/[sessionId] - Delete session and all data
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { validateUUID } from "@/lib/api/validation";
import { mapToApiError, sessionNotFound } from "@/lib/api/errors";
import { ApiResponse, SessionResponse, ContextStatsResponse } from "@/lib/api/types";

// ============================================================================
// GET /api/sessions/[sessionId] - Get session with stats
// ============================================================================

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<SessionResponse & { stats: ContextStatsResponse }>>> {
    try {
        const { sessionId } = await params;

        // Validate sessionId
        validateUUID(sessionId, "sessionId");

        const sessionManager = getSessionManager();

        // Get session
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
                sessionId: session.sessionId,
                createdAt: session.createdAt,
                activeContextVersion: session.activeContextVersion,
                stats: {
                    totalChars: stats.totalChars,
                    entryCount: stats.entryCount,
                    countsByType: stats.countsByType,
                    newestTurnId: stats.newestTurnId,
                },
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

        const apiError = mapToApiError(error, "Failed to get session");
        console.error("[GET /api/sessions/[sessionId]]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}

// ============================================================================
// DELETE /api/sessions/[sessionId] - Delete session
// ============================================================================

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<{ deleted: boolean }>>> {
    try {
        const { sessionId } = await params;

        // Validate sessionId
        validateUUID(sessionId, "sessionId");

        const sessionManager = getSessionManager();

        // Check session exists
        const session = sessionManager.getSession(sessionId);
        if (!session) {
            return NextResponse.json(
                { success: false, error: sessionNotFound(sessionId) },
                { status: 404 }
            );
        }

        // Delete session (cascades to context_entries and run_traces)
        const deleted = sessionManager.deleteSession(sessionId);

        return NextResponse.json({
            success: true,
            data: { deleted },
        });
    } catch (error) {
        const apiError = mapToApiError(error, "Failed to delete session");
        console.error("[DELETE /api/sessions/[sessionId]]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
