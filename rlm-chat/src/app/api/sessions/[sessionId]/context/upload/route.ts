/**
 * Context Upload API Route
 *
 * POST /api/sessions/[sessionId]/context/upload - Upload text to context
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { getContextStore } from "@/lib/db/context-store";
import { validateUUID, validateString } from "@/lib/api/validation";
import { createApiError, mapToApiError, sessionNotFound, ErrorCodes } from "@/lib/api/errors";
import { ApiResponse, ContextUploadResponse } from "@/lib/api/types";

// ============================================================================
// Constants
// ============================================================================

const MAX_TOTAL_SIZE = 5 * 1024 * 1024;  // 5MB total per request
const MAX_CHUNK_SIZE = 500 * 1024;       // 500KB per chunk
const MAX_SOURCE_LENGTH = 255;
// Allow common filename characters: alphanumeric, dots, spaces, underscores, hyphens, parentheses, and slashes for paths
// Reject other dangerous characters
const SOURCE_REGEX = /^[a-zA-Z0-9_\-./ ()[\]]+$/;

// ============================================================================
// POST /api/sessions/[sessionId]/context/upload
// ============================================================================

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<ContextUploadResponse>>> {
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
                    success: false,
                    error: createApiError(ErrorCodes.INVALID_REQUEST, "Request body must be JSON"),
                },
                { status: 400 }
            );
        }

        // Validate source
        const source = validateString(body.source, 1, MAX_SOURCE_LENGTH, "source");
        if (!SOURCE_REGEX.test(source)) {
            return NextResponse.json(
                {
                    success: false,
                    error: createApiError(ErrorCodes.VALIDATION_ERROR, "source/filename contains invalid characters (no path separators allowed)"),
                },
                { status: 400 }
            );
        }

        // Get text - either as string or base64
        let text: string;
        if (typeof body.text === "string") {
            text = body.text;
        } else if (body.base64 && typeof body.base64 === "string") {
            try {
                text = Buffer.from(body.base64, "base64").toString("utf-8");
            } catch {
                return NextResponse.json(
                    {
                        success: false,
                        error: createApiError(ErrorCodes.INVALID_REQUEST, "Invalid base64 encoding"),
                    },
                    { status: 400 }
                );
            }
        } else {
            return NextResponse.json(
                {
                    success: false,
                    error: createApiError(ErrorCodes.MISSING_FIELD, "Either 'text' or 'base64' field is required"),
                },
                { status: 400 }
            );
        }

        // Validate text size
        if (text.length > MAX_TOTAL_SIZE) {
            return NextResponse.json(
                {
                    success: false,
                    error: createApiError(ErrorCodes.INVALID_REQUEST, `Text must be at most ${MAX_TOTAL_SIZE} bytes`),
                },
                { status: 400 }
            );
        }

        // 3. Store in External Context Store (RLM Persistent SQLite)
        const contextStore = getContextStore();
        const entryIds = await contextStore.chunkDocument(
            sessionId,
            session.projectId,
            text,
            source,
            MAX_CHUNK_SIZE
        );

        console.log(`[CONTEXT UPLOAD] Stored "${source}" as ${entryIds.length} chunks (${text.length} chars) in EXTERNAL CONTEXT STORE`);

        // Invalidate stats cache
        sessionManager.invalidateStatsCache(sessionId);

        return NextResponse.json({
            success: true,
            data: {
                entryIds,
                chunks: entryIds.length,
                totalChars: text.length,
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

        const apiError = mapToApiError(error, "Failed to upload context");
        console.error("[POST /api/sessions/[sessionId]/context/upload]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
