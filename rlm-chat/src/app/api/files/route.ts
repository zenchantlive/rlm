import { writeFile, readFile, readdir, stat, mkdir } from 'fs/promises';
import { join, relative } from 'path';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getContextStore } from '@/lib/db/context-store';

export const dynamic = 'force-dynamic';



const SANDBOX_ROOT = join(process.cwd(), 'workspace');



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

  

    const root = SANDBOX_ROOT;

  

  

  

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



    const { path, content, sessionId } = await request.json();



    if (!path || content === undefined) {



      return NextResponse.json({ error: 'Missing fields' }, { status: 400 });



    }



    



    const root = SANDBOX_ROOT;



    const fullPath = join(root, path);



    



    // Security check



    if (!fullPath.startsWith(root)) {



      return NextResponse.json({ error: 'Invalid path' }, { status: 403 });



    }







    // Ensure directory exists for the file



    const dir = join(fullPath, '..');



    await mkdir(dir, { recursive: true });







    await writeFile(fullPath, content, 'utf-8');







    // Sync to RLM Context Store if session provided



    if (sessionId) {



      const contextStore = getContextStore();



      await contextStore.addEntry({



        sessionId,



        type: 'doc_chunk',



        source: 'user_edit',



        text: content,



        meta: {



          path,



          source: 'user_edit',



          charLen: content.length,



          tokenEst: Math.ceil(content.length / 4),



          hash: crypto.createHash('sha256').update(content).digest('hex').slice(0, 16)



        }



      });



    }







    return NextResponse.json({ success: true, writtenTo: fullPath });



  } catch (error) {



    return NextResponse.json({ error: String(error) }, { status: 500 });



  }



}




