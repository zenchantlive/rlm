/**
 * TraceDetail Component
 * 
 * Single trace detail view with operations, budget, and final answer.
 */

'use client';

import React from 'react';
import type { TraceResponse } from '@/lib/api/types';
import { Card, CardHeader, CardContent, Grid } from '../ui/Card';
import { Badge, TechLabel } from '../ui/Badge';
import { OperationPanel } from './OperationPanel';

interface TraceDetailProps {
    trace: TraceResponse | null;
    isLoading?: boolean;
    onBack?: () => void;
    className?: string;
}

const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
};

const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
};

const statusVariant = (status: TraceResponse['status']): 'success' | 'warning' | 'error' | 'neutral' => {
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

export const TraceDetail: React.FC<TraceDetailProps> = ({
    trace,
    isLoading = false,
    onBack,
    className = '',
}) => {
    if (isLoading) {
        return (
            <Card className={className}>
                <CardHeader title="Loading trace..." subtitle="Please wait" />
                <div className="space-y-4 animate-pulse">
                    <div className="h-20 bg-slate-800 rounded" />
                    <div className="h-40 bg-slate-800 rounded" />
                </div>
            </Card>
        );
    }

    if (!trace) {
        return (
            <Card className={className}>
                <CardHeader title="No Trace Selected" subtitle="Select a trace to view details" />
            </Card>
        );
    }

    return (
        <div className={`space-y-4 ${className}`}>
            {/* Header */}
            <Card>
                <CardHeader
                    title={
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-sm text-slate-200">
                                {trace.runId.slice(0, 8)}
                            </span>
                            <Badge variant={statusVariant(trace.status)}>
                                {trace.status}
                            </Badge>
                        </div>
                    }
                    subtitle={`Started: ${formatDate(trace.startedAt)}`}
                    action={onBack && (
                        <button
                            onClick={onBack}
                            className="text-xs text-slate-500 hover:text-slate-300 font-mono uppercase"
                        >
                            ← Back
                        </button>
                    )}
                />

                <CardContent>
                    <Grid columns={2} gap="md">
                        <TechLabel label="Duration" value={formatDuration(trace.endedAt ? new Date(trace.endedAt).getTime() - new Date(trace.startedAt).getTime() : 0)} />
                        <TechLabel label="Operations" value={trace.operations.length} />
                        <TechLabel label="Root Model" value={trace.modelConfig.rootModel} />
                        <TechLabel label="Sub Model" value={trace.modelConfig.subModel} />
                    </Grid>

                    {/* Query preview */}
                    <div className="mt-4 p-3 bg-slate-800/50 rounded border border-slate-700/50">
                        <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                            Query
                        </div>
                        <div className="font-mono text-sm text-slate-300 line-clamp-2">
                            {trace.query}
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Budget */}
            <Card>
                <CardHeader title="Budget Usage" subtitle="Resource consumption" />
                <CardContent>
                    <Grid columns={3} gap="md">
                        <div className="text-center p-2 bg-slate-800/50 rounded">
                            <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                                Iterations
                            </div>
                            <div className="font-mono text-lg text-slate-200">
                                {trace.budget.usedIterations}/{trace.budget.maxIterations}
                            </div>
                            <div className="h-1 bg-slate-700 rounded mt-1 overflow-hidden">
                                <div
                                    className="h-full bg-teal-500"
                                    style={{ width: `${(trace.budget.usedIterations / trace.budget.maxIterations) * 100}%` }}
                                />
                            </div>
                        </div>
                        <div className="text-center p-2 bg-slate-800/50 rounded">
                            <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                                Subcalls
                            </div>
                            <div className="font-mono text-lg text-slate-200">
                                {trace.budget.usedSubcalls}/{trace.budget.maxSubcalls}
                            </div>
                            <div className="h-1 bg-slate-700 rounded mt-1 overflow-hidden">
                                <div
                                    className="h-full bg-amber-500"
                                    style={{ width: `${(trace.budget.usedSubcalls / trace.budget.maxSubcalls) * 100}%` }}
                                />
                            </div>
                        </div>
                        <div className="text-center p-2 bg-slate-800/50 rounded">
                            <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                                Runtime
                            </div>
                            <div className="font-mono text-lg text-slate-200">
                                {formatDuration(trace.endedAt ? new Date(trace.endedAt).getTime() - new Date(trace.startedAt).getTime() : 0)}
                            </div>
                        </div>
                    </Grid>
                </CardContent>
            </Card>

            {/* Operations */}
            {trace.operations.length > 0 && (
                <Card>
                    <CardHeader title="Operations" subtitle={`${trace.operations.length} operations executed`} />
                    <CardContent>
                        <OperationPanel
                            operations={trace.operations.map(op => ({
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
                    </CardContent>
                </Card>
            )}

            {/* Final Answer */}
            {trace.finalAnswer && (
                <Card>
                    <CardHeader title="Final Answer" subtitle="Generated response" />
                    <CardContent>
                        <div className="p-3 bg-slate-800/30 rounded border border-slate-700/50 font-mono text-sm text-slate-300 whitespace-pre-wrap">
                            {trace.finalAnswer}
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
};
