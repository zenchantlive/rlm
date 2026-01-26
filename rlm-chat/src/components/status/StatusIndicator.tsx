/**
 * StatusIndicator Component
 * 
 * Main status display showing current run state, budget, and operations.
 * Integrates BudgetDisplay and OperationFeed for real-time monitoring.
 */

'use client';

import React from 'react';
import type { BudgetProgress, OperationState } from '@/lib/api/frontend-types';
import type { RunTrace } from '@/lib/api/types';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { StatusDot } from '../ui/Badge';
import { BudgetDisplay } from './BudgetDisplay';
import { OperationFeed } from './OperationFeed';

interface StatusIndicatorProps {
    status: RunTrace['status'] | 'idle';
    budget: BudgetProgress | null;
    operations: OperationState[];
    isProcessing: boolean;
    onCancel?: () => void;
    className?: string;
}

const statusConfig = {
    idle: {
        label: 'IDLE',
        variant: 'neutral' as const,
        description: 'Ready for input',
    },
    running: {
        label: 'RUNNING',
        variant: 'warning' as const,
        description: 'Processing request...',
    },
    complete: {
        label: 'COMPLETE',
        variant: 'success' as const,
        description: 'Request finished successfully',
    },
    error: {
        label: 'ERROR',
        variant: 'error' as const,
        description: 'Request failed',
    },
    canceled: {
        label: 'CANCELED',
        variant: 'neutral' as const,
        description: 'Request was canceled',
    },
    budget_exceeded: {
        label: 'LIMIT EXCEEDED',
        variant: 'error' as const,
        description: 'Budget limits reached',
    },
    awaiting_approval: {
        label: 'PLAN PENDING',
        variant: 'info' as const,
        description: 'Waiting for your review',
    },
};

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
    status,
    budget,
    operations,
    isProcessing,
    onCancel,
    className = '',
}) => {
    const config = statusConfig[status] || statusConfig.idle;

    return (
        <Card className={className}>
            <CardHeader
                title={
                    <div className="flex items-center gap-2">
                        <StatusDot status={status === 'running' ? 'running' : status === 'idle' ? 'idle' : 'complete'} />
                        <span>{config.label}</span>
                    </div>
                }
                subtitle={config.description}
                action={
                    isProcessing && onCancel && (
                        <Button
                            variant="danger"
                            size="sm"
                            onClick={onCancel}
                        >
                            Cancel
                        </Button>
                    )
                }
            />

            <div className="space-y-4 mt-4">
                {/* Budget Display */}
                <BudgetDisplay budget={budget} />

                {/* Operations Feed */}
                <OperationFeed
                    operations={operations}
                    maxVisible={8}
                />

                {/* Quick Stats */}
                {operations.length > 0 && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                        <span className="text-xs text-slate-500 uppercase tracking-wide">
                            Total Operations
                        </span>
                        <span className="font-mono text-sm text-slate-300">
                            {operations.length}
                        </span>
                    </div>
                )}
            </div>
        </Card>
    );
};

// ============================================================================
// Compact Status Bar
// ============================================================================

interface StatusBarProps {
    status: RunTrace['status'] | 'idle';
    iterations: { used: number; max: number };
    subcalls: { used: number; max: number };
    operationCount: number;
    className?: string;
}

export const StatusBar: React.FC<StatusBarProps> = ({
    status,
    iterations,
    subcalls,
    operationCount,
    className = '',
}) => {
    const config = statusConfig[status] || statusConfig.idle;

    return (
        <div className={`
            flex items-center gap-4 px-3 py-2
            bg-slate-900/80 border border-slate-700/50
            rounded-lg backdrop-blur-sm
            text-xs font-mono
            ${className}
        `}>
            {/* Status */}
            <div className="flex items-center gap-2">
                <StatusDot status={status === 'running' ? 'running' : status === 'idle' ? 'idle' : 'complete'} />
                <span className={`
                    uppercase tracking-wide
                    ${status === 'running' ? 'text-amber-400' : ''}
                    ${status === 'error' || status === 'budget_exceeded' ? 'text-red-400' : ''}
                    ${status === 'complete' ? 'text-emerald-400' : ''}
                `}>
                    {config.label}
                </span>
            </div>

            {/* Divider */}
            <div className="h-4 w-px bg-slate-700" />

            {/* Budget */}
            <div className="flex items-center gap-2">
                <span className="text-slate-500 uppercase">Iter:</span>
                <span className={iterations.used >= iterations.max ? 'text-red-400' : 'text-slate-300'}>
                    {iterations.used}/{iterations.max}
                </span>
            </div>

            <div className="flex items-center gap-2">
                <span className="text-slate-500 uppercase">Sub:</span>
                <span className={subcalls.used >= subcalls.max ? 'text-red-400' : 'text-slate-300'}>
                    {subcalls.used}/{subcalls.max}
                </span>
            </div>

            {/* Divider */}
            <div className="h-4 w-px bg-slate-700" />

            {/* Operations */}
            <div className="flex items-center gap-2">
                <span className="text-slate-500 uppercase">Ops:</span>
                <span className="text-slate-300">
                    {operationCount}
                </span>
            </div>
        </div>
    );
};
