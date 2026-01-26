// src/lib/engine/session-manager.ts

import crypto from 'crypto';
import { getContextStore, ContextStore, Session, ContextStats } from '../db/context-store';
import { CancellationToken } from './cancellation';

/**
 * SessionManager handles session lifecycle and provides cached access
 * to session information.
 */
export class SessionManager {
    private contextStore: ContextStore;
    // Cache for session stats (invalidated on context changes)
    private statsCache: Map<string, { stats: ContextStats; timestamp: number }> = new Map();
    // Stats cache TTL in milliseconds (5 minutes)
    private readonly STATS_CACHE_TTL = 5 * 60 * 1000;
    // Active cancellation tokens by cancellationId
    private cancellationTokens: Map<string, CancellationToken> = new Map();

    constructor() {
        this.contextStore = getContextStore();
    }

    /**
     * Create a new session for a project.
     * @param projectId The project ID to scope the session to
     * @param sessionId Optional session ID (generated if not provided)
     */
    createSession(projectId: string, sessionId?: string): Session {
        const id = sessionId ?? crypto.randomUUID();
        return this.contextStore.createSession(id, projectId);
    }

    /**
     * Get a session by ID.
     * @returns Session or null if not found
     */
    getSession(sessionId: string): Session | null {
        return this.contextStore.getSession(sessionId);
    }

    /**
     * Get stats for a session, with LRU caching.
     */
    getSessionStats(sessionId: string): ContextStats | null {
        // Check if session exists
        const session = this.contextStore.getSession(sessionId);
        if (!session) return null;

        // LRU Cache logic
        const cached = this.statsCache.get(sessionId);
        if (cached) {
            // Check TTL
            if (Date.now() - cached.timestamp < this.STATS_CACHE_TTL) {
                // Move to end (LRU)
                this.statsCache.delete(sessionId);
                this.statsCache.set(sessionId, cached);
                return cached.stats;
            } else {
                this.statsCache.delete(sessionId);
            }
        }

        // Fetch fresh stats (Scoped to Project)
        const stats = this.contextStore.getStats(sessionId, session.projectId);

        // Cache the result with LRU eviction
        if (this.statsCache.size >= 100) {
            // Remove oldest entry (first in Map iteration)
            const firstKey = this.statsCache.keys().next().value;
            if (firstKey !== undefined) {
                this.statsCache.delete(firstKey);
            }
        }

        this.statsCache.set(sessionId, {
            stats,
            timestamp: Date.now()
        });

        return stats;
    }

    /**
     * Invalidate stats cache for a session.
     * Call this after adding entries or compacting.
     */
    invalidateStatsCache(sessionId: string): void {
        this.statsCache.delete(sessionId);
    }

    /**
     * List all sessions, optionally filtered by project.
     */
    listSessions(projectId?: string): Session[] {
        return this.contextStore.listSessions(projectId);
    }

    /**
     * Delete a session and all its data.
     * Cascades to context_entries and run_traces via DB foreign keys.
     */
    deleteSession(sessionId: string): boolean {
        // Invalidate cache
        this.statsCache.delete(sessionId);

        try {
            this.contextStore.deleteSession(sessionId);
            return true;
        } catch (error) {
            console.error(`Failed to delete session ${sessionId}:`, error);
            return false;
        }
    }

    /**
     * Register a cancellation token for a cancellation ID.
     * @param cancellationId Unique identifier for the cancellation
     * @param token The cancellation token to register
     */
    registerCancellationToken(cancellationId: string, token: CancellationToken): void {
        // Cleanup any existing token for this ID
        const existing = this.cancellationTokens.get(cancellationId);
        if (existing) {
            existing.cleanup();
        }
        this.cancellationTokens.set(cancellationId, token);
    }

    /**
     * Get a cancellation token by ID.
     * @param cancellationId The cancellation ID to look up
     * @returns The cancellation token or undefined if not found
     */
    getCancellationToken(cancellationId: string): CancellationToken | undefined {
        return this.cancellationTokens.get(cancellationId);
    }

    /**
     * Cancel a run by its cancellation ID.
     * @param cancellationId The cancellation ID to cancel
     * @returns true if a token was found and cancelled, false otherwise
     */
    cancelById(cancellationId: string): boolean {
        const token = this.cancellationTokens.get(cancellationId);
        if (token && !token.isCancelled) {
            token.cancel();
            return true;
        }
        return false;
    }

    /**
     * Remove a cancellation token after it's been used.
     * @param cancellationId The cancellation ID to remove
     */
    removeCancellationToken(cancellationId: string): void {
        const token = this.cancellationTokens.get(cancellationId);
        if (token) {
            token.cleanup();
            this.cancellationTokens.delete(cancellationId);
        }
    }

    /**
     * Cleanup manager resources.
     */
    cleanup(): void {
        this.statsCache.clear();
        // Cleanup all cancellation tokens
        for (const token of this.cancellationTokens.values()) {
            token.cleanup();
        }
        this.cancellationTokens.clear();
    }
}

// Singleton instance
let _instance: SessionManager | null = null;

/**
 * Get the shared SessionManager instance (lazy singleton).
 */
export function getSessionManager(): SessionManager {
    if (!_instance) {
        _instance = new SessionManager();
    }
    return _instance;
}

/**
 * Reset the SessionManager singleton (for testing).
 */
export function resetSessionManager(): void {
    _instance?.cleanup();
    _instance = null;
}
