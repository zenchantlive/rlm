import { getContextStore } from '../../src/lib/db/context-store';

async function testVaultIsolation() {
    console.log('--- TESTING PROJECT VAULT ISOLATION ---');
    
    const dbPath = './data/test-vault.db';
    const store = getContextStore(dbPath);
    
    try {
        // 1. Setup two different projects
        const projA = store.createProject('Project A', 'workspace/a');
        const projB = store.createProject('Project B', 'workspace/b');
        
        const sessionA = 'session-a';
        const sessionB = 'session-b';
        
        store.createSession(sessionA, projA.projectId);
        store.createSession(sessionB, projB.projectId);
        
        // 2. Add entries to both
        store.addEntrySync({
            sessionId: sessionA,
            projectId: projA.projectId,
            type: 'turn_user',
            turnId: 1,
            source: 'chat',
            text: 'I am project A',
            meta: {} as any
        });
        
        store.addEntrySync({
            sessionId: sessionB,
            projectId: projB.projectId,
            type: 'turn_user',
            turnId: 1,
            source: 'chat',
            text: 'I am project B',
            meta: {} as any
        });
        
        // 3. Verify Isolation in listEntries
        console.log('\nChecking listEntries isolation...');
        const entriesA = store.listEntries(sessionA, { projectId: projA.projectId });
        const entriesB = store.listEntries(sessionB, { projectId: projB.projectId });
        
        console.log(`Project A entries: ${entriesA.length} (Expected: 1)`);
        console.log(`Project B entries: ${entriesB.length} (Expected: 1)`);
        
        if (entriesA.length === 1 && entriesA[0].text === 'I am project A' &&
            entriesB.length === 1 && entriesB[0].text === 'I am project B') {
            console.log('--- SUCCESS: listEntries is VAULT ISOLATED ---');
        } else {
            console.error('--- FAILURE: listEntries LEAKED DATA ---');
            process.exit(1);
        }

        // 4. Verify Stats Isolation
        console.log('\nChecking getStats isolation...');
        const statsA = store.getStats(sessionA, projA.projectId);
        const statsB = store.getStats(sessionB, projB.projectId);
        
        console.log(`Project A count: ${statsA.entryCount} (Expected: 1)`);
        console.log(`Project B count: ${statsB.entryCount} (Expected: 1)`);
        
        if (statsA.entryCount === 1 && statsB.entryCount === 1) {
            console.log('--- SUCCESS: getStats is VAULT ISOLATED ---');
        } else {
            console.error('--- FAILURE: getStats LEAKED DATA ---');
            process.exit(1);
        }

    } catch (error) {
        console.error('--- TEST ERROR ---');
        console.error(error);
        process.exit(1);
    } finally {
        store.close();
    }
}

testVaultIsolation().catch(console.error);
