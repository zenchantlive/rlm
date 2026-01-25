/**
 * ProjectHub Component
 * 
 * Central dashboard for project lifecycle, reasoning, and status.
 * Replaces simple StatusIndicator with high-fidelity control gates.
 */

'use client';

import React, { useEffect, useState, useCallback } from 'react';
import type { BudgetProgress, OperationState, TabType } from '@/lib/api/frontend-types';
import type { RunTrace } from '@/lib/api/types';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { StatusDot } from '../ui/Badge';
import { BudgetDisplay } from './BudgetDisplay';
import { OperationFeed } from './OperationFeed';
import { AlertCircle, Play, Edit3, ListTodo, Circle, CheckCircle, Send } from 'lucide-react';
import { useFile } from '@/hooks/useFile';
import { MarkdownChecklist, ChecklistItem } from '@/lib/utils/markdown-checklist';

interface ProjectHubProps {
    sessionId: string | null;
    projectRootPath?: string;
    status: RunTrace['status'] | 'idle' | 'awaiting_approval';
    budget: BudgetProgress | null;
    operations: OperationState[];
    isProcessing: boolean;
    onCancel?: () => void;
    onApprovePlan?: () => void;
    onEditPlan?: () => void;
    activeTab: TabType;
    onTabChange: (tab: TabType) => void;
    onFileSelect: (path: string | null) => void;
    onSendMessage?: (query: string) => Promise<boolean>;
    className?: string;
}

const statusConfig = {
    idle: {
        label: 'IDLE',
        variant: 'neutral' as const,
        description: 'Ready for input',
    },
    running: {
        label: 'RUNNING',
        variant: 'warning' as const,
        description: 'Processing request...',
    },
    awaiting_approval: {
        label: 'PLAN PENDING',
        variant: 'info' as const,
        description: 'Waiting for your review',
    },
    complete: {
        label: 'COMPLETE',
        variant: 'success' as const,
        description: 'Request finished successfully',
    },
    error: {
        label: 'ERROR',
        variant: 'error' as const,
        description: 'Request failed',
    },
    canceled: {
        label: 'CANCELED',
        variant: 'neutral' as const,
        description: 'Request was canceled',
    },
    budget_exceeded: {
        label: 'LIMIT EXCEEDED',
        variant: 'error' as const,
        description: 'Budget limits reached',
    },
};

export const ProjectHub: React.FC<ProjectHubProps> = ({
    sessionId,
    projectRootPath,
    status,
    budget,
    operations,
    isProcessing,
    onCancel,
    onApprovePlan,
    onEditPlan,
    onTabChange,
    onFileSelect,
    onSendMessage,
    className = '',
}) => {
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.idle;
    const { loadFile, saveFile } = useFile();
    const [todoItems, setTodoItems] = useState<ChecklistItem[]>([]);
    const [rawTodo, setRawTodo] = useState<string>('');
    const [feedback, setFeedback] = useState('');
    const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

    // Load TODO.md content
    const refreshTodo = useCallback(async () => {
        try {
            const content = await loadFile('TODO.md');
            if (content) {
                setRawTodo(content);
                setTodoItems(MarkdownChecklist.parse(content));
            }
        } catch {
            // File might not exist yet, which is fine
            setTodoItems([]);
        }
    }, [loadFile]);

    // Initial load and periodic refresh
    useEffect(() => {
        let timerId: NodeJS.Timeout;
        let isMounted = true;

        const poll = async () => {
            if (!isMounted) return;
            await refreshTodo();
            if (isMounted) {
                timerId = setTimeout(poll, 5000);
            }
        };

        poll();
        
        return () => {
            isMounted = false;
            clearTimeout(timerId);
        };
    }, [refreshTodo]);

    // Handle toggling a todo item
    const handleToggleTodo = async (item: ChecklistItem) => {
        const newCompleted = !item.completed;
        const updatedMarkdown = MarkdownChecklist.toggleItem(rawTodo, item.lineIndex, newCompleted);
        
        // Optimistic update
        setTodoItems(prev => prev.map(i => i.id === item.id ? { ...i, completed: newCompleted } : i));
        setRawTodo(updatedMarkdown);

        // Save back to disk
        await saveFile('TODO.md', updatedMarkdown, sessionId);
    };

    const handleEditClick = async () => {
        onTabChange('workspace');
        
        // Auto-select latest plan/spec
        if (sessionId && projectRootPath) {
            try {
                // Fetch the latest plan path from the server
                const res = await fetch(`/api/files?action=latest-plan&rootPath=${encodeURIComponent(projectRootPath)}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.path) {
                        onFileSelect(data.path);
                    }
                }
            } catch (err) {
                console.error('Failed to auto-select latest plan:', err);
            }
        }

        if (onEditPlan) onEditPlan();
    };

    const handleSubmitFeedback = async () => {
        if (!feedback.trim() || !onSendMessage) return;
        
        setIsSubmittingFeedback(true);
        try {
            await onSendMessage(`Please modify the plan based on this feedback: ${feedback}`);
            setFeedback('');
        } finally {
            setIsSubmittingFeedback(false);
        }
    };

    return (
        <div className={`flex flex-col gap-4 p-4 ${className}`}>
            {/* Status Header */}
            <Card>
                <CardHeader
                    title={
                        <div className="flex items-center gap-2">
                            <StatusDot status={status === 'running' ? 'running' : status === 'idle' ? 'idle' : 'complete'} />
                            <span>{config.label}</span>
                        </div>
                    }
                    subtitle={config.description}
                    action={
                        isProcessing && onCancel && (
                            <Button
                                variant="danger"
                                size="sm"
                                onClick={onCancel}
                            >
                                Cancel
                            </Button>
                        )
                    }
                />
            </Card>

            {/* Approval Gate */}
            {status === 'awaiting_approval' && (
                <div className="p-4 rounded-lg bg-teal-900/20 border border-teal-500/50 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center gap-2 text-teal-400 font-bold text-xs uppercase tracking-widest">
                        <AlertCircle className="w-4 h-4" />
                        <span>Action Required</span>
                    </div>
                    <p className="text-sm text-slate-300">
                        The agent has generated a new **Spec/Plan**. Please review the files in the workspace before proceeding.
                    </p>
                    <div className="flex gap-2">
                        <Button 
                            className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-500" 
                            size="sm"
                            onClick={onApprovePlan}
                        >
                            <Play className="w-3.5 h-3.5" />
                            Approve & Execute
                        </Button>
                        <Button 
                            variant="ghost" 
                            className="gap-2 text-slate-400 hover:text-white" 
                            size="sm"
                            onClick={handleEditClick}
                        >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                        </Button>
                    </div>

                    {/* Feedback Loop */}
                    <div className="pt-2 border-t border-teal-500/30">
                        <div className="flex gap-2">
                            <input 
                                type="text"
                                value={feedback}
                                onChange={(e) => setFeedback(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSubmitFeedback()}
                                placeholder="Request changes..."
                                className="flex-1 bg-slate-900/50 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-teal-500 placeholder:text-slate-600"
                            />
                            <Button 
                                variant="secondary" 
                                size="sm" 
                                className="px-2"
                                onClick={handleSubmitFeedback}
                                disabled={!feedback.trim() || isSubmittingFeedback}
                            >
                                <Send className="w-3 h-3" />
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Live Checklist */}
            <div className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                    <ListTodo className="w-4 h-4 text-slate-400" />
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Project Checklist</h3>
                </div>
                
                <Card className="bg-slate-900/40 border-slate-800">
                    <div className="p-2 space-y-1 max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
                        {todoItems.length > 0 ? (
                            todoItems.map((item) => (
                                <div 
                                    key={item.id} 
                                    className={`
                                        flex items-start gap-2 p-2 rounded-md transition-colors cursor-pointer
                                        ${item.completed ? 'bg-slate-800/20 opacity-60' : 'hover:bg-slate-800/40'}
                                    `}
                                    style={{ marginLeft: `${item.depth * 12}px` }}
                                    onClick={() => handleToggleTodo(item)}
                                >
                                    <div className="mt-0.5 flex-shrink-0">
                                        {item.completed ? (
                                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                                        ) : (
                                            <Circle className="w-4 h-4 text-slate-600" />
                                        )}
                                    </div>
                                    <span className={`text-sm font-mono ${item.completed ? 'line-through text-slate-500' : 'text-slate-300'}`}>
                                        {item.text}
                                    </span>
                                </div>
                            ))
                        ) : (
                            <div className="py-6 text-center">
                                <p className="text-xs text-slate-600 font-mono italic">No tasks tracked in TODO.md</p>
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            {/* Budget Section */}
            <BudgetDisplay budget={budget} />

            {/* Operations Section */}
            <OperationFeed
                operations={operations}
                maxVisible={10}
            />

            {/* Quick Stats */}
            {operations.length > 0 && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                    <span className="text-xs text-slate-500 uppercase tracking-wide">
                        Total Operations
                    </span>
                    <span className="font-mono text-sm text-slate-300">
                        {operations.length}
                    </span>
                </div>
            )}
        </div>
    );
};
