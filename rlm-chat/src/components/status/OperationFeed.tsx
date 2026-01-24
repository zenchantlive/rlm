/**
 * OperationFeed Component
 * 
 * Real-time operation log during RLM runs.
 * Shows operation name, timestamp, duration, and cached status.
 */

'use client';

import React, { useEffect, useRef } from 'react';
import type { OperationState } from '@/lib/api/frontend-types';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

interface OperationFeedProps {
    operations: OperationState[];
    className?: string;
    maxVisible?: number;
}

const formatDuration = (ms?: number): string => {
    if (!ms) return '--';
    if (ms < 1) return `${(ms * 1000).toFixed(0)}μs`;
    if (ms < 1000) return `${ms.toFixed(1)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
};

const formatTimestamp = (date: Date): string => {
    return date.toLocaleTimeString('en-US', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        fractionalSecondDigits: 3,
    });
};

const OperationItem: React.FC<{ operation: OperationState }> = ({ operation }) => {
    const isCached = operation.resultMeta?.cached;
    const hasResult = operation.status === 'completed';

    return (
        <div className={`
            flex items-start gap-3 p-2 rounded
            ${operation.status === 'started' ? 'bg-amber-900/10' : 'bg-slate-800/50'}
            border border-slate-700/50
            transition-all duration-150
        `}>
            {/* Status indicator */}
            <div className="flex-shrink-0 mt-0.5">
                {operation.status === 'started' ? (
                    <div className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                ) : (
                    <div className="h-2 w-2 rounded-full bg-emerald-400" />
                )}
            </div>

            {/* Operation details */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm text-slate-200">
                        {operation.type}
                    </span>
                    {isCached && (
                        <Badge variant="info">CACHED</Badge>
                    )}
                </div>

                <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 font-mono">
                    <span>{formatTimestamp(operation.timestamp)}</span>
                    {hasResult && (
                        <>
                            <span>|</span>
                            <span>Duration: {formatDuration(operation.duration)}</span>
                            {operation.resultMeta?.count !== undefined && (
                                <>
                                    <span>|</span>
                                    <span>Count: {operation.resultMeta.count}</span>
                                </>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export const OperationFeed: React.FC<OperationFeedProps> = ({
    operations,
    className = '',
    maxVisible = 10,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom when new operations arrive
    useEffect(() => {
        if (containerRef.current) {
            containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
    }, [operations]);

    const visibleOperations = operations.slice(-maxVisible);
    const hiddenCount = Math.max(0, operations.length - maxVisible);

    return (
        <div className={`space-y-2 ${className}`}>
            <div className="flex items-center gap-2">
                <div className="h-px flex-1 bg-slate-700" />
                <span className="text-xs text-slate-500 uppercase tracking-wide font-mono">
                    Operations
                </span>
                {hiddenCount > 0 && (
                    <Badge variant="neutral">{hiddenCount} hidden</Badge>
                )}
                <div className="h-px flex-1 bg-slate-700" />
            </div>

            {operations.length === 0 ? (
                <div className="text-center py-4 text-slate-500 text-sm">
                    <span className="font-mono">-- No operations --</span>
                </div>
            ) : (
                <div
                    ref={containerRef}
                    className="space-y-2 max-h-64 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-700"
                >
                    {visibleOperations.map(op => (
                        <OperationItem key={op.id} operation={op} />
                    ))}
                </div>
            )}
        </div>
    );
};

// ============================================================================
// Compact Operation Badge
// ============================================================================

interface CompactOperationFeedProps {
    operations: OperationState[];
    className?: string;
}

export const CompactOperationFeed: React.FC<CompactOperationFeedProps> = ({
    operations,
    className = '',
}) => {
    const recentOps = operations.slice(-5);

    return (
        <div className={`flex items-center gap-1 flex-wrap ${className}`}>
            <span className="text-xs text-slate-500 uppercase tracking-wide">Ops:</span>
            {recentOps.map((op, idx) => (
                <span
                    key={op.id}
                    className={`
                        px-1.5 py-0.5 text-xs font-mono rounded
                        ${op.status === 'started' ? 'bg-amber-900/30 text-amber-400' : 'bg-slate-800 text-slate-300'}
                        ${op.resultMeta?.cached ? 'border border-teal-700' : ''}
                    `}
                    title={`${op.type}${op.resultMeta?.cached ? ' (cached)' : ''}`}
                >
                    {op.type}
                </span>
            ))}
        </div>
    );
};
