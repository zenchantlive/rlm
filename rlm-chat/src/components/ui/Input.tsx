/**
 * Input Component
 * 
 * Text input with scientific/technical styling.
 * Includes label, error state, and focus states.
 */

'use client';

import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    helperText?: string;
    icon?: React.ReactNode;
}

const baseStyles = [
    'w-full bg-slate-800 border',
    'rounded-md px-3 py-2',
    'text-slate-100 placeholder-slate-500',
    'font-mono text-sm',
    'transition-all duration-150',
    'focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500',
    'disabled:opacity-50 disabled:cursor-not-allowed',
].join(' ');

const errorStyles = 'border-red-500 focus:ring-red-500 focus:border-red-500';
const defaultStyles = 'border-slate-700 focus:border-teal-500';

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ label, error, helperText, icon, className = '', id, ...props }, ref) => {
        const generatedId = useId();
        const inputId = id || generatedId;

        return (
            <div className="space-y-1">
                {label && (
                    <label
                        htmlFor={inputId}
                        className="block text-xs font-medium text-slate-400 uppercase tracking-wide font-mono"
                    >
                        {label}
                    </label>
                )}
                <div className="relative">
                    {icon && (
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                            {icon}
                        </div>
                    )}
                    <input
                        ref={ref}
                        id={inputId}
                        className={`
                            ${baseStyles}
                            ${error ? errorStyles : defaultStyles}
                            ${icon ? 'pl-10' : ''}
                            ${className}
                        `}
                        {...props}
                    />
                </div>
                {error && (
                    <p className="text-xs text-red-400 font-mono">{error}</p>
                )}
                {helperText && !error && (
                    <p className="text-xs text-slate-500 font-mono">{helperText}</p>
                )}
            </div>
        );
    }
);

Input.displayName = 'Input';

// ============================================================================
// TextArea Component
// ============================================================================

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    label?: string;
    error?: string;
    helperText?: string;
}

const textAreaBaseStyles = [
    'w-full bg-slate-800 border',
    'rounded-md px-3 py-2',
    'text-slate-100 placeholder-slate-500',
    'font-mono text-sm',
    'transition-all duration-150',
    'focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    'resize-none',
].join(' ');

export const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(
    ({ label, error, helperText, className = '', id, ...props }, ref) => {
        const generatedId = useId();
        const textareaId = id || generatedId;

        return (
            <div className="space-y-1">
                {label && (
                    <label
                        htmlFor={textareaId}
                        className="block text-xs font-medium text-slate-400 uppercase tracking-wide font-mono"
                    >
                        {label}
                    </label>
                )}
                <textarea
                    ref={ref}
                    id={textareaId}
                    className={`
                        ${textAreaBaseStyles}
                        ${error ? errorStyles : defaultStyles}
                        ${className}
                    `}
                    {...props}
                />
                {error && (
                    <p className="text-xs text-red-400 font-mono">{error}</p>
                )}
                {helperText && !error && (
                    <p className="text-xs text-slate-500 font-mono">{helperText}</p>
                )}
            </div>
        );
    }
);

TextArea.displayName = 'TextArea';
