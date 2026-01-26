/**
 * Button Component
 * 
 * Reusable button with scientific/technical aesthetic.
 * Supports multiple variants: primary, secondary, danger, ghost.
 */

'use client';

import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'success' | 'warning';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    icon?: React.ReactNode;
    children: React.ReactNode;
}

const variantStyles = {
    primary: [
        'bg-teal-600 hover:bg-teal-500 text-white',
        'border border-teal-500',
        'shadow-sm shadow-teal-900/20',
    ].join(' '),
    secondary: [
        'bg-slate-700 hover:bg-slate-600 text-slate-100',
        'border border-slate-600',
        'shadow-sm shadow-slate-900/20',
    ].join(' '),
    danger: [
        'bg-red-600 hover:bg-red-500 text-white',
        'border border-red-500',
        'shadow-sm shadow-red-900/20',
    ].join(' '),
    ghost: [
        'bg-transparent hover:bg-slate-800 text-slate-300',
        'border border-transparent',
    ].join(' '),
    success: [
        'bg-emerald-600 hover:bg-emerald-500 text-white',
        'border border-emerald-500',
        'shadow-sm shadow-emerald-900/20',
    ].join(' '),
    warning: [
        'bg-amber-600 hover:bg-amber-500 text-white',
        'border border-amber-500',
        'shadow-sm shadow-amber-900/20',
    ].join(' '),
};

const sizeStyles = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
};

const baseStyles = [
    'inline-flex items-center justify-center gap-2',
    'font-medium font-mono uppercase tracking-wide',
    'rounded-md transition-all duration-150',
    'focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 focus:ring-offset-slate-900',
    'disabled:opacity-50 disabled:cursor-not-allowed',
].join(' ');

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            variant = 'primary',
            size = 'md',
            loading = false,
            icon,
            children,
            disabled,
            className = '',
            ...props
        },
        ref
    ) => {
        return (
            <button
                ref={ref}
                className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
                disabled={disabled || loading}
                {...props}
            >
                {loading ? (
                    <>
                        <svg
                            className="animate-spin h-4 w-4"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                            />
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                        </svg>
                        <span>Loading...</span>
                    </>
                ) : (
                    <>
                        {icon && <span className="flex-shrink-0">{icon}</span>}
                        <span>{children}</span>
                    </>
                )}
            </button>
        );
    }
);

Button.displayName = 'Button';
