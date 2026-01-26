/**
 * useChat Hook
 * 
 * React hook for managing chat interactions with real-time SSE updates.
 * Handles message sending, cancellation, and progress tracking.
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiClient } from '@/lib/api/client';
import { useSSE, buildSSEUrl } from './useSSE';
import type { ChatState, Message, BudgetProgress, OperationState } from '@/lib/api/frontend-types';
import type { RunTrace } from '@/lib/api/types';

interface UseChatOptions {
    sessionId: string | null;
    autoConnect?: boolean;
}

interface UseChatReturn extends ChatState {
    budget: BudgetProgress | null;
    operations: OperationState[];
    sendMessage: (query: string, options?: { skipGating?: boolean }) => Promise<boolean>;
    cancelRun: () => Promise<void>;
    clearError: () => void;
    resetChat: () => void;
    reloadHistory: () => Promise<void>;
}

// Budget defaults from engine config


export function useChat(options: UseChatOptions): UseChatReturn {
    const { sessionId, autoConnect = true } = options;
    const apiClient = getApiClient();

    const [messages, setMessages] = useState<Message[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [currentRunId, setCurrentRunId] = useState<string | null>(null);
    const [cancellationId, setCancellationId] = useState<string | null>(null);

    const [budget, setBudget] = useState<BudgetProgress | null>(null);
    const [operations, setOperations] = useState<OperationState[]>([]);
    const [historyLoaded, setHistoryLoaded] = useState(false);

    const currentQueryRef = useRef<string>('');
    const operationsRef = useRef<Map<string, OperationState>>(new Map());

    // Calculate budget progress


    // SSE handlers
    const sseHandlers = {
        onRunStarted: (data: { runId: string; queryPreview: string }) => {
            setCurrentRunId(data.runId);
            setIsProcessing(true);
            setError(null);
            setOperations([]);

            // Add pending user message
            const userMessage: Message = {
                id: `user-${Date.now()}`,
                role: 'user',
                content: currentQueryRef.current,
                timestamp: new Date(),
                status: 'complete',
            };

            // Add streaming assistant message
            const assistantMessage: Message = {
                id: data.runId,
                role: 'assistant',
                content: '',
                timestamp: new Date(),
                status: 'streaming',
            };

            setMessages(prev => [...prev, userMessage, assistantMessage]);
        },

        onOperationStarted: (data: { operation: string; params: Record<string, unknown> }) => {
            const opId = `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const op: OperationState = {
                id: opId,
                type: data.operation,
                status: 'started',
                params: data.params || {},
                timestamp: new Date(),
            };

            operationsRef.current.set(op.id, op);
            setOperations(prev => [...prev, op]);

            // Add to current assistant message
            if (currentRunId) {
                setMessages(prev => prev.map(msg => {
                    if (msg.id === currentRunId) {
                        const toolCalls = msg.toolCalls || [];
                        return {
                            ...msg,
                            toolCalls: [...toolCalls, { id: opId, name: data.operation, args: data.params || {} }]
                        };
                    }
                    return msg;
                }));
            }
        },

        onOperationCompleted: (data: { operation: string; resultMeta: { count?: number; chars?: number; cached?: boolean }; duration: number; result?: unknown }) => {
            // Find and update the operation
            const ops = Array.from(operationsRef.current.values());
            const matchingOp = ops.find(op => op.type === data.operation && op.status === 'started');

            if (matchingOp) {
                const updatedOp: OperationState = {
                    ...matchingOp,
                    status: 'completed',
                    resultMeta: {
                        count: data.resultMeta.count,
                        chars: data.resultMeta.chars,
                        cached: data.resultMeta.cached,
                    },
                    duration: data.duration,
                };

                operationsRef.current.set(matchingOp.id, updatedOp);
                setOperations(prev =>
                    prev.map(op => op.id === matchingOp.id ? updatedOp : op)
                );

                // Update assistant message tool result
                if (currentRunId) {
                    setMessages(prev => prev.map(msg => {
                        if (msg.id === currentRunId) {
                            const toolCalls = msg.toolCalls?.map(tc => 
                                tc.id === matchingOp.id ? { ...tc, result: data.result } : tc
                            );
                            return { ...msg, toolCalls };
                        }
                        return msg;
                    }));
                }
            }
        },

        onFinalAnswer: (data: { answer?: string; answerLength: number }) => {
            // Update assistant message with the final answer content
            if (data.answer && currentRunId) {
                setMessages(prev =>
                    prev.map(msg =>
                        msg.id === currentRunId
                            ? { ...msg, content: data.answer! }
                            : msg
                    )
                );
            }
        },

                onComplete: (data: { runId: string; status: string; runStatus?: string; finalAnswer: string | null; entriesCreated: string[]; indexSnapshotCreated: boolean; compactionTriggered: boolean }) => {
                    setMessages(prev => {
                        const last = prev[prev.length - 1];
                        if (last && last.role === 'assistant') {
                            const updated = [...prev];
                            updated[updated.length - 1] = {
                                ...last,
                                status: 'complete',
                                runStatus: data.runStatus as 'running' | 'complete' | 'error' | 'canceled' | 'budget_exceeded' | 'awaiting_approval', // Map structured status
                                content: data.finalAnswer || last.content,
                            };
                            return updated;
                        }
                        return prev;
                    });
                    setIsProcessing(false);
                },


        onRunFinished: (data: { status: RunTrace['status']; totalTime: number; totalOps: number; totalSubcalls: number; entriesCreated: number }) => {
            setIsProcessing(false);

            // Update assistant message status
            setMessages(prev =>
                prev.map(msg =>
                    msg.id === currentRunId
                        ? { ...msg, status: data.status === 'error' ? 'error' : 'complete' }
                        : msg
                )
            );

            // Reset run tracking
            setCurrentRunId(null);
            setCancellationId(null);

            // Clear operations after a delay
            setTimeout(() => {
                setOperations([]);
                operationsRef.current.clear();
            }, 5000);
        },

        onError: (data: { code: string; message: string }) => {
            setIsProcessing(false);
            setError(data.message);

            // Update assistant message to error state
            if (currentRunId) {
                setMessages(prev =>
                    prev.map(msg =>
                        msg.id === currentRunId
                            ? { ...msg, status: 'error' }
                            : msg
                    )
                );
            }
        },

        onBudgetWarning: (data: { percentUsed: number; limitType: string; remaining: number }) => {
            // Update budget state based on warning
            setBudget(prev => {
                if (!prev) return prev;

                const newBudget = { ...prev };
                if (data.limitType === 'iterations') {
                    newBudget.iterations = {
                        ...newBudget.iterations,
                        used: prev.iterations.max - Math.floor(data.remaining),
                    };
                } else if (data.limitType === 'subcalls') {
                    newBudget.subcalls = {
                        ...newBudget.subcalls,
                        used: prev.subcalls.max - Math.floor(data.remaining),
                    };
                } else if (data.limitType === 'runtime') {
                    newBudget.runtime = {
                        ...newBudget.runtime,
                        usedMs: prev.runtime.maxMs - Math.floor(data.remaining),
                    };
                }

                // Recalculate percentages
                newBudget.iterations.percentage = (newBudget.iterations.used / newBudget.iterations.max) * 100;
                newBudget.subcalls.percentage = (newBudget.subcalls.used / newBudget.subcalls.max) * 100;
                newBudget.runtime.percentage = (newBudget.runtime.usedMs / newBudget.runtime.maxMs) * 100;

                return newBudget;
            });
        },
    };

    // SSE connection
    const sseUrl = sessionId && autoConnect ? buildSSEUrl('', sessionId) : '';
    const { isConnected } = useSSE(sseUrl, sseHandlers, {
        enabled: !!sessionId && autoConnect,
    });

    // Load history on mount or session change
    const loadHistory = useCallback(async () => {
        if (!sessionId) return;

        console.log('[useChat] Loading history for session:', sessionId);

        try {
            const response = await apiClient.getContextEntries(sessionId, {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                type: 'turn_user,turn_assistant' as any, // Cast because type definition might be strict enum
                limit: 100,
                newest_first: false // Chronological order
            });

            if (response.success && response.data?.entries) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const historyMessages: Message[] = response.data.entries.map((entry: any) => ({
                    id: entry.entryId,
                    role: entry.type === 'turn_user' ? 'user' : 'assistant',
                    content: entry.text || '', // Ensure no nulls
                    timestamp: new Date(entry.createdAt),
                    status: 'complete'
                }));

                setMessages(prev => {
                    // Avoid duplicates if SSE adds messages while loading
                    const existingIds = new Set(prev.map(m => m.id));
                    const newMessages = historyMessages.filter(m => !existingIds.has(m.id));
                    return [...newMessages, ...prev];
                });
                setHistoryLoaded(true);
            }
        } catch (err) {
            console.error('Failed to load chat history:', err);
        }
    }, [sessionId, apiClient]);

    useEffect(() => {
        if (sessionId && !historyLoaded) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadHistory();
        }
    }, [sessionId, historyLoaded, loadHistory]);

    // Send message
    const sendMessage = useCallback(async (query: string, options?: { skipGating?: boolean }): Promise<boolean> => {
        if (!sessionId || isProcessing) {
            return false;
        }

        currentQueryRef.current = query;

        try {
            // Generate cancellation ID
            const newCancellationId = crypto.randomUUID();
            setCancellationId(newCancellationId);

            // For streaming, we just establish SSE connection
            // The message will be sent when SSE connects and receives run_started
            // The actual POST request triggers the run

            // If SSE is not connected, connect first
            if (!isConnected) {
                // The useSSE hook will establish connection
            }

            // Send the POST request to start the run
            const response = await apiClient.sendChat(sessionId, query, {
                enableStreaming: true,
                cancellationId: newCancellationId,
                skipGating: options?.skipGating,
            });

            if (response.success) {
                // Run started, SSE will handle real-time updates
                return true;
            } else {
                setError(response.error?.message || 'Failed to send message');
                return false;
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error');
            return false;
        }
    }, [sessionId, isProcessing, isConnected, apiClient]);

    // Cancel run
    const cancelRun = useCallback(async () => {
        if (!sessionId || !cancellationId || !currentRunId) {
            return;
        }

        try {
            await apiClient.cancelRun(sessionId, cancellationId);
            setIsProcessing(false);
        } catch (err) {
            console.error('Failed to cancel run:', err);
        }
    }, [sessionId, cancellationId, currentRunId, apiClient]);

    // Clear error
    const clearError = useCallback(() => {
        setError(null);
    }, []);

    // Reset chat
    const resetChat = useCallback(() => {
        setMessages([]);
        setIsProcessing(false);
        setError(null);
        setCurrentRunId(null);
        setCancellationId(null);
        setBudget(null);
        setOperations([]);
        operationsRef.current.clear();
    }, []);

    return {
        messages,
        isProcessing,
        error,
        currentRunId,
        cancellationId,
        budget,
        operations,
        sendMessage,
        cancelRun,
        clearError,
        resetChat,
        reloadHistory: async () => { setHistoryLoaded(false); await loadHistory(); }
    };
}