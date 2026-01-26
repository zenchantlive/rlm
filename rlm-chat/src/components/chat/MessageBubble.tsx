/**
 * MessageBubble Component
 * 
 * Chat message display with user/assistant styling.
 * Includes timestamp, copy action, and markdown rendering.
 * Supports embedded plan/spec viewing via PlanCard.
 */

'use client';

import React, { useState, useCallback } from 'react';
import type { Message, MessageStatus } from '@/lib/api/frontend-types';
import { Badge } from '../ui/Badge';
import { FileListTool } from './tools/FileListTool';
import { PlanCard } from '../plans/PlanCard';

interface MessageBubbleProps {
    message: Message;
    onCopy?: (content: string) => void;
}

const roleStyles = {
    user: {
        container: 'bg-slate-800/50 border border-slate-700',
        avatar: 'bg-teal-600',
        label: 'USER',
    },
    assistant: {
        container: 'bg-teal-900/10 border border-teal-700/30',
        avatar: 'bg-amber-600',
        label: 'ASSISTANT',
    },
    system: {
        container: 'bg-slate-900/50 border border-slate-700',
        avatar: 'bg-slate-600',
        label: 'SYSTEM',
    },
};

const statusVariant: Record<MessageStatus, 'info' | 'warning' | 'success' | 'error' | 'neutral'> = {
    pending: 'info',
    streaming: 'warning',
    complete: 'success',
    error: 'error',
};

const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({
    message,
    onCopy,
}) => {
    const [copied, setCopied] = useState(false);
    const [planExpanded, setPlanExpanded] = useState(false);
    const styles = roleStyles[message.role];

    const handleCopy = async () => {
        await navigator.clipboard.writeText(message.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        onCopy?.(message.content);
    };

    const handleApprove = useCallback(() => {
        // TODO: Implement approve callback
        console.log('Approve plan:', message.embeddedPlan?.title);
    }, [message.embeddedPlan]);

    const handleRequestChanges = useCallback(() => {
        // TODO: Implement request changes callback
        console.log('Request changes for:', message.embeddedPlan?.title);
    }, [message.embeddedPlan]);

    // Check if message has an embedded plan to display
    const hasEmbeddedPlan = message.embeddedPlan && message.embeddedPlan.content;

    return (
        <div className={`
            flex gap-3 p-4 rounded-lg
            ${styles.container}
            transition-all duration-150
            ${message.status === 'streaming' ? 'animate-pulse' : ''}
            ${hasEmbeddedPlan ? 'pb-2' : ''}
        `}>
            {/* Avatar */}
            <div className={`
                flex-shrink-0 w-8 h-8 rounded-full
                ${styles.avatar}
                flex items-center justify-center
                text-white text-xs font-bold font-mono
            `}>
                {styles.label.charAt(0)}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                {/* Header */}
                <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-medium text-slate-300 uppercase tracking-wide font-mono">
                        {styles.label}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                        {formatTime(message.timestamp)}
                    </span>
                    {message.status !== 'complete' && (
                        <Badge variant={statusVariant[message.status]} pulse={message.status === 'streaming'}>
                            {message.status}
                        </Badge>
                    )}
                </div>

                {/* Message content */}
                <div className="prose prose-invert prose-sm max-w-none">
                    <pre className="
                        whitespace-pre-wrap
                        font-mono text-sm
                        text-slate-200
                        bg-transparent
                        border-0
                        p-0
                        m-0
                    ">
                        {message.content || (message.status === 'streaming' ? '⟳ Processing...' : '')}
                    </pre>
                </div>

                {/* Tool Invocations */}
                {message.toolCalls && message.toolCalls.length > 0 && (
                    <div className="mt-4 space-y-2">
                        {message.toolCalls.map((toolCall) => {
                            if (toolCall.name === 'list_files') {
                                return <FileListTool key={toolCall.id} result={toolCall.result as { files?: string[]; error?: string }} />;
                            }
                            
                            // Safely extract stats if present
                            const res = toolCall.result as Record<string, unknown> | undefined;
                            const hasStats = res && (typeof res.additions === 'number' || typeof res.deletions === 'number');

                            return (
                                <div key={toolCall.id} className="text-[10px] font-mono text-slate-500 bg-slate-900/30 border border-slate-800 rounded px-2 py-1 flex justify-between items-center">
                                    <span>Tool Call: {toolCall.name}</span>
                                    {hasStats && (
                                        <div className="flex gap-2">
                                            <span className="text-emerald-500">+{res.additions as number}</span>
                                            <span className="text-rose-500">-{res.deletions as number}</span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Footer actions */}
                <div className="flex items-center gap-2 mt-2">
                    <button
                        onClick={handleCopy}
                        className="
                            text-xs text-slate-500 hover:text-slate-300
                            font-mono uppercase tracking-wide
                            px-2 py-1 rounded
                            hover:bg-slate-800
                            transition-colors
                        "
                        title="Copy to clipboard"
                    >
                        {copied ? '✓ Copied' : 'Copy'}
                    </button>
                    <span className="text-xs text-slate-600 font-mono">
                        {message.content.length} chars
                    </span>
                </div>

                {/* Embedded Plan Card */}
                {hasEmbeddedPlan && message.embeddedPlan && (
                    <div className="mt-3">
                        {planExpanded ? (
                            <PlanCard
                                title={message.embeddedPlan.title}
                                content={message.embeddedPlan.content}
                                filePath={message.embeddedPlan.filePath}
                                type={message.embeddedPlan.type}
                                annotations={message.embeddedPlan.annotations}
                                isExpanded={true}
                                onToggleExpand={() => setPlanExpanded(false)}
                                onApprove={handleApprove}
                                onRequestChanges={handleRequestChanges}
                            />
                        ) : (
                            <div className="border border-slate-700/50 rounded-lg overflow-hidden">
                                <button
                                    onClick={() => setPlanExpanded(true)}
                                    className="
                                        w-full flex items-center gap-3 p-3
                                        bg-slate-800/30 hover:bg-slate-800/50
                                        border border-slate-700/50 hover:border-slate-600
                                        transition-all text-left
                                    "
                                >
                                    <div className={`
                                        w-10 h-10 rounded flex items-center justify-center flex-shrink-0
                                        ${message.embeddedPlan.type === 'spec' 
                                            ? 'bg-blue-500/20 text-blue-400' 
                                            : 'bg-emerald-500/20 text-emerald-400'}
                                    `}>
                                        {message.embeddedPlan.type === 'spec' ? '📋' : '📝'}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-sm text-slate-200 truncate">
                                                {message.embeddedPlan.title}
                                            </span>
                                            <Badge 
                                                variant={message.embeddedPlan.type === 'spec' ? 'info' : 'success'}
                                                className="text-[10px]"
                                            >
                                                {message.embeddedPlan.type.toUpperCase()}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-3 text-xs text-slate-500 font-mono mt-0.5">
                                            <span>{message.embeddedPlan.content.split('\n').length} lines</span>
                                            <span className="font-mono text-slate-600">•</span>
                                            <span className="text-slate-600">{message.embeddedPlan.filePath}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {message.runStatus === 'awaiting_approval' && (
                                            <Badge variant="warning" pulse>
                                                Awaiting Approval
                                            </Badge>
                                        )}
                                        <svg 
                                            className="w-5 h-5 text-slate-400" 
                                            fill="none" 
                                            stroke="currentColor" 
                                            viewBox="0 0 24 24"
                                        >
                                            <path 
                                                strokeLinecap="round" 
                                                strokeLinejoin="round" 
                                                strokeWidth={2} 
                                                d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" 
                                            />
                                        </svg>
                                    </div>
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

// ============================================================================
// Message Group (for consecutive messages of same role)
// ============================================================================

interface MessageGroupProps {
    messages: Message[];
    onCopy?: (content: string) => void;
}

export const MessageGroup: React.FC<MessageGroupProps> = ({
    messages,
    onCopy,
}) => {
    return (
        <div className="space-y-3">
            {messages.map(message => (
                <MessageBubble key={message.id} message={message} onCopy={onCopy} />
            ))}
        </div>
    );
};
