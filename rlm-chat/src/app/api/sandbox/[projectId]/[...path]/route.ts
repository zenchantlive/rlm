import { readFile, stat } from 'fs/promises';
import { join, extname } from 'path';
import { NextResponse } from 'next/server';
import { getContextStore } from '@/lib/db/context-store';
import { getProjectRoot } from '@/lib/utils/sandbox-fs';

export const dynamic = 'force-dynamic';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
};

export async function GET(
  request: Request, 
  { params }: { params: Promise<{ projectId: string, path: string[] }> }
) {
  const { projectId, path: pathSegments } = await params;
  const relPath = pathSegments.join('/');
  
  // Security: Check for traversal
  if (relPath.includes('..')) {
    return new NextResponse('Invalid path', { status: 403 });
  }

  // 1. Resolve Project Root
  const store = getContextStore();
  const project = store.getProject(projectId);
  
  if (!project) {
    return new NextResponse('Project not found', { status: 404 });
  }

  // 2. Build absolute path
  // We use the rootPath from the project record
  const root = getProjectRoot(project.rootPath);
  const fullPath = join(root, relPath);

  // Security: Ensure full path starts with root
  if (!fullPath.startsWith(root)) {
    return new NextResponse('Access denied', { status: 403 });
  }

  try {
    // Check if exists and is file
    const s = await stat(fullPath);
    if (!s.isFile()) return new NextResponse('Not a file', { status: 404 });

    const content = await readFile(fullPath);
    const ext = extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    return new NextResponse(content, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, must-revalidate',
        // Refined CSP: allow same-origin sandbox assets to load each other
        'Content-Security-Policy': "default-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline';",
      },
    });
  } catch {
    return new NextResponse('File not found', { status: 404 });
  }
}
