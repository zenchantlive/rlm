/**
 * Context Compaction API Route
 *
 * POST /api/sessions/[sessionId]/context/compact - Trigger manual compaction
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { getContextStore } from "@/lib/db/context-store";
import { getRLMEngine } from "@/lib/engine/rlm-engine";
import { validateUUID, validateBoolean } from "@/lib/api/validation";
import { mapToApiError, sessionNotFound } from "@/lib/api/errors";
import { ApiResponse, CompactContextResponse } from "@/lib/api/types";

// ============================================================================
// POST /api/sessions/[sessionId]/context/compact
// ============================================================================

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<CompactContextResponse>>> {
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

        // Parse body for optional force parameter
        const body = await request.json().catch(() => ({}));
        const force = validateBoolean(body.force ?? false, "force");

        const contextStore = getContextStore();

        // Get current stats (Scoped to Project)
        const stats = contextStore.getStats(sessionId, session.projectId);

        // Check if compaction is needed
        const COMPACTION_THRESHOLD = 50000; // 50k chars
        if (!force && stats.totalChars <= COMPACTION_THRESHOLD) {
            return NextResponse.json({
                success: true,
                data: {
                    compacted: false,
                    summaryEntryId: undefined,
                    fromTurnId: undefined,
                    toTurnId: undefined,
                },
            });
        }

        // Trigger compaction via the engine
        const engine = getRLMEngine();
        const compactionResult = await engine.compactContextManual(sessionId, force);

        return NextResponse.json({
            success: true,
            data: {
                compacted: compactionResult.compacted,
                summaryEntryId: compactionResult.summaryEntryId,
                fromTurnId: compactionResult.fromTurnId,
                toTurnId: compactionResult.toTurnId,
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

        const apiError = mapToApiError(error, "Failed to compact context");
        console.error("[POST /api/sessions/[sessionId]/context/compact]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
