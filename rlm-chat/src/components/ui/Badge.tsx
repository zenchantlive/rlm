/**
 * Badge Component
 * 
 * Status badges with scientific/technical aesthetic.
 * Supports variants: success, warning, error, info.
 */

'use client';

import React from 'react';

interface BadgeProps {
    variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
    children: React.ReactNode;
    className?: string;
    pulse?: boolean;
}

const variantStyles = {
    success: [
        'bg-emerald-900/30 text-emerald-400 border-emerald-700',
        'shadow-sm shadow-emerald-900/20',
    ].join(' '),
    warning: [
        'bg-amber-900/30 text-amber-400 border-amber-700',
        'shadow-sm shadow-amber-900/20',
    ].join(' '),
    error: [
        'bg-red-900/30 text-red-400 border-red-700',
        'shadow-sm shadow-red-900/20',
    ].join(' '),
    info: [
        'bg-teal-900/30 text-teal-400 border-teal-700',
        'shadow-sm shadow-teal-900/20',
    ].join(' '),
    neutral: [
        'bg-slate-800 text-slate-400 border-slate-700',
    ].join(' '),
};

const baseStyles = [
    'inline-flex items-center gap-1.5',
    'px-2.5 py-0.5',
    'text-xs font-medium font-mono uppercase tracking-wide',
    'rounded-full border',
    'transition-all duration-150',
].join(' ');

export const Badge: React.FC<BadgeProps> = ({
    variant = 'neutral',
    children,
    className = '',
    pulse = false,
}) => {
    return (
        <span className={`${baseStyles} ${variantStyles[variant]} ${className}`}>
            {pulse && (
                <span className="relative flex h-2 w-2">
                    <span
                        className={`
                            animate-ping absolute inline-flex h-full w-full rounded-full opacity-75
                            ${variant === 'success' ? 'bg-emerald-400' : ''}
                            ${variant === 'warning' ? 'bg-amber-400' : ''}
                            ${variant === 'error' ? 'bg-red-400' : ''}
                            ${variant === 'info' ? 'bg-teal-400' : ''}
                            ${variant === 'neutral' ? 'bg-slate-400' : ''}
                        `}
                    />
                    <span
                        className={`
                            relative inline-flex rounded-full h-2 w-2
                            ${variant === 'success' ? 'bg-emerald-500' : ''}
                            ${variant === 'warning' ? 'bg-amber-500' : ''}
                            ${variant === 'error' ? 'bg-red-500' : ''}
                            ${variant === 'info' ? 'bg-teal-500' : ''}
                            ${variant === 'neutral' ? 'bg-slate-500' : ''}
                        `}
                    />
                </span>
            )}
            <span>{children}</span>
        </span>
    );
};

// ============================================================================
// Status Indicator Component
// ============================================================================

interface StatusDotProps {
    status: 'running' | 'complete' | 'error' | 'idle';
    size?: 'sm' | 'md' | 'lg';
}

const statusColors = {
    running: 'bg-amber-400',
    complete: 'bg-emerald-400',
    error: 'bg-red-400',
    idle: 'bg-slate-500',
};

const sizeClasses = {
    sm: 'h-2 w-2',
    md: 'h-3 w-3',
    lg: 'h-4 w-4',
};

export const StatusDot: React.FC<StatusDotProps> = ({
    status,
    size = 'md',
}) => {
    return (
        <span
            className={`
                inline-block rounded-full
                ${statusColors[status]}
                ${sizeClasses[size]}
                ${status === 'running' ? 'animate-pulse' : ''}
            `}
        />
    );
};

// ============================================================================
// Technical Label Component
// ============================================================================

interface TechLabelProps {
    label: string;
    value: string | number;
    mono?: boolean;
    className?: string;
}

export const TechLabel: React.FC<TechLabelProps> = ({
    label,
    value,
    mono = true,
    className = '',
}) => {
    return (
        <div className={`flex items-baseline gap-2 ${className}`}>
            <span className="text-xs text-slate-500 uppercase tracking-wide">
                {label}
            </span>
            <span className={mono ? 'font-mono text-sm text-slate-300' : 'text-sm text-slate-300'}>
                {value}
            </span>
        </div>
    );
};
