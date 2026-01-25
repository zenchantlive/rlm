import { writeFile, readFile, readdir, stat, mkdir } from 'fs/promises';
import { join, relative } from 'path';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getContextStore } from '@/lib/db/context-store';
import { resolveSandboxPath, getSandboxRoot, getProjectRoot } from '@/lib/utils/sandbox-fs';
import { findLatestPlan } from '@/lib/utils/workspace-utils';

export const dynamic = 'force-dynamic';

async function getFiles(dir: string, root: string): Promise<string[]> {
  // Ensure dir exists before reading
  try {
    await stat(dir);
  } catch {
    await mkdir(dir, { recursive: true });
  }

  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const fullPath = join(dir, entry.name);
    const relPath = relative(root, fullPath);
    
    if (entry.isDirectory()) {
      if (['node_modules', '.git', '.next', '.vscode'].includes(entry.name)) return [];
      return getFiles(fullPath, root);
    } else {
      return [relPath];
    }
  }));
  return files.flat();
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const path = searchParams.get('path');
  const action = searchParams.get('action');
  const rootPath = searchParams.get('rootPath') || '.';
  
  const root = getSandboxRoot();

  if (action === 'latest-plan') {
    try {
      const latestPath = await findLatestPlan('placeholder', rootPath);
      return NextResponse.json({ path: latestPath });
    } catch (error) {
      return NextResponse.json({ error: String(error) }, { status: 500 });
    }
  }

  if (action === 'list') {
    try {
      console.log('[API] Listing files from sandbox root:', root);
      const files = await getFiles(root, root);
      return NextResponse.json({ files });
    } catch (error) {
      return NextResponse.json({ error: String(error) }, { status: 500 });
    }
  }
  
  if (!path) return NextResponse.json({ error: 'Missing path' }, { status: 400 });
  
  try {
    const fullPath = resolveSandboxPath(path);
    const content = await readFile(fullPath, 'utf-8');
    return NextResponse.json({ content });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'File not found' }, { status: 404 });
  }
}

export async function POST(request: Request) {
  try {
    const { path, content, sessionId } = await request.json();

    if (!path || content === undefined) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
    }

    const fullPath = resolveSandboxPath(path);

    // Capture previous state for RLM Diff
    let oldContent = "";
    try {
      oldContent = await readFile(fullPath, 'utf-8');
    } catch {
      oldContent = "";
    }

    // Ensure directory exists for the file
    const dir = join(fullPath, '..');
    await mkdir(dir, { recursive: true });

    await writeFile(fullPath, content, 'utf-8');

    // Sync to RLM Context Store if session provided
    if (sessionId) {
      const contextStore = getContextStore();
      const session = contextStore.getSession(sessionId);
      
      if (session) {
        // Store a DIFF summary instead of full content to prevent DB bloat
        const diffSummary = `USER EDITED FILE: ${path}\n` + 
                            `- Change: ${content.length - oldContent.length > 0 ? '+' : ''}${content.length - oldContent.length} chars`;

        await contextStore.addEntry({
          sessionId,
          projectId: session.projectId,
          type: 'system_meta',
          source: 'user_edit',
          text: diffSummary,
          meta: {
            path,
            operation: 'user_edit',
            charLen: content.length,
            tokenEst: Math.ceil(content.length / 4),
            hash: crypto.createHash('sha256').update(content).digest('hex').slice(0, 16)
          }
        });
      }
    }

    return NextResponse.json({ success: true, writtenTo: fullPath });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}