import { getContextStore } from '../../src/lib/db/context-store';

async function debugContext() {
    const store = getContextStore();
    const projects = store.listProjects();
    console.log('--- PROJECTS ---');
    projects.forEach(p => console.log(`ID: ${p.projectId} | Name: ${p.name}`));

    const sessions = store.listSessions();
    console.log('\n--- SESSIONS ---');
    sessions.forEach(s => console.log(`ID: ${s.sessionId} | Project: ${s.projectId}`));

    // Check last 10 entries for clues about bias
    if (sessions.length > 0) {
        const lastSession = sessions[0].sessionId;
        const entries = store.listEntries(lastSession, { limit: 10 });
        console.log(`\n--- LAST 10 ENTRIES (Session: ${lastSession}) ---`);
        entries.forEach(e => {
            console.log(`Type: ${e.type} | Text: ${e.text.substring(0, 100).replace(/\n/g, ' ')}...`);
        });
    }
}

debugContext().catch(console.error);
