'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { ContextPanel } from '@/components/context/ContextPanel';
import { TraceViewer } from '@/components/traces/TraceViewer';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useSession } from '@/hooks/useSession';
import { useChat } from '@/hooks/useChat';
import { useTrace } from '@/hooks/useTrace';
import { SimpleEditor } from '@/components/workspace/SimpleEditor';
import { FileTree } from '@/components/workspace/FileTree';
import { PreviewPanel } from '@/components/workspace/PreviewPanel';
import type { OperationState, TabType } from '@/lib/api/frontend-types';

export default function Home() {
  // Session management
  const {
    session,
    stats,
    projects,
    createSession,
    selectProject,
    createProject,
    refreshStats,
    uploadContextBatch,
    compactContext,
  } = useSession();

  // Chat management
  const {
    messages,
    isProcessing,
    error,
    budget,
    operations,
    sendMessage,
    cancelRun,
    clearError,
    resetChat,
  } = useChat({ sessionId: session.sessionId, autoConnect: session.isInitialized });

  // Trace management
  const {
    traces,
    selectedTrace,
    isLoading: tracesLoading,
    hasMore,
    selectTrace,
    clearSelection,
    loadMore,
    refresh: refreshTraces,
  } = useTrace(session.sessionId);

  // UI state
  const [activeTab, setActiveTab] = useState<TabType>('chat');
  const [showDeveloperMode, setShowDeveloperMode] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  // Initialize session on mount
  useEffect(() => {
    const initSession = async () => {
      // 1. If we have no projects, create a default 'Workspace' project
      if (!projects.isLoading && projects.projects.length === 0 && !isInitializing) {
        setIsInitializing(true);
        console.log('[HOME] No projects found. Creating default...');
        const newProj = await createProject('Default Project', '.');
        if (newProj) {
          selectProject(newProj.projectId);
          await createSession(newProj.projectId);
        }
        setIsInitializing(false);
        return;
      }

      // 2. If we have projects but no session, create one for the first project
      if (projects.projects.length > 0 && !session.sessionId && !session.isLoading && !isInitializing) {
        setIsInitializing(true);
        const firstProjId = projects.projects[0].projectId;
        console.log('[HOME] Creating session for project:', firstProjId);
        selectProject(firstProjId);
        await createSession(firstProjId);
        setIsInitializing(false);
      }
    };
    initSession();
  }, [session.sessionId, session.isLoading, createSession, isInitializing, projects.isLoading, projects.projects, createProject, selectProject]);

  // Refresh traces when session changes
  useEffect(() => {
    if (session.sessionId) {
      refreshTraces();
    }
  }, [session.sessionId, refreshTraces]);

  const handleSendMessage = useCallback(async (query: string, options?: { skipGating?: boolean }) => {
    const success = await sendMessage(query, options);
    if (success) {
      // Refresh traces after successful message
      setTimeout(() => refreshTraces(), 1000);
    }
    return success;
  }, [sendMessage, refreshTraces]);

  const handleBatchUpload = useCallback(async (files: Array<{ source: string, text: string }>, onProgress?: (completed: number, total: number) => void) => {
    return uploadContextBatch(files, onProgress);
  }, [uploadContextBatch]);

  const handleCompact = useCallback(async (force?: boolean) => {
    return compactContext(force);
  }, [compactContext]);

  const handleApprovePlan = useCallback(async () => {
    // Inject approval message into chat to unblock the engine
    // Use skipGating: true to ensure the next run doesn't get stuck in an approval loop
    await handleSendMessage("Plan approved. Please proceed with the implementation according to the plan.", { skipGating: true });
  }, [handleSendMessage]);

  const handleEditPlan = useCallback(() => {
    // Switch to workspace tab and select the plans directory
    setActiveTab('workspace');
    // If we have a standard naming convention, we could try to find it, 
    // but for now we just switch views.
  }, []);

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    {
      id: 'chat',
      label: 'Chat',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      ),
    },
    {
      id: 'context',
      label: 'Context',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      id: 'traces',
      label: 'Traces',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: 'workspace',
      label: 'Workspace',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-teal-600 flex items-center justify-center">
              <span className="text-white font-bold font-mono text-sm">RLM</span>
            </div>
            <div>
              <h1 className="text-sm font-medium text-slate-200 uppercase tracking-wide">
                RLM Chat System
              </h1>
              <p className="text-xs text-slate-500 font-mono">
                Recursive Language Model
              </p>
            </div>
          </div>

          {/* Project Switcher */}
          <div className="h-8 w-px bg-slate-700 mx-2" />
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Project:</span>
            <select 
              className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:ring-1 focus:ring-teal-500"
              value={projects.currentProject?.projectId || ''}
              onChange={(e) => selectProject(e.target.value)}
            >
              {projects.projects.map(p => (
                <option key={p.projectId} value={p.projectId}>{p.name}</option>
              ))}
            </select>
            <button 
              onClick={() => {
                const name = prompt('Project Name?');
                if (name) createProject(name, name.toLowerCase().replace(/\s+/g, '-'));
              }}
              className="p-1.5 hover:bg-slate-800 rounded text-slate-500 hover:text-teal-400 transition-colors"
              title="New Project"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="flex items-center gap-1 bg-slate-800/50 rounded-lg p-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex items-center gap-2 px-3 py-1.5 rounded-md
                text-xs font-mono uppercase tracking-wide
                transition-all duration-150
                ${activeTab === tab.id
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }
              `}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-3">
          {/* Session indicator */}
          {session.sessionId ? (
            <Badge variant="success">
              Session: {session.sessionId.slice(0, 8)}
            </Badge>
          ) : session.error ? (
            <div className="flex items-center gap-2">
              <Badge variant="error">
                Error
              </Badge>
              <button
                onClick={() => createSession()}
                className="px-2 py-1 text-xs bg-red-600/20 text-red-400 border border-red-600/50 rounded hover:bg-red-600/30"
              >
                Retry
              </button>
            </div>
          ) : (
            <Badge variant="warning" pulse>
              Initializing...
            </Badge>
          )}

          {/* Developer mode toggle */}
          <button
            onClick={() => setShowDeveloperMode(!showDeveloperMode)}
            className={`
              p-2 rounded-md transition-colors
              ${showDeveloperMode
                ? 'bg-teal-600/20 text-teal-400 border border-teal-600/50'
                : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
              }
            `}
            title="Toggle developer mode"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex overflow-hidden">
        {/* Session error alert */}
        {session.error && (
          <div className="bg-red-900/20 border-b border-red-700/50 px-4 py-3">
            <div className="flex items-center justify-between max-w-4xl mx-auto">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-red-400">Session Error</p>
                  <p className="text-xs text-red-300/70 font-mono">{session.error}</p>
                </div>
              </div>
              <button
                onClick={() => createSession()}
                className="px-3 py-1.5 text-sm bg-red-600/20 text-red-400 border border-red-600/50 rounded hover:bg-red-600/30 transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Primary content area */}
        <div className="flex-1 flex flex-col min-w-0">
          <ErrorBoundary>
            {activeTab === 'chat' && (
              <ChatInterface
                sessionId={session.sessionId}
                messages={messages}
                isProcessing={isProcessing}
                error={error}
                budget={budget}
                operations={operations}
                onSendMessage={handleSendMessage}
                onCancelRun={cancelRun}
                onClearError={clearError}
                onResetChat={resetChat}
                onApprovePlan={handleApprovePlan}
                onEditPlan={handleEditPlan}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onFileSelect={setSelectedFile}
                projectRootPath={projects.currentProject?.rootPath}
              />
            )}

            {activeTab === 'context' && (
              <div className="p-4 overflow-y-auto">
                <ContextPanel
                  sessionId={session.sessionId}
                  stats={stats.stats}
                  isLoading={stats.isLoading}
                  onBatchUpload={handleBatchUpload}
                  onCompact={handleCompact}
                  onRefreshStats={refreshStats}
                  isUploading={false}
                  isCompacting={false}
                />
              </div>
            )}

            {activeTab === 'traces' && (
              <TraceViewer
                sessionId={session.sessionId}
                traces={traces}
                selectedTrace={selectedTrace}
                isLoading={tracesLoading}
                hasMore={hasMore}
                onSelectTrace={selectTrace}
                onClearSelection={clearSelection}
                onLoadMore={loadMore}
                onRefresh={refreshTraces}
              />
            )}

            {activeTab === 'workspace' && (
              <div className="flex h-full">
                <div className="w-64 flex-shrink-0 border-r border-slate-700/50">
                  <FileTree 
                    onSelect={setSelectedFile} 
                    selectedPath={selectedFile} 
                  />
                </div>
                <div className="flex-1 border-r border-slate-700/50 bg-[#0A0A0A]">
                  {selectedFile ? (
                    <SimpleEditor initialPath={selectedFile} sessionId={session.sessionId} />
                  ) : (
                    <div className="flex items-center justify-center h-full text-neutral-500 font-mono text-sm">
                      Select a file to edit
                    </div>
                  )}
                </div>
                <div className="w-[400px] flex-shrink-0">
                  <PreviewPanel 
                    projectId={projects.currentProject?.projectId || null}
                    entryFile="index.html" 
                  />
                </div>
              </div>
            )}
          </ErrorBoundary>
        </div>

        {/* Developer panel (right sidebar) */}
        {showDeveloperMode && (
          <div className="w-80 border-l border-slate-700/50 bg-slate-900/50 overflow-y-auto">
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                  Developer Tools
                </h3>
                <Badge variant="info">BETA</Badge>
              </div>

              {/* Budget debug */}
              <div className="p-3 bg-slate-800/50 rounded border border-slate-700/50">
                <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">
                  Budget State
                </div>
                {budget ? (
                  <div className="space-y-1 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Iterations:</span>
                      <span className="text-slate-200">
                        {budget.iterations.used}/{budget.iterations.max}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Subcalls:</span>
                      <span className="text-slate-200">
                        {budget.subcalls.used}/{budget.subcalls.max}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Runtime:</span>
                      <span className="text-slate-200">
                        {(budget.runtime.usedMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                  </div>
                ) : (
                  <span className="text-slate-500">No active budget</span>
                )}
              </div>

              {/* Operations debug */}
              <div className="p-3 bg-slate-800/50 rounded border border-slate-700/50">
                <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">
                  Operations ({operations.length})
                </div>
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {operations.slice(-10).map((op: OperationState, idx: number) => (
                    <div key={idx} className="text-xs font-mono text-slate-300 truncate">
                      {op.type}
                      {op.resultMeta?.cached && ' [cached]'}
                    </div>
                  ))}
                </div>
              </div>

              {/* Session debug */}
              <div className="p-3 bg-slate-800/50 rounded border border-slate-700/50">
                <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">
                  Session Debug
                </div>
                <div className="space-y-1 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Session ID:</span>
                    <span className="text-slate-200 truncate">
                      {session.sessionId?.slice(0, 16) || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Messages:</span>
                    <span className="text-slate-200">{messages.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Traces:</span>
                    <span className="text-slate-200">{traces.length}</span>
                  </div>
                </div>
              </div>

              {/* Quick actions */}
              <div className="space-y-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={resetChat}
                >
                  Reset Chat
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={refreshStats}
                >
                  Refresh Stats
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer status bar */}
      <footer className="flex items-center justify-between px-4 py-2 border-t border-slate-700/50 bg-slate-900/80 text-xs font-mono">
        <div className="flex items-center gap-4">
          <span className="text-slate-500 uppercase tracking-wide">
            RLM System v1.0
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-500">
            Status: <span className={isProcessing ? 'text-amber-400' : 'text-emerald-400'}>
              {isProcessing ? 'Processing' : 'Ready'}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-4">
          {session.sessionId && (
            <>
              <span className="text-slate-500">
                Context: {stats.stats?.totalChars ? (stats.stats.totalChars / 1000).toFixed(1) + 'K' : '0'} chars
              </span>
              <span className="text-slate-600">|</span>
            </>
          )}
          <span className="text-slate-500">
            Built with Next.js + React 19
          </span>
        </div>
      </footer>
    </div>
  );
}