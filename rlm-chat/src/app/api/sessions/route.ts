/**
 * Sessions API Route
 *
 * POST /api/sessions - Create a new session
 * GET /api/sessions - List all sessions
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { validateUUID } from "@/lib/api/validation";
import { mapToApiError } from "@/lib/api/errors";
import { ApiResponse, SessionResponse, SessionListResponse } from "@/lib/api/types";

// ============================================================================
// POST /api/sessions - Create new session
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<SessionResponse>>> {
    try {
        const body = await request.json().catch(() => ({}));

        // Validate optional sessionId if provided
        let sessionId: string | undefined;
        if (body.sessionId) {
            sessionId = validateUUID(body.sessionId, "sessionId");
        }

        // Validate projectId
        const projectId = validateUUID(body.projectId, "projectId");

        // Create session
        const sessionManager = getSessionManager();
        const session = sessionManager.createSession(projectId, sessionId);

        return NextResponse.json(
            {
                success: true,
                data: {
                    sessionId: session.sessionId,
                    projectId: session.projectId,
                    createdAt: new Date(session.createdAt).toISOString(),
                    lastActive: new Date(session.createdAt).toISOString(),
                    activeContextVersion: session.activeContextVersion,
                },
            },
            { status: 201 }
        );
    } catch (error) {
        if (error instanceof Error && error.name === "ValidationError") {
            const apiError = mapToApiError(error);
            return NextResponse.json(
                { success: false, error: apiError },
                { status: 400 }
            );
        }

        const apiError = mapToApiError(error, "Failed to create session");
        console.error("[POST /api/sessions]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}

// ============================================================================
// GET /api/sessions - List all sessions
// ============================================================================

export async function GET(): Promise<NextResponse<ApiResponse<SessionListResponse>>> {
    try {
        const sessionManager = getSessionManager();
        const sessions = sessionManager.listSessions();

        return NextResponse.json({
            success: true,
            data: {
                sessions: sessions.map((s) => ({
                    sessionId: s.sessionId,
                    projectId: s.projectId,
                    createdAt: new Date(s.createdAt).toISOString(),
                    lastActive: new Date(s.createdAt).toISOString(),
                    activeContextVersion: s.activeContextVersion,
                })),
                total: sessions.length,
            },
        });
    } catch (error) {
        const apiError = mapToApiError(error, "Failed to list sessions");
        console.error("[GET /api/sessions]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
