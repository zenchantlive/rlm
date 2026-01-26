// src/lib/engine/session-manager.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getSessionManager, resetSessionManager } from './session-manager';
import { getContextStore, resetContextStore } from '../db/context-store';
import fs from 'fs';

const TEST_DB_PATH = './data/test-session-rlm-chat.db';

describe('SessionManager', () => {
    const projectId = 'test-project';

    beforeEach(() => {
        resetSessionManager();
        resetContextStore();

        if (fs.existsSync(TEST_DB_PATH)) {
            fs.unlinkSync(TEST_DB_PATH);
        }

        // Initialize with test DB path
        const store = getContextStore(TEST_DB_PATH);
        store.createProject('Test Project', '.');
    });

    afterEach(() => {
        resetSessionManager();
        resetContextStore();

        if (fs.existsSync(TEST_DB_PATH)) {
            try {
                fs.unlinkSync(TEST_DB_PATH);
            } catch {
                // Ignore errors
            }
        }
    });

    describe('singleton', () => {
        it('should return same instance (singleton)', () => {
            const sm1 = getSessionManager();
            const sm2 = getSessionManager();
            expect(sm1).toBe(sm2);
        });

        it('should create new instance after reset', () => {
            const sm1 = getSessionManager();
            resetSessionManager();
            const sm2 = getSessionManager();
            expect(sm1).not.toBe(sm2);
        });
    });

    describe('createSession', () => {
        it('should create a new session with unique ID', () => {
            const sm = getSessionManager();
            const session = sm.createSession(projectId);
            expect(session.sessionId).toBeDefined();
            expect(session.createdAt).toBeDefined();
            expect(session.projectId).toBe(projectId);
        });

        it('should create session with provided ID', () => {
            const sm = getSessionManager();
            const session = sm.createSession(projectId, 'my-session-id');
            expect(session.sessionId).toBe('my-session-id');
        });
    });

    describe('getSession', () => {
        it('should return null for non-existent session', () => {
            const sm = getSessionManager();
            const session = sm.getSession('non-existent');
            expect(session).toBeNull();
        });

        it('should return session after creation', () => {
            const sm = getSessionManager();
            const created = sm.createSession(projectId, 'test-session');
            const retrieved = sm.getSession('test-session');
            expect(retrieved).toEqual(created);
        });
    });

    describe('getSessionStats', () => {
        it('should return stats for a session', () => {
            const sm = getSessionManager();
            sm.createSession(projectId, 'test-session');
            const stats = sm.getSessionStats('test-session');

            expect(stats).toBeDefined();
            expect(stats?.totalChars).toBe(0);
            expect(stats?.entryCount).toBe(0);
        });

        it('should return null for non-existent session', () => {
            const sm = getSessionManager();
            const stats = sm.getSessionStats('non-existent');
            expect(stats).toBeNull();
        });
    });

    describe('listSessions', () => {
        it('should return empty array initially', () => {
            const sm = getSessionManager();
            const sessions = sm.listSessions();
            expect(sessions).toEqual([]);
        });

        it('should return all created sessions', () => {
            const sm = getSessionManager();
            sm.createSession(projectId, 'session-1');
            sm.createSession(projectId, 'session-2');

            const sessions = sm.listSessions();
            expect(sessions.length).toBe(2);
        });
    });
});