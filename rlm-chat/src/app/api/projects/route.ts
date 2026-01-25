import { NextRequest, NextResponse } from "next/server";
import { getContextStore, Project } from "@/lib/db/context-store";
import { ApiResponse } from "@/lib/api/types";
import { createApiError, ErrorCodes } from "@/lib/api/errors";

// ============================================================================
// GET /api/projects - List all projects
// ============================================================================

export async function GET(): Promise<NextResponse<ApiResponse<Project[]>>> {
    try {
        const store = getContextStore();
        const projects = store.listProjects();

        return NextResponse.json({
            success: true,
            data: projects,
        });
    } catch (error) {
        console.error("[GET /api/projects]", error);
        return NextResponse.json(
            { success: false, error: createApiError(ErrorCodes.INTERNAL_ERROR, 'Failed to list projects') },
            { status: 500 }
        );
    }
}

// ============================================================================
// POST /api/projects - Create a new project
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<Project>>> {
    try {
        const body = await request.json();
        const { name, rootPath } = body;

        if (!name || !rootPath) {
            return NextResponse.json(
                { success: false, error: createApiError(ErrorCodes.VALIDATION_ERROR, 'Name and rootPath are required') },
                { status: 400 }
            );
        }

        const store = getContextStore();
        const project = store.createProject(name, rootPath);

        return NextResponse.json({
            success: true,
            data: project,
        });
    } catch (error) {
        console.error("[POST /api/projects]", error);
        return NextResponse.json(
            { success: false, error: createApiError(ErrorCodes.INTERNAL_ERROR, 'Failed to create project') },
            { status: 500 }
        );
    }
}
