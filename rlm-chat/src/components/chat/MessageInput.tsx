/**
 * MessageInput Component
 * 
 * Chat input with multi-line textarea, auto-resize, and keyboard shortcuts.
 */

'use client';

import React, { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { TextArea } from '../ui/Input';
import { Button } from '../ui/Button';

interface MessageInputProps {
    onSend: (message: string) => Promise<boolean>;
    isProcessing: boolean;
    disabled?: boolean;
    placeholder?: string;
    maxLength?: number;
    className?: string;
}

export const MessageInput: React.FC<MessageInputProps> = ({
    onSend,
    isProcessing,
    disabled = false,
    placeholder = 'Type your message...',
    maxLength = 10000,
    className = '',
}) => {
    const [value, setValue] = useState('');
    const [charCount, setCharCount] = useState(0);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [isFocused, setIsFocused] = useState(false);

    // Auto-resize textarea
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
        }
    }, [value]);

    // Update char count
    useEffect(() => {
        setCharCount(value.length);
    }, [value]);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const newValue = e.target.value;
        if (newValue.length <= maxLength) {
            setValue(newValue);
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        // Cmd/Ctrl + Enter to submit
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSubmit();
            return;
        }

        // Enter to add new line (default behavior)
        // Shift + Enter also adds new line (default)
    };

    const handleSubmit = async () => {
        const trimmedValue = value.trim();
        if (!trimmedValue || isProcessing || disabled) {
            return;
        }

        const success = await onSend(trimmedValue);
        if (success) {
            setValue('');
            textareaRef.current?.focus();
        }
    };

    const isOverLimit = charCount > maxLength;
    const isNearLimit = charCount > maxLength * 0.9;

    return (
        <div className={`space-y-2 ${className}`}>
            {/* Input area */}
            <div className={`
                relative rounded-lg border transition-all duration-150
                ${isFocused ? 'border-teal-500 ring-2 ring-teal-500/20' : 'border-slate-700'}
                ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}>
                <TextArea
                    ref={textareaRef}
                    value={value}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    placeholder={placeholder}
                    disabled={disabled || isProcessing}
                    className="
                        border-0 bg-transparent
                        focus:outline-none focus:ring-0
                        resize-none
                        pr-24
                    "
                    rows={1}
                    style={{ minHeight: '48px' }}
                />

                {/* Action buttons */}
                <div className="absolute right-2 bottom-2 flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        disabled={value.trim().length === 0 || isProcessing || disabled}
                        onClick={handleSubmit}
                        className="px-3"
                    >
                        Send
                    </Button>
                </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between">
                {/* Character count */}
                <span className={`
                    text-xs font-mono
                    ${isOverLimit ? 'text-red-400' : isNearLimit ? 'text-amber-400' : 'text-slate-500'}
                `}>
                    {charCount.toLocaleString()} / {maxLength.toLocaleString()} chars
                </span>

                {/* Keyboard shortcut hint */}
                <span className="text-xs text-slate-600 font-mono">
                    <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-400">Ctrl</kbd>
                    <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-400 ml-1">Enter</kbd>
                    <span className="ml-2 text-slate-500">to send</span>
                </span>
            </div>
        </div>
    );
};
