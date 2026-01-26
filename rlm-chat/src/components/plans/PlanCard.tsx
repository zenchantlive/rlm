/**
 * PlanCard Component
 * 
 * High-fidelity in-chat plan viewer with:
 * - Monaco editor rendering for plans/specs
 * - Line-level annotations for user feedback
 * - Planning Mode expansion (50% width)
 * - In-place editing without leaving chat
 */

'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { Card, CardHeader, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface Annotation {
    line: number;
    text: string;
    type: 'question' | 'suggestion' | 'approved' | 'rejected';
    timestamp: string;
}

interface PlanCardProps {
    title: string;
    content: string;
    filePath: string;
    type: 'spec' | 'plan';
    annotations?: Annotation[];
    isExpanded?: boolean;
    isEditing?: boolean;
    onToggleExpand?: () => void;
    onEdit?: () => void;
    onSave?: (newContent: string) => void;
    onCancelEdit?: () => void;
    onAddAnnotation?: (annotation: Omit<Annotation, 'timestamp'>) => void;
    onApprove?: () => void;
    onRequestChanges?: () => void;
    className?: string;
}

const formatLineNumber = (line: number): string => {
    return line.toString().padStart(4, ' ');
};

const getAnnotationTypeStyles = (type: Annotation['type']): string => {
    switch (type) {
        case 'question': return 'bg-amber-500/20 text-amber-300 border-amber-500/50';
        case 'suggestion': return 'bg-blue-500/20 text-blue-300 border-blue-500/50';
        case 'approved': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50';
        case 'rejected': return 'bg-red-500/20 text-red-300 border-red-500/50';
        default: return 'bg-slate-500/20 text-slate-300 border-slate-500/50';
    }
};

const getAnnotationIcon = (type: Annotation['type']): string => {
    switch (type) {
        case 'question': return '?';
        case 'suggestion': return '💡';
        case 'approved': return '✓';
        case 'rejected': return '✗';
        default: return '•';
    }
};

export const PlanCard: React.FC<PlanCardProps> = ({
    title,
    content,
    filePath,
    type,
    annotations = [],
    isExpanded = false,
    isEditing = false,
    onToggleExpand,
    onEdit,
    onSave,
    onCancelEdit,
    onAddAnnotation,
    onApprove,
    onRequestChanges,
    className = '',
}) => {
    const [localContent, setLocalContent] = useState(content);
    const [selectedLine, setSelectedLine] = useState<number | null>(null);
    const [newAnnotationText, setNewAnnotationText] = useState('');
    const [showAnnotationInput, setShowAnnotationInput] = useState(false);
    const [annotationType, setAnnotationType] = useState<Annotation['type']>('question');
    const editorRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setLocalContent(content);
    }, [content]);

    const handleLineClick = useCallback((line: number) => {
        if (!isEditing && onAddAnnotation) {
            setSelectedLine(line);
            setShowAnnotationInput(true);
            setAnnotationType('question');
        }
    }, [isEditing, onAddAnnotation]);

    const handleAddAnnotation = useCallback(() => {
        if (selectedLine !== null && newAnnotationText.trim() && onAddAnnotation) {
            onAddAnnotation({
                line: selectedLine,
                text: newAnnotationText.trim(),
                type: annotationType,
            });
            setSelectedLine(null);
            setNewAnnotationText('');
            setShowAnnotationInput(false);
        }
    }, [selectedLine, newAnnotationText, annotationType, onAddAnnotation]);

    const handleSave = useCallback(() => {
        if (onSave) {
            onSave(localContent);
        }
    }, [localContent, onSave]);

    const handleCancelEdit = useCallback(() => {
        setLocalContent(content);
        if (onCancelEdit) {
            onCancelEdit();
        }
    }, [content, onCancelEdit]);

    const lines = content.split('\n');
    const maxLineNumber = lines.length.toString().length;

    return (
        <Card className={`${className} ${isExpanded ? 'w-[50vw]' : ''} transition-all duration-300`}>
            {/* Header */}
            <CardHeader
                title={
                    <div className="flex items-center gap-3">
                        <Badge variant={type === 'spec' ? 'info' : 'success'}>
                            {type.toUpperCase()}
                        </Badge>
                        <span className="font-mono text-sm text-slate-200">{title}</span>
                    </div>
                }
                subtitle={
                    <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-slate-500 font-mono">{filePath}</span>
                        <span className="text-slate-600">|</span>
                        <span className="text-xs text-slate-500">{lines.length} lines</span>
                        {annotations.length > 0 && (
                            <>
                                <span className="text-slate-600">|</span>
                                <span className="text-xs text-amber-400">{annotations.length} annotations</span>
                            </>
                        )}
                    </div>
                }
                action={
                    <div className="flex items-center gap-2">
                        {/* Action buttons */}
                        {isEditing ? (
                            <>
                                <Button variant="primary" size="sm" onClick={handleSave}>
                                    Save
                                </Button>
                                <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                                    Cancel
                                </Button>
                            </>
                        ) : (
                            <>
                                {onEdit && (
                                    <Button variant="ghost" size="sm" onClick={onEdit}>
                                        Edit
                                    </Button>
                                )}
                                {onApprove && (
                                    <Button variant="success" size="sm" onClick={onApprove}>
                                        Approve
                                    </Button>
                                )}
                                {onRequestChanges && (
                                    <Button variant="warning" size="sm" onClick={onRequestChanges}>
                                        Request Changes
                                    </Button>
                                )}
                            </>
                        )}
                        {/* Expand toggle */}
                        {onToggleExpand && (
                            <button
                                onClick={onToggleExpand}
                                className={`p-1.5 rounded hover:bg-slate-700 transition-colors ${
                                    isExpanded ? 'text-teal-400 bg-teal-400/10' : 'text-slate-400'
                                }`}
                                title={isExpanded ? 'Collapse' : 'Expand to Planning Mode'}
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path 
                                        strokeLinecap="round" 
                                        strokeLinejoin="round" 
                                        strokeWidth={2} 
                                        d={isExpanded 
                                            ? "M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25"
                                            : "M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                                        }
                                    />
                                </svg>
                            </button>
                        )}
                    </div>
                }
            />

            <CardContent padding="none">
                {/* Editor / Content area */}
                <div className="relative" ref={editorRef}>
                    {isEditing ? (
                        <Editor
                            height={isExpanded ? '60vh' : '400px'}
                            defaultLanguage="markdown"
                            value={localContent}
                            onChange={(value) => setLocalContent(value || '')}
                            theme="vs-dark"
                            options={{
                                minimap: { enabled: false },
                                fontSize: 13,
                                fontFamily: 'JetBrains Mono, monospace',
                                lineNumbers: 'on',
                                lineNumbersMinChars: maxLineNumber,
                                scrollBeyondLastLine: false,
                                wordWrap: 'on',
                                automaticLayout: true,
                                readOnly: false,
                            }}
                        />
                    ) : (
                        <div className="relative">
                            {/* Line numbers and content */}
                            <div className="flex">
                                {/* Line numbers */}
                                <div className="py-3 px-2 bg-slate-800/50 text-right select-none border-r border-slate-700/50">
                                    {lines.map((_, idx) => {
                                        const lineNum = idx + 1;
                                        const lineAnnotations = annotations.filter(a => a.line === lineNum);
                                        const hasAnnotation = lineAnnotations.length > 0;
                                        
                                        return (
                                            <div 
                                                key={idx} 
                                                className={`
                                                    flex items-center gap-1 cursor-pointer
                                                    ${selectedLine === lineNum ? 'bg-teal-500/20' : ''}
                                                    ${hasAnnotation ? 'text-amber-400' : 'text-slate-600'}
                                                `}
                                                onClick={() => handleLineClick(lineNum)}
                                                title={hasAnnotation 
                                                    ? lineAnnotations.map(a => a.text).join(', ') 
                                                    : 'Click to add annotation'}
                                            >
                                                <span className="font-mono text-xs w-12 text-right">
                                                    {formatLineNumber(lineNum)}
                                                </span>
                                                {hasAnnotation && (
                                                    <span className="text-xs">●</span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Content */}
                                <div className="flex-1 py-3 px-4 bg-[#1e1e1e] overflow-x-auto">
                                    <pre className="font-mono text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
                                        {content}
                                    </pre>
                                </div>
                            </div>

                            {/* Annotation input popup */}
                            {showAnnotationInput && selectedLine !== null && (
                                <div className="absolute top-0 left-0 right-0 bg-slate-800 border border-slate-600 rounded-lg shadow-xl p-3 z-10">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="text-xs text-slate-400">
                                            Line {selectedLine}:
                                        </span>
                                        <select
                                            value={annotationType}
                                            onChange={(e) => setAnnotationType(e.target.value as Annotation['type'])}
                                            className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs"
                                        >
                                            <option value="question">Question</option>
                                            <option value="suggestion">Suggestion</option>
                                            <option value="approved">Approved</option>
                                            <option value="rejected">Rejected</option>
                                        </select>
                                    </div>
                                    <textarea
                                        value={newAnnotationText}
                                        onChange={(e) => setNewAnnotationText(e.target.value)}
                                        placeholder="Add your comment..."
                                        className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                                        rows={2}
                                        autoFocus
                                    />
                                    <div className="flex justify-end gap-2 mt-2">
                                        <Button 
                                            variant="ghost" 
                                            size="sm" 
                                            onClick={() => {
                                                setShowAnnotationInput(false);
                                                setSelectedLine(null);
                                                setNewAnnotationText('');
                                            }}
                                        >
                                            Cancel
                                        </Button>
                                        <Button 
                                            variant="primary" 
                                            size="sm" 
                                            onClick={handleAddAnnotation}
                                            disabled={!newAnnotationText.trim()}
                                        >
                                            Add Annotation
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Annotations panel */}
                {annotations.length > 0 && (
                    <div className="border-t border-slate-700/50 p-3 bg-slate-800/30">
                        <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">
                            Annotations ({annotations.length})
                        </div>
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                            {annotations.map((annotation, idx) => (
                                <div 
                                    key={idx}
                                    className={`
                                        flex items-start gap-2 p-2 rounded border
                                        ${getAnnotationTypeStyles(annotation.type)}
                                    `}
                                >
                                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-slate-800/50 flex items-center justify-center text-xs font-mono">
                                        {getAnnotationIcon(annotation.type)}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-mono text-slate-400">
                                                Line {annotation.line}
                                            </span>
                                            <span className="text-[10px] uppercase tracking-wide opacity-60">
                                                {annotation.type}
                                            </span>
                                        </div>
                                        <p className="text-sm text-slate-300">
                                            {annotation.text}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Planning Mode indicator */}
                {isExpanded && (
                    <div className="absolute top-2 right-2">
                        <Badge variant="success" pulse>
                            Planning Mode
                        </Badge>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

// ============================================================================
// Compact Plan Summary (for inline display)
// ============================================================================

interface PlanSummaryProps {
    title: string;
    type: 'spec' | 'plan';
    lineCount: number;
    annotationCount: number;
    isExpanded: boolean;
    onToggleExpand: () => void;
    onClick: () => void;
    className?: string;
}

export const PlanSummary: React.FC<PlanSummaryProps> = ({
    title,
    type,
    lineCount,
    annotationCount,
    isExpanded,
    onToggleExpand,
    onClick,
    className = '',
}) => {
    return (
        <button
            onClick={onClick}
            className={`
                w-full flex items-center gap-3 p-3 rounded-lg border
                bg-slate-800/30 hover:bg-slate-800/50 
                border-slate-700/50 hover:border-slate-600
                transition-all text-left
                ${className}
            `}
        >
            <div className={`
                w-8 h-8 rounded flex items-center justify-center flex-shrink-0
                ${type === 'spec' ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'}
            `}>
                {type === 'spec' ? '📋' : '📝'}
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-slate-200 truncate">
                        {title}
                    </span>
                    <Badge variant={type === 'spec' ? 'info' : 'success'} className="text-[10px]">
                        {type.toUpperCase()}
                    </Badge>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 font-mono mt-0.5">
                    <span>{lineCount} lines</span>
                    {annotationCount > 0 && (
                        <span className="text-amber-400">{annotationCount} annotations</span>
                    )}
                </div>
            </div>
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    onToggleExpand();
                }}
                className={`
                    p-1.5 rounded hover:bg-slate-700 transition-colors
                    ${isExpanded ? 'text-teal-400' : 'text-slate-400'}
                `}
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
            </button>
        </button>
    );
};
