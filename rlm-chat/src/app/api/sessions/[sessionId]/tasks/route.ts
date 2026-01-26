/**
 * Task Registry API Route
 *
 * GET /api/sessions/[sessionId]/tasks - List all tasks for project
 * PATCH /api/sessions/[sessionId]/tasks - Toggle task completion
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionManager } from "@/lib/engine/session-manager";
import { getContextStore } from "@/lib/db/context-store";
import { validateUUID } from "@/lib/api/validation";
import { mapToApiError, sessionNotFound } from "@/lib/api/errors";
import { ApiResponse, TaskRegistryResponse } from "@/lib/api/types";

// ============================================================================
// GET /api/sessions/[sessionId]/tasks - List tasks
// ============================================================================

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<TaskRegistryResponse>>> {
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

        const store = getContextStore();
        const tasks = store.getAllTasks(session.projectId);

        return NextResponse.json({
            success: true,
            data: {
                tasks: tasks.map(t => ({
                    id: t.taskId,
                    description: t.description,
                    status: t.status,
                    order: t.displayOrder
                })),
            },
        });
    } catch (error) {
        const apiError = mapToApiError(error, "Failed to list tasks");
        console.error("[GET /api/sessions/[sessionId]/tasks]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}

// ============================================================================
// PATCH /api/sessions/[sessionId]/tasks - Toggle completion
// ============================================================================

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse<ApiResponse<{ updated: boolean }>>> {
    try {
        const { sessionId } = await params;
        const body = await request.json();
        const { taskId, completed } = body;

        if (!taskId || typeof completed !== 'boolean') {
            throw new Error("Missing taskId or completed boolean in request body.");
        }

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

        const store = getContextStore();
        store.toggleTask(taskId, completed);

        return NextResponse.json({
            success: true,
            data: { updated: true },
        });
    } catch (error) {
        const apiError = mapToApiError(error, "Failed to update task");
        console.error("[PATCH /api/sessions/[sessionId]/tasks]", apiError);
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
