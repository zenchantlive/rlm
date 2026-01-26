/**
 * ChatInterface Component
 * 
 * Main chat container integrating MessageList, MessageInput, and status.
 * Handles chat state and provides the primary user interaction point.
 */

'use client';

import React, { useCallback } from 'react';
import type { Message, BudgetProgress, OperationState, TabType } from '@/lib/api/frontend-types';
import type { RunTrace } from '@/lib/api/types';
import { MessageList } from './MessageList';
import { MessageInput } from './MessageInput';
import { Button } from '../ui/Button';
import { Badge, StatusDot } from '../ui/Badge';
import { ProjectHub } from '../status/ProjectHub';

interface ChatInterfaceProps {
    sessionId: string | null;
    messages: Message[];
    isProcessing: boolean;
    error: string | null;
    budget: BudgetProgress | null;
    operations: OperationState[];
    onSendMessage: (query: string, options?: { skipGating?: boolean }) => Promise<boolean>;
    onCancelRun: () => Promise<void>;
    onClearError: () => void;
    onResetChat: () => void;
    onApprovePlan?: () => void;
    onEditPlan?: () => void;
    activeTab: TabType;
    onTabChange: (tab: TabType) => void;
    onFileSelect: (path: string | null) => void;
    projectRootPath?: string;
    className?: string;
}

const statusConfig: Record<RunTrace['status'] | 'idle' | 'awaiting_approval', { label: string; variant: 'success' | 'warning' | 'error' | 'neutral' | 'info' }> = {
    idle: { label: 'Ready', variant: 'neutral' },
    running: { label: 'Processing', variant: 'warning' },
    awaiting_approval: { label: 'Plan Pending', variant: 'info' },
    complete: { label: 'Complete', variant: 'success' },
    error: { label: 'Error', variant: 'error' },
    canceled: { label: 'Canceled', variant: 'neutral' },
    budget_exceeded: { label: 'Budget Exceeded', variant: 'error' },
};

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
    sessionId,
    messages,
    isProcessing,
    error,
    budget,
    operations,
    onSendMessage,
    onCancelRun,
    onClearError,
    onResetChat,
    onApprovePlan,
    onEditPlan,
    activeTab,
    onTabChange,
    onFileSelect,
    projectRootPath,
    className = '',
}) => {
    const handleSend = useCallback(async (query: string, options?: { skipGating?: boolean }) => {
        return onSendMessage(query, options);
    }, [onSendMessage]);

    const handleCancel = useCallback(async () => {
        await onCancelRun();
        // Status updates via props
    }, [onCancelRun]);

    // Derive status directly from props
    let currentStatus: RunTrace['status'] | 'idle' | 'awaiting_approval' = 'idle';
    if (isProcessing) {
        currentStatus = 'running';
    } else if (error) {
        currentStatus = 'error';
    } else if (messages.length > 0) {
        const lastMessage = messages[messages.length - 1];
        if (lastMessage.role === 'assistant') {
            // Check for explicit status in message metadata - NO STRING MATCHING
            if (lastMessage.runStatus === 'awaiting_approval') {
                currentStatus = 'awaiting_approval';
            } else {
                currentStatus = lastMessage.status === 'error' ? 'error' : 'complete';
            }
        }
    }

    // Determine if we can send messages
    const canSend = sessionId !== null && !isProcessing;

    return (
        <div className={`flex flex-col h-full ${className}`}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50 bg-slate-900/80">
                <div className="flex items-center gap-3">
                    <StatusDot status={isProcessing ? 'running' : messages.length > 0 ? 'complete' : 'idle'} />
                    <div>
                        <h2 className="text-sm font-medium text-slate-200 uppercase tracking-wide">
                            Chat Session
                        </h2>
                        <p className="text-xs text-slate-500 font-mono">
                            {sessionId ? sessionId.slice(0, 8) + '...' : 'No session'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Badge variant={statusConfig[currentStatus].variant}>
                        {statusConfig[currentStatus].label}
                    </Badge>
                    <Button variant="ghost" size="sm" onClick={onResetChat}>
                        Reset
                    </Button>
                </div>
            </div>

            {/* Error banner */}
            {error && (
                <div className="mx-4 mt-4 p-3 rounded-lg bg-red-900/20 border border-red-700/50">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Badge variant="error">Error</Badge>
                            <span className="text-sm text-red-400">{error}</span>
                        </div>
                        <Button variant="ghost" size="sm" onClick={onClearError}>
                            Dismiss
                        </Button>
                    </div>
                </div>
            )}

            {/* Main content area */}
            <div className="flex-1 flex overflow-hidden">
                {/* Messages */}
                <div className="flex-1 flex flex-col">
                    <MessageList
                        messages={messages}
                        isProcessing={isProcessing}
                        className="flex-1"
                    />

                    {/* Input area */}
                    <div className="p-4 border-t border-slate-700/50 bg-slate-900/50">
                        <MessageInput
                            onSend={handleSend}
                            isProcessing={isProcessing}
                            disabled={!canSend}
                            placeholder={sessionId ? "Type your message..." : "No session available"}
                        />
                    </div>
                </div>

                {/* Side panel - Project Hub */}
                <div className="block w-80 border-l border-slate-700/50 overflow-y-auto">
                    <ProjectHub
                        sessionId={sessionId}
                        projectRootPath={projectRootPath}
                        status={currentStatus}
                        budget={budget}
                        operations={operations}
                        isProcessing={isProcessing}
                        onCancel={isProcessing ? handleCancel : undefined}
                        onApprovePlan={onApprovePlan}
                        onEditPlan={onEditPlan}
                        activeTab={activeTab}
                        onTabChange={onTabChange}
                        onFileSelect={onFileSelect}
                        onSendMessage={onSendMessage}
                    />
                </div>
            </div>

            {/* Mobile status bar */}
            <div className="lg:hidden flex items-center justify-between px-4 py-2 border-t border-slate-700/50 bg-slate-900/80 text-xs font-mono">
                <div className="flex items-center gap-2">
                    <StatusDot status={isProcessing ? 'running' : 'idle'} size="sm" />
                    <span className="text-slate-400">
                        {isProcessing ? 'Processing...' : 'Ready'}
                    </span>
                </div>
                {budget && (
                    <div className="flex items-center gap-3">
                        <span className="text-slate-500">
                            I: {budget.iterations.used}/{budget.iterations.max}
                        </span>
                        <span className="text-slate-500">
                            S: {budget.subcalls.used}/{budget.subcalls.max}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
};

// ============================================================================
// Chat Loading State
// ============================================================================

export const ChatInterfaceSkeleton: React.FC = () => {
    return (
        <div className="flex flex-col h-full">
            {/* Header skeleton */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
                <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-slate-700 animate-pulse" />
                    <div className="space-y-1">
                        <div className="h-4 w-24 bg-slate-800 rounded animate-pulse" />
                        <div className="h-3 w-16 bg-slate-800 rounded animate-pulse" />
                    </div>
                </div>
            </div>

            {/* Messages skeleton */}
            <div className="flex-1 p-4">
                <div className="space-y-4">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-800 flex-shrink-0 animate-pulse" />
                            <div className="flex-1 space-y-2">
                                <div className="h-4 w-20 bg-slate-800 rounded animate-pulse" />
                                <div className={`h-16 bg-slate-800/50 rounded ${i % 2 === 0 ? 'w-3/4' : 'w-full'}`} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Input skeleton */}
            <div className="p-4 border-t border-slate-700/50">
                <div className="h-24 bg-slate-800/50 rounded-lg animate-pulse" />
            </div>
        </div>
    );
};
