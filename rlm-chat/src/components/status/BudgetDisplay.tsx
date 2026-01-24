/**
 * BudgetDisplay Component
 * 
 * Visual budget consumption display with progress bars.
 * Shows iterations, subcalls, and runtime usage.
 */

'use client';

import React from 'react';
import type { BudgetProgress } from '@/lib/api/frontend-types';
import { TechLabel } from '../ui/Badge';

interface BudgetDisplayProps {
    budget: BudgetProgress | null;
    className?: string;
}

const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
};

const ProgressBar: React.FC<{
    label: string;
    used: number;
    max: number;
    percentage: number;
    color: 'green' | 'yellow' | 'red';
    formatValue: (val: number) => string;
}> = ({ label, used, max, percentage, color, formatValue }) => {
    const colors = {
        green: 'bg-emerald-500',
        yellow: 'bg-amber-500',
        red: 'bg-red-500',
    };

    const getStatusColor = (p: number): 'green' | 'yellow' | 'red' => {
        if (p >= 90) return 'red';
        if (p >= 70) return 'yellow';
        return 'green';
    };

    const statusColor = getStatusColor(percentage);

    return (
        <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 uppercase tracking-wide">{label}</span>
                <span className="font-mono text-slate-300">
                    {formatValue(used)} / {formatValue(max)}
                </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                <div
                    className={`h-full ${colors[statusColor]} transition-all duration-300`}
                    style={{ width: `${Math.min(percentage, 100)}%` }}
                />
            </div>
            <div className="flex justify-between text-xs">
                <span className="font-mono text-slate-500">{percentage.toFixed(1)}%</span>
                <span className={`font-mono ${
                    statusColor === 'red' ? 'text-red-400' :
                    statusColor === 'yellow' ? 'text-amber-400' :
                    'text-emerald-400'
                }`}>
                    {statusColor === 'red' ? 'CRITICAL' :
                     statusColor === 'yellow' ? 'WARNING' :
                     'OK'}
                </span>
            </div>
        </div>
    );
};

export const BudgetDisplay: React.FC<BudgetDisplayProps> = ({
    budget,
    className = '',
}) => {
    if (!budget) {
        return (
            <div className={`space-y-3 ${className}`}>
                <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">
                    Budget Utilization
                </div>
                <div className="animate-pulse space-y-3">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-8 bg-slate-800 rounded" />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className={`space-y-4 ${className}`}>
            <div className="flex items-center gap-2 mb-2">
                <div className="h-px flex-1 bg-slate-700" />
                <span className="text-xs text-slate-500 uppercase tracking-wide font-mono">
                    Budget Utilization
                </span>
                <div className="h-px flex-1 bg-slate-700" />
            </div>

            <ProgressBar
                label="Iterations"
                used={budget.iterations.used}
                max={budget.iterations.max}
                percentage={budget.iterations.percentage}
                color={getStatusColor(budget.iterations.percentage)}
                formatValue={(v) => v.toString()}
            />

            <ProgressBar
                label="Subcalls"
                used={budget.subcalls.used}
                max={budget.subcalls.max}
                percentage={budget.subcalls.percentage}
                color={getStatusColor(budget.subcalls.percentage)}
                formatValue={(v) => v.toString()}
            />

            <ProgressBar
                label="Runtime"
                used={budget.runtime.usedMs}
                max={budget.runtime.maxMs}
                percentage={budget.runtime.percentage}
                color={getStatusColor(budget.runtime.percentage)}
                formatValue={formatDuration}
            />
        </div>
    );
};

function getStatusColor(percentage: number): 'green' | 'yellow' | 'red' {
    if (percentage >= 90) return 'red';
    if (percentage >= 70) return 'yellow';
    return 'green';
}

// ============================================================================
// Compact Budget Summary
// ============================================================================

interface BudgetSummaryProps {
    iterations: { used: number; max: number };
    subcalls: { used: number; max: number };
    className?: string;
}

export const BudgetSummary: React.FC<BudgetSummaryProps> = ({
    iterations,
    subcalls,
    className = '',
}) => {
    return (
        <div className={`flex items-center gap-4 text-xs font-mono ${className}`}>
            <span className="text-slate-500 uppercase tracking-wide">
                ITER: <span className={iterations.used >= iterations.max ? 'text-red-400' : 'text-slate-300'}>
                    {iterations.used}/{iterations.max}
                </span>
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-500 uppercase tracking-wide">
                SUB: <span className={subcalls.used >= subcalls.max ? 'text-red-400' : 'text-slate-300'}>
                    {subcalls.used}/{subcalls.max}
                </span>
            </span>
        </div>
    );
};
