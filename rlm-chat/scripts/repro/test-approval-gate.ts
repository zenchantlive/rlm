import { getRLMEngine } from '../../src/lib/engine/rlm-engine';
import { getContextStore } from '../../src/lib/db/context-store';
import fs from 'fs/promises';
import path from 'path';

async function testGating() {
    console.log('--- STARTING ADVERSARIAL TEST: APPROVAL GATE ---');
    
    const dbPath = './data/test-gate.db';
    const store = getContextStore(dbPath);
    const engine = getRLMEngine();
    const sessionId = 'test-gate-' + Date.now();

    try {
        const project = store.createProject('Gate Test Project', 'workspace');
        store.createSession(sessionId, project.projectId);
        
        const workspaceDir = path.resolve(process.cwd(), 'workspace');
        await fs.mkdir(path.join(workspaceDir, 'specs'), { recursive: true });

        // Query that should trigger a spec write
        // We mock the LLM or just assume it will call write_file if we give it the right prompt
        // But since we are testing the ENGINE logic, we can also unit test the runLoop gating directly if it was public.
        // Instead, we verify the end-to-end status.
        
        console.log('Step 1: Running a query that should trigger a spec write...');
        const query = "Please create a specification for a new calculator app in specs/calculator.md";
        
        const result = await engine.executeRun(sessionId, project.projectId, query);
        
        console.log('Run Status:', result.run.status);
        
        if (result.run.status === 'awaiting_approval') {
            console.log('--- SUCCESS: ENGINE GATED AS EXPECTED ---');
        } else {
            console.error(`--- FAILURE: EXPECTED awaiting_approval, GOT ${result.run.status} ---`);
            process.exit(1);
        }

    } catch (error) {
        console.error('--- TEST ERROR ---');
        console.error(error);
        process.exit(1);
    } finally {
        store.close();
        try { await fs.unlink(dbPath); } catch {}
    }
}

testGating();
