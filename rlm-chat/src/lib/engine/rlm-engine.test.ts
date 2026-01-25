// src/lib/engine/rlm-engine.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { RLMEngine, getRLMEngine, resetRLMEngine } from './rlm-engine';
import { getContextStore, resetContextStore } from '../db/context-store';
import { CancellationToken } from './cancellation';
import fs from 'fs';

const TEST_DB_PATH = './data/test-engine-rlm-chat.db';

// Mock the LLM client
vi.mock('../llm/openrouter-client', () => ({
    OpenRouterClient: vi.fn().mockImplementation(() => ({
        callRoot: vi.fn().mockResolvedValue({
            content: 'FINAL(Test answer)',
            toolCalls: null,
            finishReason: 'stop',
            usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 }
        }),
        callSub: vi.fn().mockResolvedValue({
            content: 'Sub-agent response',
            finishReason: 'stop',
            usage: { promptTokens: 5, completionTokens: 5, totalTokens: 10 }
        })
    }))
}));

describe('RLMEngine', () => {
    const projectId = 'test-project';
    const sessionId = 'test-session';

    beforeEach(() => {
        // Reset stores before each test
        resetRLMEngine();
        resetContextStore();

        // Ensure clean state
        if (fs.existsSync(TEST_DB_PATH)) {
            fs.unlinkSync(TEST_DB_PATH);
        }

        // Initialize with test DB path
        const store = getContextStore(TEST_DB_PATH);
        store.createProject('Test Project', '.');
    });

    afterEach(() => {
        resetRLMEngine();
        resetContextStore();

        if (fs.existsSync(TEST_DB_PATH)) {
            try {
                fs.unlinkSync(TEST_DB_PATH);
            } catch {
                // Ignore errors during final cleanup
            }
        }
    });

    describe('initialization', () => {
        it('should create engine instance via singleton accessor', () => {
            const engine = getRLMEngine();
            expect(engine).toBeInstanceOf(RLMEngine);
        });

        it('should return same instance on subsequent calls (singleton)', () => {
            const engine1 = getRLMEngine();
            const engine2 = getRLMEngine();
            expect(engine1).toBe(engine2);
        });

        it('should create new instance after reset', () => {
            const engine1 = getRLMEngine();
            resetRLMEngine();
            const engine2 = getRLMEngine();
            expect(engine1).not.toBe(engine2);
        });
    });

    describe('initializeRun', () => {
        it('should create a run with unique ID and initial state', async () => {
            const engine = getRLMEngine();
            const store = getContextStore();

            // Create a session first
            store.createSession(sessionId, projectId);

            const run = engine.initializeRun(sessionId, projectId, 'Test query');

            expect(run.runId).toBeDefined();
            expect(run.sessionId).toBe(sessionId);
            expect(run.projectId).toBe(projectId);
            expect(run.query).toBe('Test query');
            expect(run.status).toBe('running');
            expect(run.operations).toEqual([]);
            expect(run.budget.usedIterations).toBe(0);
        });
    });

    describe('executeRun', () => {
        it('should complete a simple run that returns FINAL immediately', async () => {
            const engine = getRLMEngine();
            const store = getContextStore();
            store.createSession(sessionId, projectId);

            const result = await engine.executeRun(sessionId, projectId, 'Test query');

            expect(result.run.status).toBe('complete');
            expect(result.run.finalAnswer).toBe('Test answer');
        });

        it('should create turn_user and turn_assistant entries in context store', async () => {
            const engine = getRLMEngine();
            const store = getContextStore();
            store.createSession(sessionId, projectId);

            await engine.executeRun(sessionId, projectId, 'Test query');

            // Check that entries were created
            const entries = store.listEntries(sessionId, {});
            const userEntries = entries.filter(e => e.type === 'turn_user');
            const assistantEntries = entries.filter(e => e.type === 'turn_assistant');

            expect(userEntries.length).toBe(1);
            expect(assistantEntries.length).toBe(1);
            expect(userEntries[0].text).toBe('Test query');
            expect(assistantEntries[0].text).toBe('Test answer');
            expect(userEntries[0].turnId).toBe(1);
            expect(assistantEntries[0].turnId).toBe(1);
        });

        it('should respect cancellation token', async () => {
            const engine = getRLMEngine();
            const store = getContextStore();
            store.createSession(sessionId, projectId);

            const cancellationToken = new CancellationToken();
            cancellationToken.cancel(); // Cancel immediately

            const result = await engine.executeRun(sessionId, projectId, 'Test query', {
                cancellationToken
            });

            expect(result.run.status).toBe('canceled');
        });

        it('should trigger index snapshot every 10 turns', async () => {
            const engine = getRLMEngine();
            const store = getContextStore();
            const indexSessionId = 'index-test-session';
            store.createSession(indexSessionId, projectId);

            // Add 9 turns manually
            for (let i = 1; i <= 9; i++) {
                await store.addEntry({
                    sessionId: indexSessionId,
                    projectId,
                    type: 'turn_user',
                    turnId: i,
                    source: 'chat',
                    text: `Query ${i}`,
                    meta: {
                        charLen: `Query ${i}`.length,
                        tokenEst: Math.ceil(`Query ${i}`.length / 4),
                        hash: `hash-${i}`
                    }
                });
                await store.addEntry({
                    sessionId: indexSessionId,
                    projectId,
                    type: 'turn_assistant',
                    turnId: i,
                    source: 'chat',
                    text: `Answer ${i}`,
                    meta: {
                        charLen: `Answer ${i}`.length,
                        tokenEst: Math.ceil(`Answer ${i}`.length / 4),
                        hash: `hash-a-${i}`
                    }
                });
            }

            // The 10th turn should trigger an index snapshot
            const result = await engine.executeRun(indexSessionId, projectId, 'Query 10');

            expect(result.indexSnapshotCreated).toBe(true);

            // Verify entry exists in DB
            const entries = store.listEntries(indexSessionId, { type: 'index_v1' });
            expect(entries.length).toBe(1);
            expect(entries[0].meta.fromTurnId).toBe(1);
            expect(entries[0].meta.toTurnId).toBe(10);
        });

        it('should trigger compaction when context exceeds 50k characters', async () => {
            const engine = getRLMEngine();
            const store = getContextStore();
            const compactionSessionId = 'compaction-test-session';
            store.createSession(compactionSessionId, projectId);

            // Add a large entry (60k chars)
            await store.addEntry({
                sessionId: compactionSessionId,
                projectId,
                type: 'turn_user',
                turnId: 1,
                source: 'chat',
                text: 'A'.repeat(60000),
                meta: {
                    charLen: 60000,
                    tokenEst: 15000,
                    hash: 'large-hash'
                }
            });

            const result = await engine.executeRun(compactionSessionId, projectId, 'Query after large context');

            expect(result.compactionTriggered).toBe(true);
        });
    });
});