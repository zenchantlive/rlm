/**
 * MessageList Component
 * 
 * Scrollable message container with auto-scroll to bottom.
 * Handles new message arrivals and loading states.
 */

'use client';

import React, { useEffect, useRef, useCallback, useState } from 'react';
import type { Message } from '@/lib/api/frontend-types';
import { MessageBubble } from './MessageBubble';
import { Badge } from '../ui/Badge';

interface MessageListProps {
    messages: Message[];
    isProcessing: boolean;
    onCopy?: (content: string) => void;
    className?: string;
    scrollBehavior?: 'smooth' | 'auto';
    showNewMessageIndicator?: boolean;
}

export const MessageList: React.FC<MessageListProps> = ({
    messages,
    isProcessing,
    onCopy,
    className = '',
    scrollBehavior = 'smooth',
    showNewMessageIndicator = true,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const [showNewIndicator, setShowNewIndicator] = useState(false);
    const [lastScrollTop, setLastScrollTop] = useState(0);
    const prevMessageCountRef = useRef(messages.length);

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        const currentCount = messages.length;
        const prevCount = prevMessageCountRef.current;

        if (currentCount > prevCount) {
            // New messages arrived
            const container = containerRef.current;
            if (container) {
                const wasAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;

                if (wasAtBottom) {
                    // Already at bottom, smooth scroll to new message
                    bottomRef.current?.scrollIntoView({ behavior: scrollBehavior });
                } else if (showNewMessageIndicator) {
                    // Not at bottom, show indicator
                    setShowNewIndicator(true);
                }
            }
        }

        prevMessageCountRef.current = currentCount;
    }, [messages.length, scrollBehavior, showNewMessageIndicator]);

    // Handle scroll events
    const handleScroll = useCallback(() => {
        const container = containerRef.current;
        if (!container) return;

        const currentScrollTop = container.scrollTop;

        // Check if user scrolled to bottom
        const isAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;

        if (isAtBottom) {
            setShowNewIndicator(false);
        }

        // Track scroll direction
        setLastScrollTop(currentScrollTop);
    }, []);

    // Scroll to bottom
    const scrollToBottom = useCallback(() => {
        bottomRef.current?.scrollIntoView({ behavior: scrollBehavior });
        setShowNewIndicator(false);
    }, [scrollBehavior]);

    // Group messages by role for better visual separation
    const groupedMessages = messages.reduce((groups, message) => {
        const lastGroup = groups[groups.length - 1];
        if (lastGroup && lastGroup.role === message.role) {
            lastGroup.messages.push(message);
        } else {
            groups.push({ role: message.role, messages: [message] });
        }
        return groups;
    }, [] as Array<{ role: Message['role']; messages: Message[] }>);

    return (
        <div className={`relative flex flex-col h-full ${className}`}>
            {/* Messages container */}
            <div
                ref={containerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-700"
            >
                {/* Welcome message if no messages */}
                {messages.length === 0 && (
                    <div className="flex items-center justify-center h-full text-center">
                        <div className="space-y-2">
                            <div className="w-16 h-16 mx-auto rounded-full bg-teal-900/30 flex items-center justify-center border border-teal-700/50">
                                <svg
                                    className="w-8 h-8 text-teal-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={1.5}
                                        d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                                    />
                                </svg>
                            </div>
                            <h3 className="text-slate-300 font-medium uppercase tracking-wide">
                                RLM Chat System
                            </h3>
                            <p className="text-slate-500 text-sm max-w-xs">
                                Send a message to begin a conversation with the recursive language model.
                            </p>
                        </div>
                    </div>
                )}

                {/* Message groups */}
                {groupedMessages.map((group, groupIndex) => (
                    <div key={groupIndex} className="space-y-3">
                        {group.messages.map(message => (
                            <MessageBubble
                                key={message.id}
                                message={message}
                                onCopy={onCopy}
                            />
                        ))}
                    </div>
                ))}

                {/* Processing indicator */}
                {isProcessing && (
                    <div className="flex items-center gap-2 text-sm text-slate-500 font-mono">
                        <div className="flex gap-1">
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <span>Processing...</span>
                    </div>
                )}

                {/* Invisible bottom anchor */}
                <div ref={bottomRef} />
            </div>

            {/* New messages indicator */}
            {showNewIndicator && (
                <button
                    onClick={scrollToBottom}
                    className="
                        absolute bottom-4 left-1/2 -translate-x-1/2
                        px-4 py-2
                        bg-teal-600 hover:bg-teal-500
                        text-white text-sm font-medium font-mono uppercase tracking-wide
                        rounded-full shadow-lg shadow-teal-900/50
                        transition-all duration-150
                        flex items-center gap-2
                    "
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    New messages
                </button>
            )}
        </div>
    );
};

// ============================================================================
// Loading Skeleton
// ============================================================================

export const MessageListSkeleton: React.FC = () => {
    return (
        <div className="flex flex-col h-full p-4 space-y-4">
            {/* User message skeleton */}
            <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-800 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                    <div className="h-4 w-24 bg-slate-800 rounded" />
                    <div className="h-20 bg-slate-800/50 rounded" />
                </div>
            </div>

            {/* Assistant message skeleton */}
            <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-800 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                    <div className="h-4 w-24 bg-slate-800 rounded" />
                    <div className="h-32 bg-slate-800/50 rounded" />
                </div>
            </div>
        </div>
    );
};
