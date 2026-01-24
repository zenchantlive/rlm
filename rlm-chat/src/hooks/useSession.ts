/**
 * useSession Hook
 * 
 * React hook for managing RLM session lifecycle.
 * Handles session creation, retrieval, and context statistics.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { getApiClient } from '@/lib/api/client';
import type { SessionResponse, ContextStatsResponse } from '@/lib/api/types';
import type { SessionState, ContextState } from '@/lib/api/frontend-types';

interface UseSessionReturn {
    // Session state
    session: SessionState;
    stats: ContextState;
    // Actions
    createSession: () => Promise<void>;
    refreshStats: () => Promise<void>;
    uploadContext: (source: string, text: string) => Promise<boolean>;
    uploadContextBatch: (files: Array<{ source: string, text: string }>, onProgress?: (completed: number, total: number) => void) => Promise<number>;
    compactContext: (force?: boolean) => Promise<boolean>;
}

export function useSession(initialSessionId?: string): UseSessionReturn {
    const apiClient = getApiClient();

    const [session, setSession] = useState<SessionState>({
        sessionId: initialSessionId || null,
        createdAt: null,
        isInitialized: false,
        isLoading: false,
        error: null,
    });

    const [stats, setStats] = useState<ContextState>({
        stats: null,
        isLoading: false,
        error: null,
        lastUpdated: null,
    });

    // Fetch session details
    const fetchSession = useCallback(async (sessionId: string) => {
        try {
            setSession(prev => ({ ...prev, isLoading: true, error: null }));

            const response = await apiClient.getSession(sessionId);

            if (response.success && response.data) {
                setSession({
                    sessionId,
                    createdAt: new Date(response.data.createdAt),
                    isInitialized: true,
                    isLoading: false,
                    error: null,
                });
            } else {
                setSession(prev => ({
                    ...prev,
                    isLoading: false,
                    error: response.error?.message || 'Failed to fetch session',
                }));
            }
        } catch (err) {
            setSession(prev => ({
                ...prev,
                isLoading: false,
                error: err instanceof Error ? err.message : 'Unknown error',
            }));
        }
    }, [apiClient]);

    // Create new session
    const createSession = useCallback(async () => {
        try {
            setSession(prev => ({ ...prev, isLoading: true, error: null }));

            const response = await apiClient.createSession();

            if (response.success && response.data) {
                const newSessionId = response.data.sessionId;
                setSession({
                    sessionId: newSessionId,
                    createdAt: new Date(response.data.createdAt),
                    isInitialized: true,
                    isLoading: false,
                    error: null,
                });
                // Fetch initial stats
                await fetchSession(newSessionId);
            } else {
                setSession(prev => ({
                    ...prev,
                    isLoading: false,
                    error: response.error?.message || 'Failed to create session',
                }));
            }
        } catch (err) {
            setSession(prev => ({
                ...prev,
                isLoading: false,
                error: err instanceof Error ? err.message : 'Unknown error',
            }));
        }
    }, [apiClient, fetchSession]);

    // Fetch context stats
    const fetchStats = useCallback(async (sessionId: string) => {
        try {
            setStats(prev => ({ ...prev, isLoading: true, error: null }));

            const response = await apiClient.getContextStats(sessionId);

            if (response.success && response.data) {
                setStats({
                    stats: response.data,
                    isLoading: false,
                    error: null,
                    lastUpdated: new Date(),
                });
            } else {
                setStats(prev => ({
                    ...prev,
                    isLoading: false,
                    error: response.error?.message || 'Failed to fetch stats',
                }));
            }
        } catch (err) {
            setStats(prev => ({
                ...prev,
                isLoading: false,
                error: err instanceof Error ? err.message : 'Unknown error',
            }));
        }
    }, [apiClient]);

    // Refresh stats
    const refreshStats = useCallback(async () => {
        if (!session.sessionId) {
            return;
        }
        await fetchStats(session.sessionId);
    }, [session.sessionId, fetchStats]);

    // Upload context document
    const uploadContext = useCallback(async (
        source: string,
        text: string
    ): Promise<boolean> => {
        if (!session.sessionId) {
            return false;
        }

        try {
            const response = await apiClient.uploadContext(session.sessionId, source, text);

            if (response.success) {
                // Refresh stats after upload
                await fetchStats(session.sessionId);
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }, [session.sessionId, apiClient, fetchStats]);

    // Upload context batch
    const uploadContextBatch = useCallback(async (
        files: Array<{ source: string, text: string }>,
        onProgress?: (completed: number, total: number) => void
    ): Promise<number> => {
        if (!session.sessionId) {
            return 0;
        }

        try {
            const count = await apiClient.uploadContextBatch(session.sessionId, files, onProgress);
            if (count > 0) {
                await fetchStats(session.sessionId);
            }
            return count;
        } catch {
            return 0;
        }
    }, [session.sessionId, apiClient, fetchStats]);

    // Compact context
    const compactContext = useCallback(async (force?: boolean): Promise<boolean> => {
        if (!session.sessionId) {
            return false;
        }

        try {
            const response = await apiClient.compactContext(session.sessionId, force);

            if (response.success) {
                // Refresh stats after compaction
                await fetchStats(session.sessionId);
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }, [session.sessionId, apiClient, fetchStats]);

    // Initialize session on mount
    useEffect(() => {
        if (initialSessionId) {
            fetchSession(initialSessionId);
        }
    }, [initialSessionId, fetchSession]);

    // Refresh stats periodically when session exists
    useEffect(() => {
        if (!session.sessionId) {
            return;
        }

        // Initial stats fetch
        fetchStats(session.sessionId);

        // Poll for stats updates every 30 seconds
        const interval = setInterval(() => {
            fetchStats(session.sessionId!);
        }, 30000);

        return () => clearInterval(interval);
    }, [session.sessionId, fetchStats]);

    return {
        session,
        stats,
        createSession,
        refreshStats,
        uploadContext,
        uploadContextBatch,
        compactContext,
    };
}
