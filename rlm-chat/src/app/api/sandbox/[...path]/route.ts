import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { resolveSandboxPath } from "@/lib/utils/sandbox-fs";
import { getContextStore } from "@/lib/db/context-store";

const MIME_TYPES: Record<string, string> = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain',
};

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
): Promise<Response> {
    try {
        const { path: pathSegments } = await params;
        const relativePath = pathSegments.join('/');
        
        // 1. Get Project context (for now we assume 'Default Project' or look up by projectId query param)
        // In a real multi-project scenario, we'd need the projectId.
        const projectId = request.nextUrl.searchParams.get('projectId');
        let rootPath = '.';
        
        if (projectId) {
            const store = getContextStore();
            const project = store.getProject(projectId);
            if (project) {
                rootPath = project.rootPath;
            }
        }

        // 2. Resolve safe path
        const fullPath = resolveSandboxPath(relativePath, rootPath);

        // 3. Read file
        const content = await readFile(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        // 4. Return response with security headers
        return new Response(content, {
            headers: {
                'Content-Type': contentType,
                'X-Frame-Options': 'SAMEORIGIN',
                'Content-Security-Policy': "default-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; img-src 'self' data: blob:;",
                'Cache-Control': 'no-cache, no-store, must-revalidate',
            }
        });
    } catch (error) {
        console.error('[Sandbox Proxy] Error:', error);
        return new Response('File not found or access denied', { status: 404 });
    }
}