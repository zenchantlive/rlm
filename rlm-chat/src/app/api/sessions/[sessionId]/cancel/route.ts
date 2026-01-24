/**
 * Cancel Run API Route
 *
 * POST /api/sessions/[sessionId]/cancel - Cancel an active run
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { validateUUID } from "@/lib/api/validation";
import { createApiError, mapToApiError, sessionNotFound, ErrorCodes } from "@/lib/api/errors";
import { ApiResponse, CancelRunResponse } from "@/lib/api/types";

// ============================================================================
// POST /api/sessions/[sessionId]/cancel
// ============================================================================

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<CancelRunResponse>>> {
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

        // Validate cancellationId
        const cancellationId = validateUUID(body.cancellationId, "cancellationId");

        // Attempt to cancel the run
        const canceled = sessionManager.cancelById(cancellationId);

        // Remove the token after use (cleanup)
        if (canceled) {
            sessionManager.removeCancellationToken(cancellationId);
        }

        // Determine the current status of the cancellation token
        let status: "canceled" | "running" | "complete" | "error" = "running";
        if (!canceled) {
            const token = sessionManager.getCancellationToken(cancellationId);
            if (token) {
                // Token exists but already cancelled
                status = "canceled";
            }
            // If no token exists, it may have already completed - we don't track this state
            // so we return "complete" as a safe default for unknown tokens
            else {
                status = "complete";
            }
        } else {
            status = "canceled";
        }

        return NextResponse.json({
            success: true,
            data: {
                canceled,
                status,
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

        const apiError = mapToApiError(error, "Failed to cancel run");
        console.error("[POST /api/sessions/[sessionId]/cancel]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
