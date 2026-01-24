/**
 * OperationPanel Component
 * 
 * Operation detail display with expandable params and results.
 */

'use client';

import React, { useState } from 'react';
import type { RLMOperation } from '@/lib/engine/types';
import { Badge } from '../ui/Badge';

interface OperationPanelProps {
    operations: RLMOperation[];
    className?: string;
}

const formatDuration = (ms?: number): string => {
    if (!ms) return '--';
    if (ms < 1) return `${(ms * 1000).toFixed(0)}μs`;
    if (ms < 1000) return `${ms.toFixed(1)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
};

const formatTimestamp = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        fractionalSecondDigits: 3,
    });
};

const OperationItem: React.FC<{ operation: RLMOperation }> = ({ operation }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const isCached = operation.budgetUsed.subcalls === 0;

    return (
        <div className="border border-slate-700/50 rounded-lg overflow-hidden">
            {/* Header */}
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center gap-3 p-3 bg-slate-800/30 hover:bg-slate-800/50 transition-colors text-left"
            >
                <div className={`
                    w-2 h-2 rounded-full flex-shrink-0
                    ${operation.durationMs ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}
                `} />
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
                        {operation.durationMs && (
                            <>
                                <span>|</span>
                                <span>Duration: {formatDuration(operation.durationMs)}</span>
                            </>
                        )}
                    </div>
                </div>
                <div className={`
                    flex-shrink-0 transition-transform duration-150
                    ${isExpanded ? 'rotate-180' : ''}
                `}>
                    <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </div>
            </button>

            {/* Expanded content */}
            {isExpanded && (
                <div className="p-3 bg-slate-900/50 space-y-3 border-t border-slate-700/50">
                    {/* Parameters */}
                    {Object.keys(operation.params).length > 0 && (
                        <div>
                            <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                                Parameters
                            </div>
                            <pre className="p-2 bg-slate-800 rounded border border-slate-700/50 overflow-x-auto">
                                <code className="text-xs font-mono text-slate-300">
                                    {JSON.stringify(operation.params, null, 2)}
                                </code>
                            </pre>
                        </div>
                    )}

                    {/* Result */}
                    {operation.result !== undefined && (
                        <div>
                            <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                                Result
                            </div>
                            <pre className="p-2 bg-slate-800 rounded border border-slate-700/50 overflow-x-auto">
                                <code className="text-xs font-mono text-slate-300">
                                    {JSON.stringify(operation.result, null, 2)}
                                </code>
                            </pre>
                        </div>
                    )}

                    {/* Budget used */}
                    <div className="flex items-center gap-4 text-xs font-mono">
                        {operation.budgetUsed.subcalls !== undefined && (
                            <span className="text-slate-500">
                                Subcalls: <span className="text-slate-300">{operation.budgetUsed.subcalls}</span>
                            </span>
                        )}
                        {operation.budgetUsed.inputChars !== undefined && (
                            <span className="text-slate-500">
                                Input: <span className="text-slate-300">{operation.budgetUsed.inputChars.toLocaleString()} chars</span>
                            </span>
                        )}
                        {operation.budgetUsed.outputChars !== undefined && (
                            <span className="text-slate-500">
                                Output: <span className="text-slate-300">{operation.budgetUsed.outputChars.toLocaleString()} chars</span>
                            </span>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export const OperationPanel: React.FC<OperationPanelProps> = ({
    operations,
    className = '',
}) => {
    if (operations.length === 0) {
        return (
            <div className={`text-center py-8 text-slate-500 ${className}`}>
                <span className="font-mono text-sm">No operations recorded</span>
            </div>
        );
    }

    return (
        <div className={`space-y-2 ${className}`}>
            {operations.map((op, idx) => (
                <OperationItem key={idx} operation={op} />
            ))}
        </div>
    );
};
