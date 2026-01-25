import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ContextStore } from './context-store';

describe('ContextStore', () => {
    let store: ContextStore;
    const sessionId = 'test-session-123';

    beforeEach(() => {
        store = new ContextStore(':memory:');
        store.createProject('Test Project', 'workspace');
    });

    afterEach(() => {
        store.close();
    });

    it('should create a new session', () => {
        const projects = store.listProjects();
        const pid = projects[0].projectId;
        const session = store.createSession(sessionId, pid);
        expect(session.sessionId).toBe(sessionId);
        expect(session.projectId).toBe(pid);
    });

    it('should add and retrieve an entry', async () => {
        const projects = store.listProjects();
        const pid = projects[0].projectId;
        store.createSession(sessionId, pid);

        const entry = await store.addEntry({
            sessionId,
            projectId: pid,
            type: 'turn_user',
            turnId: 1,
            source: 'chat',
            text: 'Hello World',
            meta: { charLen: 11, tokenEst: 3, hash: 'h1' }
        });

        expect(entry.entryId).toBeDefined();
        expect(entry.text).toBe('Hello World');
        expect(entry.meta.hash).toBeDefined();
        expect(entry.meta.charLen).toBe(11);

        const retrieved = store.getEntry(sessionId, entry.entryId);
        expect(retrieved).not.toBeNull();
        expect(retrieved?.text).toBe('Hello World');
    });

    it('should validate entry types', async () => {
        const projects = store.listProjects();
        const pid = projects[0].projectId;
        const sid = 'test-session-3';
        store.createSession(sid, pid);

        await expect(store.addEntry({
            sessionId: sid,
            projectId: pid,
            // @ts-expect-error - testing invalid type
            type: 'invalid_type',
            source: 'test',
            text: 'test',
            meta: { charLen: 4, tokenEst: 1, hash: 'h2' }
        })).rejects.toThrow('Invalid entry type');
    });

    it('should require turnId for turn types', async () => {
        const projects = store.listProjects();
        const pid = projects[0].projectId;
        store.createSession(sessionId, pid);

        await expect(store.addEntry({
            sessionId,
            projectId: pid,
            type: 'turn_user',
            source: 'chat',
            text: 'Invalid turn',
            meta: { charLen: 15, tokenEst: 4, hash: 'h3' }
        })).rejects.toThrow('turnId is required');
    });

    it('should chunk a large document', async () => {
        const projects = store.listProjects();
        const pid = projects[0].projectId;
        store.createSession(sessionId, pid);
        const largeText = 'A'.repeat(5000);
        const chunkSize = 2000;

        const entryIds = await store.chunkDocument(sessionId, pid, largeText, 'test-doc', chunkSize);

        expect(entryIds.length).toBe(3); // 2000 + 2000 + 1000

        const stats = store.getStats(sessionId);
        expect(stats.entryCount).toBe(3);
        expect(stats.totalChars).toBe(5000);
        expect(stats.countsByType['doc_chunk']).toBe(3);

        const chunks = store.getEntriesByType(sessionId, 'doc_chunk');
        expect(chunks.length).toBe(3);
        expect(chunks[0].text.length).toBe(2000);
        expect(chunks[2].text.length).toBe(1000);
    });
});