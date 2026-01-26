/**
 * Card Component
 * 
 * Container with scientific/technical styling.
 * Supports header, content, and footer sections.
 */

'use client';

import React from 'react';

interface CardProps {
    children: React.ReactNode;
    className?: string;
    padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingStyles = {
    none: '',
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-6',
};

const baseStyles = [
    'bg-slate-900/50 border border-slate-700/50',
    'rounded-lg backdrop-blur-sm',
    'transition-all duration-150',
].join(' ');

export const Card: React.FC<CardProps> = ({
    children,
    className = '',
    padding = 'md',
}) => {
    return (
        <div className={`${baseStyles} ${paddingStyles[padding]} ${className}`}>
            {children}
        </div>
    );
};

// ============================================================================
// Card Header
// ============================================================================

interface CardHeaderProps {
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({
    title,
    subtitle,
    action,
    className = '',
}) => {
    return (
        <div className={`flex items-start justify-between gap-4 mb-4 ${className}`}>
            <div>
                <h3 className="text-sm font-medium text-slate-200 uppercase tracking-wide font-mono">
                    {title}
                </h3>
                {subtitle && (
                    <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
                )}
            </div>
            {action && <div>{action}</div>}
        </div>
    );
};

// ============================================================================
// Card Content
// ============================================================================

interface CardContentProps {
    children: React.ReactNode;
    className?: string;
    padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const CardContent: React.FC<CardContentProps> = ({
    children,
    className = '',
    padding = 'none',
}) => {
    return <div className={`${paddingStyles[padding]} ${className}`}>{children}</div>;
};

// ============================================================================
// Card Footer
// ============================================================================

interface CardFooterProps {
    children: React.ReactNode;
    className?: string;
}

export const CardFooter: React.FC<CardFooterProps> = ({
    children,
    className = '',
}) => {
    return (
        <div className={`flex items-center justify-end gap-3 mt-4 pt-4 border-t border-slate-700/50 ${className}`}>
            {children}
        </div>
    );
};

// ============================================================================
// Panel Component (full height variant)
// ============================================================================

interface PanelProps {
    title?: string;
    children: React.ReactNode;
    className?: string;
    action?: React.ReactNode;
}

export const Panel: React.FC<PanelProps> = ({
    title,
    children,
    className = '',
    action,
}) => {
    return (
        <div className={`flex flex-col h-full ${className}`}>
            {title && (
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
                    <h2 className="text-sm font-medium text-slate-300 uppercase tracking-wide font-mono">
                        {title}
                    </h2>
                    {action}
                </div>
            )}
            <div className="flex-1 overflow-auto p-4">
                {children}
            </div>
        </div>
    );
};

// ============================================================================
// Grid Layout Component
// ============================================================================

interface GridProps {
    children: React.ReactNode;
    columns?: number;
    gap?: 'sm' | 'md' | 'lg';
    className?: string;
}

const gapStyles = {
    sm: 'gap-2',
    md: 'gap-4',
    lg: 'gap-6',
};

export const Grid: React.FC<GridProps> = ({
    children,
    columns = 2,
    gap = 'md',
    className = '',
}) => {
    const gridCols = {
        1: 'grid-cols-1',
        2: 'grid-cols-1 sm:grid-cols-2',
        3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
        4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
    };

    return (
        <div className={`grid ${gridCols[columns as keyof typeof gridCols]} ${gapStyles[gap]} ${className}`}>
            {children}
        </div>
    );
};
