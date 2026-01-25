/**
 * Projects API Route
 *
 * POST /api/projects - Create a new project
 * GET /api/projects - List all projects
 */

import { NextRequest, NextResponse } from "next/server";
import { getContextStore } from "@/lib/db/context-store";
import { validateString } from "@/lib/api/validation";
import { mapToApiError } from "@/lib/api/errors";
import { ApiResponse } from "@/lib/api/types";

export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<any>>> {
    try {
        const body = await request.json().catch(() => ({}));

        const name = validateString(body.name, 1, 100, "name");
        const rootPath = validateString(body.rootPath, 1, 255, "rootPath");

        const store = getContextStore();
        const project = store.createProject(name, rootPath);

        return NextResponse.json(
            {
                success: true,
                data: project,
            },
            { status: 201 }
        );
    } catch (error) {
        const apiError = mapToApiError(error, "Failed to create project");
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}

export async function GET(): Promise<NextResponse<ApiResponse<any[]>>> {
    try {
        const store = getContextStore();
        const projects = store.listProjects();

        return NextResponse.json({
            success: true,
            data: projects,
        });
    } catch (error) {
        const apiError = mapToApiError(error, "Failed to list projects");
        return NextResponse.json(
            { success: false, error: apiError },
            { status: 500 }
        );
    }
}
