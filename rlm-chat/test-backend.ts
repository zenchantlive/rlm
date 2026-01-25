import { getContextStore } from './src/lib/db/context-store';
import { getSessionManager } from './src/lib/engine/session-manager';

console.log('Testing database and session manager...');
const store = getContextStore('./data/test.db');
const manager = getSessionManager();
const session = manager.createSession('test-project');
console.log('Session created:', session.sessionId);
const sessions = manager.listSessions();
console.log('Sessions listed:', sessions.length);
console.log('All backend tests passed!');
store.close();
