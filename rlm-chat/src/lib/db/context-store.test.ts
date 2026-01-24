import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ContextStore } from './context-store';
import fs from 'fs';

describe('ContextStore', () => {
    const testDbPath = './data/test-rlm-chat.db';
    let store: ContextStore;

    beforeEach(() => {
        // Ensure clean state
        if (fs.existsSync(testDbPath)) {
            fs.unlinkSync(testDbPath);
        }
        store = new ContextStore(testDbPath);
    });

    afterEach(() => {
        store.close();
        if (fs.existsSync(testDbPath)) {
            fs.unlinkSync(testDbPath);
        }
    });

    it('should create a session', () => {
        const sessionId = 'test-session-1';
        const session = store.createSession(sessionId);
        expect(session.sessionId).toBe(sessionId);
        expect(session.activeContextVersion).toBe(1);

        const retrieved = store.getSession(sessionId);
        expect(retrieved).not.toBeNull();
        expect(retrieved?.sessionId).toBe(sessionId);
    });

    it('should add and retrieve a valid entry', async () => {
        const sessionId = 'test-session-2';
        store.createSession(sessionId);

        const entry = await store.addEntry({
            sessionId,
            type: 'turn_user',
            turnId: 1,
            source: 'chat',
            text: 'Hello world',
            meta: { charLen: 11, tokenEst: 3, hash: 'h1' }
        });

        expect(entry.entryId).toBeDefined();
        expect(entry.text).toBe('Hello world');
        expect(entry.meta.hash).toBeDefined();
        expect(entry.meta.charLen).toBe(11);

        const retrieved = store.getEntry(sessionId, entry.entryId);
        expect(retrieved).not.toBeNull();
        expect(retrieved?.text).toBe('Hello world');
    });

    it('should validate entry types', async () => {
        const sessionId = 'test-session-3';
        store.createSession(sessionId);

        await expect(store.addEntry({
            sessionId,
            // @ts-expect-error - testing invalid type
            type: 'invalid_type',
            source: 'test',
            text: 'test',
            meta: { charLen: 4, tokenEst: 1, hash: 'h2' }
        })).rejects.toThrow('Invalid entry type');
    });

    it('should require turnId for conversation turns', async () => {
        const sessionId = 'test-session-4';
        store.createSession(sessionId);

        await expect(store.addEntry({
            sessionId,
            type: 'turn_user',
            source: 'chat',
            text: 'missing turn id',
            meta: { charLen: 15, tokenEst: 4, hash: 'h3' }
        })).rejects.toThrow('turnId is required');
    });

    it('should chunk documents correctly', async () => {
        const sessionId = 'test-session-5';
        store.createSession(sessionId);

        const largeText = 'A'.repeat(5000);
        const chunkSize = 2000;
        const entryIds = await store.chunkDocument(sessionId, largeText, 'test-doc', chunkSize);

        expect(entryIds.length).toBe(3); // 2000 + 2000 + 1000

        const stats = store.getStats(sessionId);
        expect(stats.entryCount).toBe(3);
        expect(stats.totalChars).toBe(5000);
        expect(stats.countsByType['doc_chunk']).toBe(3);

        const chunks = store.getEntriesByType(sessionId, 'doc_chunk');
        expect(chunks[0].text.length).toBe(2000);
        expect(chunks[2].text.length).toBe(1000);
    });
});
