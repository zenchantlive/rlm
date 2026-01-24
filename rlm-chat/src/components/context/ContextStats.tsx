/**
 * ContextStats Component
 * 
 * Context statistics display showing entry counts, character count, and metadata.
 */

'use client';

import React from 'react';
import type { ContextStatsResponse } from '@/lib/api/types';
import { Card, CardHeader, Grid } from '../ui/Card';
import { TechLabel, Badge } from '../ui/Badge';

interface ContextStatsProps {
    stats: ContextStatsResponse | null;
    isLoading?: boolean;
    className?: string;
}

const formatNumber = (num: number): string => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
};

const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const EntryTypeBadge: React.FC<{ type: string; count: number }> = ({ type, count }) => {
    const typeConfig: Record<string, { label: string; color: 'teal' | 'amber' | 'emerald' | 'slate' }> = {
        doc_chunk: { label: 'Docs', color: 'teal' },
        turn_user: { label: 'User', color: 'amber' },
        turn_assistant: { label: 'Assistant', color: 'emerald' },
        summary: { label: 'Summary', color: 'slate' },
        index_v1: { label: 'Index', color: 'slate' },
        system_meta: { label: 'Meta', color: 'slate' },
    };

    const config = typeConfig[type] || { label: type, color: 'slate' as const };

    return (
        <div className="flex items-center justify-between p-2 bg-slate-800/50 rounded border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wide">{config.label}</span>
            <span className="font-mono text-sm text-slate-200">{count.toLocaleString()}</span>
        </div>
    );
};

export const ContextStats: React.FC<ContextStatsProps> = ({
    stats,
    isLoading = false,
    className = '',
}) => {
    if (isLoading) {
        return (
            <Card className={className}>
                <CardHeader title="Context Statistics" subtitle="Loading..." />
                <div className="space-y-4 animate-pulse">
                    <div className="h-8 bg-slate-800 rounded" />
                    <div className="h-8 bg-slate-800 rounded" />
                    <div className="h-8 bg-slate-800 rounded" />
                </div>
            </Card>
        );
    }

    if (!stats) {
        return (
            <Card className={className}>
                <CardHeader title="Context Statistics" subtitle="No data" />
                <div className="text-center py-8 text-slate-500">
                    <span className="font-mono text-sm">No context data available</span>
                </div>
            </Card>
        );
    }

    const totalEntries = Object.values(stats.countsByType).reduce((sum, count) => sum + count, 0);

    return (
        <Card className={className}>
            <CardHeader
                title="Context Statistics"
                subtitle={`${totalEntries} total entries`}
            />

            <div className="space-y-4">
                {/* Main stats */}
                <Grid columns={2} gap="md">
                    <div className="p-3 bg-slate-800/50 rounded border border-slate-700/50">
                        <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                            Characters
                        </div>
                        <div className="font-mono text-lg text-slate-200">
                            {formatNumber(stats.totalChars)}
                        </div>
                    </div>
                    <div className="p-3 bg-slate-800/50 rounded border border-slate-700/50">
                        <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                            Total Entries
                        </div>
                        <div className="font-mono text-lg text-slate-200">
                            {formatNumber(totalEntries)}
                        </div>
                    </div>
                </Grid>

                {/* Newest turn indicator */}
                {stats.newestTurnId !== undefined && (
                    <div className="flex items-center justify-between p-2 bg-teal-900/10 rounded border border-teal-700/30">
                        <span className="text-xs text-slate-500 uppercase tracking-wide">
                            Latest Turn
                        </span>
                        <Badge variant="info">#{stats.newestTurnId}</Badge>
                    </div>
                )}

                {/* Entry breakdown */}
                <div className="space-y-2">
                    <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">
                        Entry Types
                    </div>
                    {Object.entries(stats.countsByType)
                        .filter(([_, count]) => count > 0)
                        .sort((a, b) => b[1] - a[1])
                        .map(([type, count]) => (
                            <EntryTypeBadge key={type} type={type} count={count} />
                        ))}
                </div>
            </div>
        </Card>
    );
};

// ============================================================================
// Compact Stats Display
// ============================================================================

interface CompactStatsProps {
    stats: ContextStatsResponse | null;
    className?: string;
}

export const CompactStats: React.FC<CompactStatsProps> = ({
    stats,
    className = '',
}) => {
    if (!stats) {
        return <span className="text-xs text-slate-500 font-mono">No data</span>;
    }

    const totalEntries = Object.values(stats.countsByType).reduce((sum, count) => sum + count, 0);

    return (
        <div className={`flex items-center gap-3 text-xs font-mono ${className}`}>
            <span className="text-slate-500">Entries:</span>
            <span className="text-slate-300">{totalEntries.toLocaleString()}</span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-500">Chars:</span>
            <span className="text-slate-300">{formatNumber(stats.totalChars)}</span>
            {stats.newestTurnId !== undefined && (
                <>
                    <span className="text-slate-600">|</span>
                    <span className="text-slate-500">Turn:</span>
                    <span className="text-teal-400">#{stats.newestTurnId}</span>
                </>
            )}
        </div>
    );
};
