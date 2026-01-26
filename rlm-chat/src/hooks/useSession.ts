/**
 * useSession Hook
 * 
 * React hook for managing RLM session lifecycle.
 * Handles session creation, retrieval, and context statistics.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { getApiClient } from '@/lib/api/client';
import type { SessionState, ContextState, ProjectState, Project } from '@/lib/api/frontend-types';
import type { SessionResponse, Project as ProjectApi } from '@/lib/api/types';

interface UseSessionReturn {
    // Session state
    session: SessionState;
    stats: ContextState;
    projects: ProjectState;
    // Actions
    createProject: (name: string, rootPath: string) => Promise<Project | null>;
    selectProject: (projectId: string) => void;
    createSession: (projectId?: string) => Promise<void>;
    refreshStats: () => Promise<void>;
    uploadContext: (source: string, text: string) => Promise<boolean>;
    uploadContextBatch: (files: Array<{ source: string, text: string }>, onProgress?: (completed: number, total: number) => void) => Promise<number>;
    compactContext: (force?: boolean) => Promise<boolean>;
}

export function useSession(initialSessionId?: string): UseSessionReturn {
    const apiClient = getApiClient();

    // 1. STATE DEFINITIONS
    const [projects, setProjects] = useState<ProjectState>({
        projects: [],
        currentProject: null,
        isLoading: true,
        error: null
    });

    const [session, setSession] = useState<SessionState>({
        sessionId: initialSessionId || null,
        projectId: null,
        createdAt: null,
        isInitialized: false,
        isLoading: true,
        error: null,
    });

    const [stats, setStats] = useState<ContextState>({
        stats: null,
        isLoading: false,
        error: null,
        lastUpdated: null,
    });

    // 2. BASIC UTILITIES (Hoisted to top of logic)

    const fetchProjects = useCallback(async () => {
        try {
            setProjects(prev => ({ ...prev, isLoading: true }));
            const response = await apiClient.listProjects();
            if (response.success && response.data) {
                const projectsData = (response.data as ProjectApi[]).map(p => ({
                    ...p,
                    createdAt: new Date(p.createdAt)
                }));
                setProjects({
                    projects: projectsData as Project[],
                    currentProject: null, // Will be set by selection logic
                    isLoading: false,
                    error: null
                });
                return projectsData;
            }
            throw new Error(response.error?.message || 'Failed to list projects');
        } catch (err) {
            setProjects(prev => ({ ...prev, isLoading: false, error: err instanceof Error ? err.message : 'Unknown error' }));
            return [];
        }
    }, [apiClient]);

    const fetchStats = useCallback(async (sessionId: string) => {
        try {
            setStats(prev => ({ ...prev, isLoading: true, error: null }));
            const response = await apiClient.getContextStats(sessionId);
            if (response.success && response.data) {
                setStats({
                    stats: response.data,
                    isLoading: false,
                    error: null,
                    lastUpdated: new Date(),
                });
            } else {
                setStats(prev => ({
                    ...prev,
                    isLoading: false,
                    error: response.error?.message || 'Failed to fetch stats',
                }));
            }
        } catch (err) {
            setStats(prev => ({
                ...prev,
                isLoading: false,
                error: err instanceof Error ? err.message : 'Unknown error',
            }));
        }
    }, [apiClient]);

    const fetchSession = useCallback(async (sessionId: string) => {
        try {
            setSession(prev => ({ ...prev, isLoading: true, error: null }));

            const response = await apiClient.getSession(sessionId);

            if (response.success && response.data) {
                const sessionData = response.data as SessionResponse;
                setSession({
                    sessionId,
                    projectId: sessionData.projectId,
                    createdAt: new Date(sessionData.createdAt),
                    isInitialized: true,
                    isLoading: false,
                    error: null,
                });
                if (typeof window !== 'undefined') {
                    localStorage.setItem('rlm_session_id', sessionId);
                }
            } else {
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('rlm_session_id');
                }
                setSession(prev => ({
                    ...prev,
                    isLoading: false,
                    error: response.error?.message || 'Failed to fetch session',
                    sessionId: null
                }));
            }
        } catch (err) {
            setSession(prev => ({
                ...prev,
                isLoading: false,
                error: err instanceof Error ? err.message : 'Unknown error',
            }));
        }
    }, [apiClient]);

    // 3. ACTION HANDLERS

    const createProject = useCallback(async (name: string, rootPath: string) => {
        try {
            const response = await apiClient.createProject(name, rootPath);
            if (response.success && response.data) {
                await fetchProjects();
                const projectData = response.data as ProjectApi;
                return {
                    ...projectData,
                    createdAt: new Date(projectData.createdAt)
                } as Project;
            }
            return null;
        } catch {
            return null;
        }
    }, [apiClient, fetchProjects]);

    const createSession = useCallback(async (projectId?: string) => {
        const targetProjectId = projectId || projects.currentProject?.projectId;
        if (!targetProjectId) {
            setSession(prev => ({ ...prev, error: 'No project selected' }));
            return;
        }

        try {
            setSession(prev => ({ ...prev, isLoading: true, error: null }));
            const response = await apiClient.createSession(targetProjectId);
            if (response.success && response.data) {
                const sessionData = response.data as SessionResponse;
                setSession({
                    sessionId: sessionData.sessionId,
                    projectId: sessionData.projectId,
                    createdAt: new Date(sessionData.createdAt),
                    isInitialized: true,
                    isLoading: false,
                    error: null,
                });
                if (typeof window !== 'undefined') {
                    localStorage.setItem('rlm_session_id', sessionData.sessionId);
                }
                await fetchStats(sessionData.sessionId);
            } else {
                setSession(prev => ({
                    ...prev,
                    isLoading: false,
                    error: response.error?.message || 'Failed to create session',
                }));
            }
        } catch (err) {
            setSession(prev => ({
                ...prev,
                isLoading: false,
                error: err instanceof Error ? err.message : 'Unknown error',
            }));
        }
    }, [apiClient, fetchStats, projects.currentProject]);

    const selectProject = useCallback((projectId: string) => {
        const project = projects.projects.find(p => p.projectId === projectId);
        if (project) {
            setProjects(prev => ({ ...prev, currentProject: project }));
        }
    }, [projects.projects]);

    const refreshStats = useCallback(async () => {
        if (!session.sessionId) return;
        await fetchStats(session.sessionId);
    }, [session.sessionId, fetchStats]);

    const uploadContext = useCallback(async (source: string, text: string): Promise<boolean> => {
        if (!session.sessionId) return false;
        try {
            const response = await apiClient.uploadContext(session.sessionId, source, text);
            if (response.success) {
                await fetchStats(session.sessionId);
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }, [session.sessionId, apiClient, fetchStats]);

    const uploadContextBatch = useCallback(async (files: Array<{ source: string, text: string }>, onProgress?: (completed: number, total: number) => void): Promise<number> => {
        if (!session.sessionId) return 0;
        try {
            const count = await apiClient.uploadContextBatch(session.sessionId, files, onProgress);
            if (count > 0) await fetchStats(session.sessionId);
            return count;
        } catch {
            return 0;
        }
    }, [session.sessionId, apiClient, fetchStats]);

    const compactContext = useCallback(async (force?: boolean): Promise<boolean> => {
        if (!session.sessionId) return false;
        try {
            const response = await apiClient.compactContext(session.sessionId, force);
            if (response.success) {
                await fetchStats(session.sessionId);
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }, [session.sessionId, apiClient, fetchStats]);

    // 4. EFFECTS

    useEffect(() => {
        const init = async () => {
            await fetchProjects();
            
            if (initialSessionId) {
                await fetchSession(initialSessionId);
            } else if (typeof window !== 'undefined') {
                const savedSessionId = localStorage.getItem('rlm_session_id');
                if (savedSessionId) {
                    await fetchSession(savedSessionId);
                } else {
                    setSession(prev => ({ ...prev, isLoading: false }));
                }
            } else {
                setSession(prev => ({ ...prev, isLoading: false }));
            }
        };
        init();
    }, [initialSessionId, fetchSession, fetchProjects]);

    useEffect(() => {
        if (session.projectId && !projects.currentProject && projects.projects.length > 0) {
            const project = projects.projects.find(p => p.projectId === session.projectId);
            if (project) setProjects(prev => ({ ...prev, currentProject: project }));
        }
    }, [session.projectId, projects.projects, projects.currentProject]);

    useEffect(() => {
        if (!session.sessionId) return;
        fetchStats(session.sessionId);
        const interval = setInterval(() => {
            fetchStats(session.sessionId!);
        }, 30000);
        return () => clearInterval(interval);
    }, [session.sessionId, fetchStats]);

    return {
        session,
        stats,
        projects,
        createProject,
        selectProject,
        createSession,
        refreshStats,
        uploadContext,
        uploadContextBatch,
        compactContext,
    };
}