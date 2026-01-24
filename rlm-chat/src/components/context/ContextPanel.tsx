/**
 * ContextPanel Component
 * 
 * Context management container with stats, upload, and compaction controls.
 */

'use client';

import React from 'react';
import type { ContextStatsResponse } from '@/lib/api/types';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ContextStats } from './ContextStats';
import { FileUpload } from './FileUpload';

interface ContextPanelProps {
    sessionId: string | null;
    stats: ContextStatsResponse | null;
    isLoading: boolean;
    onBatchUpload: (files: Array<{ source: string, text: string }>, onProgress?: (completed: number, total: number) => void) => Promise<number>;
    onCompact: (force?: boolean) => Promise<boolean>;
    onRefreshStats: () => void;
    isUploading?: boolean;
    isCompacting?: boolean;
    className?: string;
}

export const ContextPanel: React.FC<ContextPanelProps> = ({
    sessionId,
    stats,
    isLoading,
    onBatchUpload,
    onCompact,
    onRefreshStats,
    isUploading = false,
    isCompacting = false,
    className = '',
}) => {
    const handleCompact = async () => {
        await onCompact(false);
    };

    const handleForceCompact = async () => {
        await onCompact(true);
    };

    return (
        <div className={`space-y-4 ${className}`}>
            {/* Header */}
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium text-slate-200 uppercase tracking-wide">
                    Context Management
                </h2>
                <Button variant="ghost" size="sm" onClick={onRefreshStats}>
                    Refresh
                </Button>
            </div>

            {/* Stats */}
            <ContextStats stats={stats} isLoading={isLoading} />

            {/* File Upload */}
            <Card>
                <CardHeader
                    title="Upload Document"
                    subtitle="Add context from text/code files (folders supported)"
                />
                <FileUpload
                    onBatchUpload={onBatchUpload}
                    isUploading={isUploading || !sessionId}
                />
            </Card>

            {/* Compaction */}
            <Card>
                <CardHeader
                    title="Context Compaction"
                    subtitle="Optimize context storage"
                />
                <div className="space-y-3">
                    <p className="text-sm text-slate-400">
                        Compaction generates summaries of older turns to reduce context size
                        while preserving important information.
                    </p>

                    {stats && stats.totalChars > 50000 && (
                        <Badge variant="warning">
                            Compaction Recommended
                        </Badge>
                    )}

                    <div className="flex gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={handleCompact}
                            disabled={isCompacting || !sessionId}
                            loading={isCompacting}
                        >
                            Auto Compact
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleForceCompact}
                            disabled={isCompacting || !sessionId}
                        >
                            Force Compact
                        </Button>
                    </div>
                </div>
            </Card>

            {/* Quick actions */}
            <Card padding="sm">
                <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 uppercase tracking-wide">
                        Session ID
                    </span>
                    <span className="font-mono text-slate-400">
                        {sessionId ? sessionId.slice(0, 8) + '...' : 'Not initialized'}
                    </span>
                </div>
            </Card>
        </div>
    );
};

// ============================================================================
// Compact Context Panel (for sidebar)
// ============================================================================

interface CompactContextPanelProps {
    stats: ContextStatsResponse | null;
    onRefresh: () => void;
    onCompact: () => void;
    className?: string;
}

export const CompactContextPanel: React.FC<CompactContextPanelProps> = ({
    stats,
    onRefresh,
    onCompact,
    className = '',
}) => {
    if (!stats) {
        return (
            <div className={`p-3 bg-slate-800/50 rounded border border-slate-700/50 ${className}`}>
                <span className="text-xs text-slate-500 font-mono">No context</span>
            </div>
        );
    }

    const totalEntries = Object.values(stats.countsByType).reduce((sum, count) => sum + count, 0);

    return (
        <div className={`space-y-2 ${className}`}>
            <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 uppercase tracking-wide">Context</span>
                <button onClick={onRefresh} className="text-teal-400 hover:text-teal-300">
                    ↻
                </button>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-slate-300">{totalEntries} entries</span>
                <span className="text-slate-600">|</span>
                <span className="text-slate-300">{(stats.totalChars / 1000).toFixed(1)}K chars</span>
            </div>
            {stats.totalChars > 50000 && (
                <button
                    onClick={onCompact}
                    className="text-xs text-amber-400 hover:text-amber-300 font-mono uppercase"
                >
                    Compact →
                </button>
            )}
        </div>
    );
};
