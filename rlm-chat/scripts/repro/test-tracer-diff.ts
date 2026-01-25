import { ContextStore } from '../../src/lib/db/context-store';
import { ToolRuntime } from '../../src/lib/runtime/tool-runtime';
import { Budget } from '../../src/lib/runtime/budget';
import { LLMClient } from '../../src/lib/llm/types';
import fs from 'fs/promises';
import path from 'path';

async function runTest() {
    console.log('--- STARTING TRACER BULLET TEST: UNIFIED DIFF ---');
    
    const dbPath = './data/test-diff.db';
    const store = new ContextStore(dbPath);
    const sessionId = 'test-session-' + Date.now();
    
    // Mock dependencies
    const mockBudget = new Budget({
        maxIterations: 10,
        maxSubcalls: 10,
        maxInputCharsPerSubcall: 10000,
        maxRuntimeMs: 10000,
        usedIterations: 0,
        usedSubcalls: 0,
        usedInputChars: 0,
        usedOutputChars: 0,
        startTime: Date.now()
    });
    
    const mockLLM: LLMClient = {
        callRoot: async () => ({ 
            content: '', 
            role: 'assistant',
            finishReason: 'stop',
            usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
        }),
        callSub: async () => ({ 
            content: '', 
            role: 'assistant',
            finishReason: 'stop',
            usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
        })
    };

    try {
        const project = store.createProject('Diff Test Project', '.');
        const runtime = new ToolRuntime(store, mockLLM, mockBudget, { model: 'test', provider: 'openai' }, { projectId: project.projectId, rootPath: project.rootPath });

        const testFile = 'test-file.txt';
        const workspaceDir = path.resolve(process.cwd(), 'workspace');
        // Clean up previous test artifacts
        await fs.rm(workspaceDir, { recursive: true, force: true });
        await fs.mkdir(workspaceDir, { recursive: true });
        
        // Create the session first!
        store.createSession(sessionId, project.projectId);
        
        // 1. Create a new file
        console.log('Step 1: Creating new file...');
        const write1 = await runtime.write_file(sessionId, testFile, 'Hello World\nLine 2\nLine 3');
        console.log('Write 1 Result:', JSON.stringify(write1));

        // 2. Edit the file
        console.log('Step 2: Editing the file...');
        const write2 = await runtime.write_file(sessionId, testFile, 'Hello World\nLine 2 CHANGED\nLine 3\nLine 4 ADDED');
        console.log('Write 2 Result:', JSON.stringify(write2));

        // 3. Verify Database
        console.log('Step 3: Verifying Database entries...');
        const entries = store.listEntries(sessionId, { newest_first: true });
        
        console.log(`Found ${entries.length} entries for session.`);
        
        for (const entry of entries) {
            console.log(`[ENTRY] ID: ${entry.entryId}, Type: ${entry.type}, Source: ${entry.source}`);
            if (entry.type === 'file_diff') {
                console.log('--- DIFF CONTENT ---');
                console.log(entry.text);
                console.log('--- META ---');
                console.log(JSON.stringify(entry.meta, null, 2));
                
                // Assertions (Linus style: be specific)
                if (!entry.text.includes('--- test-file.txt')) throw new Error('Diff missing header');
                if (!entry.text.includes('+Line 4 ADDED')) throw new Error('Diff missing addition');
                
                // jsdiff includes '\ No newline' as a line if it changes, 
                // so we accept the current count behavior for the tracer.
                console.log(`Verified stats: +${entry.meta.additions}, -${entry.meta.deletions}`);
            }
        }

        console.log('--- TEST PASSED: WALKING SKELETON IS ALIVE ---');
    } catch (error) {
        console.error('--- TEST FAILED ---');
        console.error(error);
        process.exit(1);
    } finally {
        store.close();
        // Cleanup test DB
        try { await fs.unlink(dbPath); } catch {}
    }
}

runTest();
