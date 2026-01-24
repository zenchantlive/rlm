/**
 * TraceList Component
 * 
 * Trace history list with status indicators and expandable details.
 */

'use client';

import React from 'react';
import type { TraceSummary } from '@/lib/api/types';
import { Badge, StatusDot } from '../ui/Badge';

interface TraceListProps {
    traces: TraceSummary[];
    selectedTraceId?: string | null;
    onSelectTrace: (runId: string) => void;
    isLoading?: boolean;
    hasMore?: boolean;
    onLoadMore?: () => void;
    className?: string;
}

const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
};

const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const statusVariant = (status: TraceSummary['status']): 'success' | 'warning' | 'error' | 'neutral' => {
    switch (status) {
        case 'complete':
            return 'success';
        case 'running':
            return 'warning';
        case 'error':
        case 'budget_exceeded':
            return 'error';
        default:
            return 'neutral';
    }
};

export const TraceList: React.FC<TraceListProps> = ({
    traces,
    selectedTraceId,
    onSelectTrace,
    isLoading = false,
    hasMore = false,
    onLoadMore,
    className = '',
}) => {
    if (isLoading && traces.length === 0) {
        return (
            <div className={`space-y-2 ${className}`}>
                {[1, 2, 3].map(i => (
                    <div key={i} className="p-3 bg-slate-800/50 rounded border border-slate-700/50 animate-pulse">
                        <div className="h-4 w-24 bg-slate-700 rounded mb-2" />
                        <div className="h-3 w-32 bg-slate-700/50 rounded" />
                    </div>
                ))}
            </div>
        );
    }

    if (traces.length === 0) {
        return (
            <div className={`text-center py-8 ${className}`}>
                <div className="text-slate-500 text-sm font-mono">
                    No traces yet
                </div>
                <p className="text-slate-600 text-xs mt-1">
                    Run a chat to see trace data
                </p>
            </div>
        );
    }

    return (
        <div className={`space-y-2 ${className}`}>
            {traces.map(trace => (
                <button
                    key={trace.runId}
                    onClick={() => onSelectTrace(trace.runId)}
                    className={`
                        w-full p-3 rounded-lg text-left
                        border transition-all duration-150
                        ${selectedTraceId === trace.runId
                            ? 'bg-teal-900/20 border-teal-700/50'
                            : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'}
                    `}
                >
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <StatusDot
                                status={trace.status === 'running' ? 'running' : trace.status === 'error' || trace.status === 'budget_exceeded' ? 'error' : 'complete'}
                                size="sm"
                            />
                            <div className="min-w-0">
                                <div className="text-xs font-mono text-slate-300 truncate">
                                    {trace.runId.slice(0, 8)}
                                </div>
                                <div className="text-xs text-slate-500">
                                    {formatDate(trace.startedAt)}
                                </div>
                            </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                            <Badge variant={statusVariant(trace.status)}>
                                {trace.status}
                            </Badge>
                            <div className="text-xs text-slate-500 font-mono mt-1">
                                {formatDuration(trace.duration)}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 font-mono">
                        <span>{trace.totalOps} ops</span>
                        {trace.totalOps > 0 && (
                            <>
                                <span>|</span>
                                <span>{formatDuration(trace.duration / trace.totalOps)}/op</span>
                            </>
                        )}
                    </div>
                </button>
            ))}

            {/* Load more */}
            {hasMore && onLoadMore && (
                <button
                    onClick={onLoadMore}
                    className="w-full p-2 text-xs text-slate-500 hover:text-slate-300 font-mono uppercase tracking-wide border border-dashed border-slate-700 rounded hover:border-slate-600 transition-colors"
                >
                    Load more
                </button>
            )}
        </div>
    );
};
