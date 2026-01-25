import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getRLMEngine, resetRLMEngine } from './rlm-engine';
import { getContextStore, resetContextStore, ContextStore } from '../db/context-store';
import { getSessionManager, resetSessionManager } from './session-manager';
import fs from 'fs';

const TEST_DB_PATH = './data/test-hardening-rlm-chat.db';

// Mock the LLM client for compaction tests
vi.mock('../llm/openrouter-client', () => ({
    OpenRouterClient: vi.fn().mockImplementation(() => ({
        callRoot: vi.fn().mockResolvedValue({
            content: 'FINAL(Test answer)',
            toolCalls: null,
            finishReason: 'stop',
            usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 }
        }),
        callSub: vi.fn().mockResolvedValue({
            content: 'This is a summary of the first 20 turns.',
            finishReason: 'stop',
            usage: { promptTokens: 5, completionTokens: 5, totalTokens: 10 }
        })
    }))
}));

describe('Hardening Verification', () => {
    beforeEach(() => {
        resetRLMEngine();
        resetContextStore();
        resetSessionManager();

        if (fs.existsSync(TEST_DB_PATH)) {
            fs.unlinkSync(TEST_DB_PATH);
        }

        const store = getContextStore(TEST_DB_PATH);
        store.createProject('Hardening Project', '.');
    });

    afterEach(() => {
        resetRLMEngine();
        resetContextStore();
        resetSessionManager();

        if (fs.existsSync(TEST_DB_PATH)) {
            try {
                fs.unlinkSync(TEST_DB_PATH);
            } catch { }
        }
    });

    describe('Context Compaction', () => {
        it('should actually create a summary and supersede old entries', async () => {
            const engine = getRLMEngine();
            const store = getContextStore();
            const projects = store.listProjects();
            const pid = projects[0].projectId;
            const sessionId = 'real-compaction-test';
            store.createSession(sessionId, pid);

            // Add 25 turns (we compact in blocks of 20)
            for (let i = 1; i <= 25; i++) {
                store.addEntrySync({
                    sessionId,
                    projectId: pid,
                    type: 'turn_user',
                    turnId: i,
                    source: 'chat',
                    text: `User query ${i}`,
                    meta: { charLen: 10, tokenEst: 2, hash: `h1-${i}` }
                });
                store.addEntrySync({
                    sessionId,
                    projectId: pid,
                    type: 'turn_assistant',
                    turnId: i,
                    source: 'chat',
                    text: `Assistant response ${i}`,
                    meta: { charLen: 10, tokenEst: 2, hash: `h2-${i}` }
                });
            }

            // Manually trigger compaction by making context large
            store.addEntrySync({
                sessionId,
                projectId: pid,
                type: 'turn_user',
                turnId: 26,
                source: 'chat',
                text: 'A'.repeat(60000),
                meta: { charLen: 60000, tokenEst: 15000, hash: 'large' }
            });

            const result = await engine.executeRun(sessionId, pid, 'Trigger compaction');
            expect(result.compactionTriggered).toBe(true);

            // Verify a summary entry exists
            const summaries = store.listEntries(sessionId, { type: 'summary' });
            expect(summaries.length).toBe(1);
            expect(summaries[0].text).toContain('This is a summary');
            expect(summaries[0].meta.fromTurnId).toBe(1);
            expect(summaries[0].meta.toTurnId).toBe(20);

            // Verify early entries are marked as superseded
            const earlyEntries = store.getEntriesInTurnRange(sessionId, 1, 1);
            expect(earlyEntries[0].meta.supersededBy).toBe(summaries[0].entryId);

            const lateEntries = store.getEntriesInTurnRange(sessionId, 21, 21);
            expect(lateEntries[0].meta.supersededBy).toBeUndefined();
        });
    });

    describe('Session Deletion', () => {
        it('should cascade delete context_entries and run_traces', async () => {
            const manager = getSessionManager();
            const store = getContextStore();
            const projects = store.listProjects();
            const pid = projects[0].projectId;
            const sessionId = 'cascade-test';
            manager.createSession(pid, sessionId);

            // Add entries
            store.addEntrySync({
                sessionId,
                projectId: pid,
                type: 'turn_user',
                turnId: 1,
                source: 'chat',
                text: 'Hello',
                meta: { charLen: 5, tokenEst: 1, hash: 'h1' }
            });

            // Run a run to create a trace
            const engine = getRLMEngine();
            await engine.executeRun(sessionId, pid, 'Test query');

            // Verify they exist
            expect(store.listEntries(sessionId).length).toBeGreaterThan(0);
            expect(store.getRunTraces(sessionId).length).toBeGreaterThan(0);

            // Delete session
            const deleted = manager.deleteSession(sessionId);
            expect(deleted).toBe(true);

            // Verify session is gone
            expect(manager.getSession(sessionId)).toBeNull();

            // Verify entries are gone (using raw queries to be sure)
            const db = (store as ContextStore)._rawDb;
            const entriesCount = db.prepare('SELECT COUNT(*) as count FROM context_entries WHERE session_id = ?').get(sessionId) as { count: number };
            expect(entriesCount.count).toBe(0);

            const tracesCount = db.prepare('SELECT COUNT(*) as count FROM run_traces WHERE session_id = ?').get(sessionId) as { count: number };
            expect(tracesCount.count).toBe(0);
        });
    });

    describe('LRU Cache', () => {
        it('should evict oldest session stats when limit is reached', () => {
            const manager = getSessionManager();
            const store = getContextStore();
            const projects = store.listProjects();
            const pid = projects[0].projectId;

            // Create 105 sessions (limit is 100)
            for (let i = 1; i <= 105; i++) {
                const sid = `session-${i}`;
                manager.createSession(pid, sid);
                manager.getSessionStats(sid); // This caches it
            }

            const spy = vi.spyOn(store, 'getStats');

            // Access session-105 (should be in cache)
            manager.getSessionStats('session-105');
            expect(spy).not.toHaveBeenCalled();

            // Access session-1 (should have been evicted)
            manager.getSessionStats('session-1');
            expect(spy).toHaveBeenCalledTimes(1);
        });
    });
});
