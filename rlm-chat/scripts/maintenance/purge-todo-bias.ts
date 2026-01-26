import { getContextStore } from '../../src/lib/db/context-store';

async function purgeTodoBias() {
    console.log('--- PURGING TODO APP BIAS FROM CONTEXT STORE ---');
    const store = getContextStore();
    const db = store._rawDb;

    try {
        // 1. Find projects with 'todo' in the name
        const projects = db.prepare("SELECT project_id, name FROM projects WHERE name LIKE '%todo%'" ).all() as any[];
        
        console.log(`Found ${projects.length} potential 'todo' projects.`);

        for (const project of projects) {
            console.log(`Deleting project: ${project.name} (${project.project_id})...
`);
            
            // Delete all context entries for this project
            const entryCount = db.prepare("DELETE FROM context_entries WHERE project_id = ?").run(project.project_id).changes;
            console.log(`  Removed ${entryCount} context entries.`);

            // Delete all run traces
            const traceCount = db.prepare("DELETE FROM run_traces WHERE project_id = ?").run(project.project_id).changes;
            console.log(`  Removed ${traceCount} run traces.`);

            // Delete the project itself
            db.prepare("DELETE FROM projects WHERE project_id = ?").run(project.project_id);
        }

        // 2. Also delete entries that mention 'todo app' in other projects
        const generalPurge = db.prepare("DELETE FROM context_entries WHERE text LIKE '%todo app%'" ).run().changes;
        console.log(`
Removed ${generalPurge} general entries mentioning 'todo app'.`);

        console.log('\n--- PURGE COMPLETE ---');

    } catch (error) {
        console.error('--- PURGE ERROR ---');
        console.error(error);
    } finally {
        store.close();
    }
}

purgeTodoBias().catch(console.error);
