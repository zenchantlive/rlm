import { getContextStore } from '../../src/lib/db/context-store';
import fs from 'fs/promises';
import path from 'path';

async function testMultiFilePreview() {
    console.log('--- STARTING TRACER BULLET TEST: MULTI-FILE PREVIEW ---');
    
    const dbPath = './data/test-preview.db';
    const store = getContextStore(dbPath);
    
    try {
        // 1. Create a project
        const projectDir = 'test-project-preview';
        const workspaceDir = path.resolve(process.cwd(), 'workspace', projectDir);
        await fs.mkdir(workspaceDir, { recursive: true });
        
        const project = store.createProject('Test Preview Project', projectDir);
        console.log('Project created:', project.projectId);

        // 2. Write HTML and CSS
        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <link rel="stylesheet" href="style.css">
            </head>
            <body>
                <h1>Styled Header</h1>
            </body>
            </html>
        `;
        const css = `h1 { color: red; }`;

        await fs.writeFile(path.join(workspaceDir, 'index.html'), html);
        await fs.writeFile(path.join(workspaceDir, 'style.css'), css);
        console.log('Files written to:', workspaceDir);

        // 3. Since we can't easily 'fetch' from an internal Next.js route in a standalone script 
        // without a running server, we will unit test the path resolution logic 
        // that the route uses.
        
        const { getProjectRoot } = await import('../../src/lib/utils/sandbox-fs');
        
        const resolvedRoot = getProjectRoot(project.rootPath);
        const resolvedHtml = path.join(resolvedRoot, 'index.html');
        const resolvedCss = path.join(resolvedRoot, 'style.css');

        console.log('Resolved HTML:', resolvedHtml);
        console.log('Resolved CSS:', resolvedCss);

        if (resolvedHtml !== path.join(workspaceDir, 'index.html')) throw new Error('HTML Path mismatch');
        if (resolvedCss !== path.join(workspaceDir, 'style.css')) throw new Error('CSS Path mismatch');

        // Verify file content is readable through the resolution
        const htmlOnDisk = await fs.readFile(resolvedHtml, 'utf-8');
        if (!htmlOnDisk.includes('style.css')) throw new Error('HTML content incorrect');

        console.log('--- SUCCESS: PATHS RESOLVE CORRECTLY FOR MULTI-FILE PREVIEW ---');

    } catch (error) {
        console.error('--- TEST FAILED ---');
        console.error(error);
        process.exit(1);
    } finally {
        store.close();
        try { await fs.unlink(dbPath); } catch {}
    }
}

testMultiFilePreview();
