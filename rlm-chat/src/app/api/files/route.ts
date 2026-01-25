import { writeFile, readFile } from 'fs/promises';
import { join } from 'path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const path = searchParams.get('path');
  
  if (!path) return NextResponse.json({ error: 'Missing path' }, { status: 400 });
  
  try {
    const root = process.cwd();
    const fullPath = join(root, path);
    // Security check
    if (!fullPath.startsWith(root)) {
       return NextResponse.json({ error: 'Invalid path' }, { status: 403 });
    }
    
    const content = await readFile(fullPath, 'utf-8');
    return NextResponse.json({ content });
  } catch {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }
}

export async function POST(request: Request) {
  try {
    const { path, content } = await request.json();
    if (!path || content === undefined) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
    }
    
    const root = process.cwd();
    const fullPath = join(root, path);
    if (!fullPath.startsWith(root)) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 403 });
    }

    await writeFile(fullPath, content, 'utf-8');
    return NextResponse.json({ success: true, writtenTo: fullPath });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}