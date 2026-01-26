/**
 * Context List API Route
 *
 * GET /api/sessions/[sessionId]/context - List context entries with pagination
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { getContextStore } from "@/lib/db/context-store";
import { validateUUID, parseLimitQueryParam, parseOffsetQueryParam } from "@/lib/api/validation";
import { mapToApiError, sessionNotFound } from "@/lib/api/errors";
import { ApiResponse } from "@/lib/api/types";
import { ContextEntry } from "@/lib/db/context-store";

// ============================================================================
// GET /api/sessions/[sessionId]/context - List entries
// ============================================================================

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<{
    entries: Array<{
        entryId: string;
        createdAt: string;
        type: ContextEntry["type"];
        turnId?: number;
        source: string;
        charLen: number;
    }>;
    total: number;
    hasMore: boolean;
}>>> {
    try {
        const { sessionId } = await params;
        const searchParams = request.nextUrl.searchParams;

        // Validate sessionId
        validateUUID(sessionId, "sessionId");

        // Parse query params
        const type = searchParams.get("type") as ContextEntry["type"] | null;
        const limit = parseLimitQueryParam(searchParams.get("limit"), 50);
        const offset = parseOffsetQueryParam(searchParams.get("offset"), 0);
        const newestFirst = searchParams.get("newest_first") !== "false";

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
        const entries = contextStore.listEntries(sessionId, {
            projectId: session.projectId,
            type: type ?? undefined, // Strings with commas are now handled by the store
            limit: limit + 1, // Fetch one extra to check hasMore
            offset,
            newest_first: newestFirst,
        });

        const hasMore = entries.length > limit;
        const resultEntries = hasMore ? entries.slice(0, limit) : entries;

        return NextResponse.json({
            success: true,
            data: {
                entries: resultEntries.map((e) => ({
                    entryId: e.entryId,
                    createdAt: e.createdAt,
                    type: e.type,
                    turnId: e.turnId,
                    source: e.source,
                    text: e.text, // Required for chat history
                    charLen: e.meta.charLen,
                })),
                total: contextStore.getStats(sessionId, session.projectId).entryCount,
                hasMore,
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

        const apiError = mapToApiError(error, "Failed to list context");
        console.error("[GET /api/sessions/[sessionId]/context]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
