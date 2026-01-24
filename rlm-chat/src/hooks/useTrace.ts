/**
 * useTrace Hook
 * 
 * React hook for managing trace data and trace inspector state.
 * Handles trace listing, detail fetching, and selection state.
 */

'use client';

import { useCallback, useState } from 'react';
import { getApiClient } from '@/lib/api/client';
import type { TraceResponse, TraceSummary } from '@/lib/api/types';
import type { TraceListState } from '@/lib/api/frontend-types';

interface UseTraceReturn extends TraceListState {
    selectedTrace: TraceResponse | null;
    selectTrace: (runId: string) => Promise<void>;
    clearSelection: () => void;
    loadMore: () => Promise<void>;
    refresh: () => Promise<void>;
}

export function useTrace(sessionId: string | null): UseTraceReturn {
    const apiClient = getApiClient();

    const [traces, setTraces] = useState<TraceSummary[]>([]);
    const [selectedTrace, setSelectedTrace] = useState<TraceResponse | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(true);
    const [offset, setOffset] = useState(0);

    const LIMIT = 20;

    // Fetch trace list
    const fetchTraces = useCallback(async (resetOffset = false) => {
        if (!sessionId) {
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const currentOffset = resetOffset ? 0 : offset;
            const response = await apiClient.listTraces(sessionId, LIMIT);

            if (response.success && response.data) {
                const newTraces = response.data;

                if (resetOffset) {
                    setTraces(newTraces);
                    setOffset(LIMIT);
                } else {
                    setTraces(prev => [...prev, ...newTraces]);
                    setOffset(prev => prev + LIMIT);
                }

                setHasMore(newTraces.length >= LIMIT);
            } else {
                setError(response.error?.message || 'Failed to fetch traces');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error');
        } finally {
            setIsLoading(false);
        }
    }, [sessionId, offset, apiClient]);

    // Select a trace and fetch details
    const selectTrace = useCallback(async (runId: string) => {
        if (!sessionId) {
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const response = await apiClient.getTrace(sessionId, runId);

            if (response.success && response.data) {
                setSelectedTrace(response.data);
            } else {
                setError(response.error?.message || 'Failed to fetch trace details');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error');
        } finally {
            setIsLoading(false);
        }
    }, [sessionId, apiClient]);

    // Clear selection
    const clearSelection = useCallback(() => {
        setSelectedTrace(null);
    }, []);

    // Load more traces
    const loadMore = useCallback(async () => {
        if (!isLoading && hasMore) {
            await fetchTraces(false);
        }
    }, [isLoading, hasMore, fetchTraces]);

    // Refresh trace list
    const refresh = useCallback(async () => {
        await fetchTraces(true);
    }, [fetchTraces]);

    return {
        traces,
        selectedTrace,
        isLoading,
        error,
        hasMore,
        selectTrace,
        clearSelection,
        loadMore,
        refresh,
    };
}
