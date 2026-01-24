/**
 * TraceViewer Component
 * 
 * Main trace inspector with split view (list + detail).
 */

'use client';

import React, { useState, useEffect } from 'react';
import type { TraceResponse, TraceSummary } from '@/lib/api/types';
import { Panel, Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { TraceList } from './TraceList';
import { TraceDetail } from './TraceDetail';
import { OperationPanel } from './OperationPanel';

interface TraceViewerProps {
    sessionId: string | null;
    traces: TraceSummary[];
    selectedTrace: TraceResponse | null;
    isLoading: boolean;
    hasMore: boolean;
    onSelectTrace: (runId: string) => void;
    onClearSelection: () => void;
    onLoadMore: () => void;
    onRefresh: () => void;
    className?: string;
}

export const TraceViewer: React.FC<TraceViewerProps> = ({
    sessionId,
    traces,
    selectedTrace,
    isLoading,
    hasMore,
    onSelectTrace,
    onClearSelection,
    onLoadMore,
    onRefresh,
    className = '',
}) => {
    const [showDetail, setShowDetail] = useState(false);

    // Sync detail view with selection
    useEffect(() => {
        setShowDetail(!!selectedTrace);
    }, [selectedTrace]);

    return (
        <div className={`h-full flex flex-col ${className}`}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50 bg-slate-900/80">
                <div>
                    <h2 className="text-sm font-medium text-slate-200 uppercase tracking-wide">
                        Trace Inspector
                    </h2>
                    <p className="text-xs text-slate-500 font-mono">
                        {traces.length} runs recorded
                    </p>
                </div>
                <Button variant="ghost" size="sm" onClick={onRefresh}>
                    Refresh
                </Button>
            </div>

            {/* Content */}
            <div className="flex-1 flex overflow-hidden">
                {/* Trace list */}
                <div className={`
                    ${showDetail ? 'hidden lg:block lg:w-80' : 'flex-1'}
                    border-r border-slate-700/50 overflow-y-auto
                `}>
                    <div className="p-3">
                        <TraceList
                            traces={traces}
                            selectedTraceId={selectedTrace?.runId}
                            onSelectTrace={onSelectTrace}
                            isLoading={isLoading}
                            hasMore={hasMore}
                            onLoadMore={onLoadMore}
                        />
                    </div>
                </div>

                {/* Trace detail */}
                {selectedTrace && (
                    <div className={`
                        ${!showDetail ? 'lg:hidden' : ''}
                        flex-1 overflow-y-auto
                    `}>
                        <div className="p-3">
                            <TraceDetail
                                trace={selectedTrace}
                                onBack={() => {
                                    setShowDetail(false);
                                    onClearSelection();
                                }}
                            />

                            {/* Operations */}
                            <Card className="mt-4">
                                <div className="p-3 border-b border-slate-700/50">
                                    <h3 className="text-sm font-medium text-slate-200 uppercase tracking-wide">
                                        Operations
                                    </h3>
                                </div>
                                <div className="p-3">
                                    <OperationPanel
                                        operations={selectedTrace.operations.map(op => ({
                                            type: op.type,
                                            params: op.params as Record<string, string | number | boolean | undefined>,
                                            timestamp: op.timestamp,
                                            budgetUsed: {
                                                subcalls: 0,
                                                inputChars: 0,
                                                outputChars: 0,
                                            },
                                            durationMs: op.durationMs,
                                            result: op.result,
                                        }))}
                                    />
                                </div>
                            </Card>
                        </div>
                    </div>
                )}
            </div>

            {/* Mobile toggle */}
            {!selectedTrace && (
                <div className="lg:hidden p-3 border-t border-slate-700/50">
                    <div className="text-center text-slate-500 text-xs font-mono">
                        Select a trace to view details
                    </div>
                </div>
            )}
        </div>
    );
};

// ============================================================================
// Compact Trace Viewer (for sidebar)
// ============================================================================

interface CompactTraceViewerProps {
    traces: TraceSummary[];
    onSelectTrace: (runId: string) => void;
    className?: string;
}

export const CompactTraceViewer: React.FC<CompactTraceViewerProps> = ({
    traces,
    onSelectTrace,
    className = '',
}) => {
    const recentTraces = traces.slice(0, 5);

    return (
        <div className={`space-y-2 ${className}`}>
            <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 uppercase tracking-wide">Recent Runs</span>
                <span className="text-slate-600 font-mono">{traces.length}</span>
            </div>
            {recentTraces.map(trace => (
                <button
                    key={trace.runId}
                    onClick={() => onSelectTrace(trace.runId)}
                    className="w-full p-2 bg-slate-800/50 rounded border border-slate-700/50 hover:bg-slate-800 transition-colors text-left"
                >
                    <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-slate-300">
                            {trace.runId.slice(0, 6)}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">
                            {trace.status}
                        </span>
                    </div>
                </button>
            ))}
        </div>
    );
};
