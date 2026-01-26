/**
 * useSSE Hook
 * 
 * React hook for managing Server-Sent Events connections.
 * Provides real-time updates from the RLM chat system.
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SSEEvent, SSEEventType } from '@/lib/api/types';
import type { SSEHandlers } from '@/lib/api/frontend-types';

interface UseSSEOptions {
    enabled?: boolean;
    autoReconnect?: boolean;
    reconnectDelay?: number;
    maxRetries?: number;
    onError?: (error: Event) => void;
}

interface UseSSEReturn {
    isConnected: boolean;
    lastEvent: SSEEvent | null;
    connect: () => void;
    disconnect: () => void;
    error: Error | null;
}

export function useSSE(
    url: string,
    handlers: SSEHandlers,
    options: UseSSEOptions = {}
): UseSSEReturn {
    const {
        enabled = true,
        autoReconnect = true,
        reconnectDelay = 3000,
        maxRetries = 5,
        onError,
    } = options;

    const [isConnected, setIsConnected] = useState(false);
    const [lastEvent, setLastEvent] = useState<SSEEvent | null>(null);
    const [error, setError] = useState<Error | null>(null);

    const eventSourceRef = useRef<EventSource | null>(null);
    const retriesRef = useRef(0);
    const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const handlersRef = useRef(handlers);
    const isConnectingRef = useRef(false);
    const connectRef = useRef<(() => void) | null>(null);

    // Keep handlers current
    useEffect(() => {
        handlersRef.current = handlers;
    }, [handlers]);

    const parseEventData = (data: string): Record<string, unknown> => {
        try {
            return JSON.parse(data);
        } catch {
            return { raw: data };
        }
    };

    const handleMessage = useCallback((event: MessageEvent) => {
        const eventType = event.type as SSEEventType;
        const eventData = parseEventData(event.data);

        const sseEvent: SSEEvent = {
            type: eventType,
            data: eventData,
        };

        setLastEvent(sseEvent);

        // Dispatch to appropriate handler
        switch (eventType) {
            case 'connected':
                // Initial connection established - optional handler for connection status
                console.log('[SSE] Connected, pending run:', eventData.pendingRun);
                break;
            case 'run_started':
                handlersRef.current.onRunStarted?.(eventData as { runId: string; queryPreview: string });
                break;
            case 'operation_started':
                handlersRef.current.onOperationStarted?.(eventData as { operation: string; params: Record<string, unknown> });
                break;
            case 'operation_completed':
                handlersRef.current.onOperationCompleted?.(eventData as { operation: string; resultMeta: Record<string, unknown>; duration: number; result?: unknown });
                break;
            case 'final_answer':
                handlersRef.current.onFinalAnswer?.(eventData as { answer?: string; answerLength: number });
                break;
            case 'complete':
                handlersRef.current.onComplete?.(eventData as { runId: string; status: string; finalAnswer: string | null; entriesCreated: string[]; indexSnapshotCreated: boolean; compactionTriggered: boolean });
                break;
            case 'run_finished':
                handlersRef.current.onRunFinished?.(eventData as { status: 'running' | 'complete' | 'error' | 'canceled' | 'budget_exceeded'; totalTime: number; totalOps: number; totalSubcalls: number; entriesCreated: number });
                break;
            case 'error':
                handlersRef.current.onError?.(eventData as { code: string; message: string });
                break;
            case 'budget_warning':
                handlersRef.current.onBudgetWarning?.(eventData as { percentUsed: number; limitType: string; remaining: number });
                break;
        }
    }, []);

    const handleOpen = useCallback(() => {
        setIsConnected(true);
        retriesRef.current = 0;
        isConnectingRef.current = false;
    }, []);

    const handleError = useCallback((event: Event) => {
        setError(new Error('SSE connection error'));
        onError?.(event);
        setIsConnected(false);
        isConnectingRef.current = false;

        if (autoReconnect && retriesRef.current < maxRetries && connectRef.current) {
            retriesRef.current++;
            isConnectingRef.current = false;

            reconnectTimeoutRef.current = setTimeout(() => {
                connectRef.current?.();
            }, reconnectDelay * Math.pow(1.5, retriesRef.current));
        }
    }, [autoReconnect, maxRetries, reconnectDelay, onError]);

    const disconnect = useCallback(() => {
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }

        if (eventSourceRef.current) {
            eventSourceRef.current.close();
            eventSourceRef.current = null;
        }

        setIsConnected(false);
        isConnectingRef.current = false;
    }, []);

    // Define connect first so it can be referenced
    const connect = useCallback(() => {
        // Cleanup existing connection
        disconnect();

        if (!enabled || !url || isConnectingRef.current) {
            return;
        }

        try {
            // Check if EventSource is available (browser environment)
            if (typeof EventSource === 'undefined') {
                setError(new Error('EventSource not supported'));
                return;
            }

            isConnectingRef.current = true;
            const eventSource = new EventSource(url);
            eventSourceRef.current = eventSource;

            eventSource.onopen = handleOpen;
            eventSource.onmessage = handleMessage;
            eventSource.onerror = handleError;

            // Set up event type listeners
            const eventTypes: SSEEventType[] = [
                'run_started',
                'operation_started',
                'operation_completed',
                'final_answer',
                'run_finished',
                'error',
                'budget_warning',
                'complete',
            ];

            eventTypes.forEach(type => {
                eventSource.addEventListener(type, handleMessage as EventListener);
            });
        } catch (err) {
            setError(err as Error);
            isConnectingRef.current = false;
        }
    }, [enabled, url, handleOpen, handleMessage, handleError, disconnect]);

    // Store connect in ref so it can be called from handleError
    useEffect(() => {
        connectRef.current = connect;
    }, [connect]);

    // Connect on mount if enabled
    useEffect(() => {
        if (enabled && url) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            connect();
        }

        return () => {
            disconnect();
        };
    }, [enabled, url, connect, disconnect]);

    // Reset error when connection changes
    useEffect(() => {
        if (isConnected) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setError(null);
        }
    }, [isConnected]);

    return {
        isConnected,
        lastEvent,
        connect,
        disconnect,
        error,
    };
}

// ============================================================================
// Utility: SSE URL Builder
// ============================================================================

export function buildSSEUrl(baseUrl: string, sessionId: string): string {
    const url = new URL(`/api/sessions/${sessionId}/chat`, baseUrl || window.location.origin);
    url.searchParams.set('enableStreaming', 'true');
    return url.toString();
}