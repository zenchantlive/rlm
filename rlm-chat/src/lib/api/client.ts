/**
 * API Client
 * 
 * HTTP client for RLM Chat System REST API.
 * Provides typed methods for all API endpoints with proper error handling
 * and retry logic for network resilience.
 */

import type {
    ApiResponse,
    SessionResponse,
    ContextUploadResponse,
    ContextStatsResponse,
    CompactContextResponse,
    ChatResponse,
    CancelRunResponse,
    TraceResponse,
    TraceSummary,
    ChatRequest,
    UploadContextRequest,
    CompactContextRequest,
    ListEntriesQuery,
    Project,
} from './types';
import { ApiError, ErrorCodes } from './errors';

// Retry configuration
const RETRY_CONFIG = {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 10000,
};

type HTTPMethod = 'GET' | 'POST' | 'DELETE';

// ============================================================================
// API Client Class
// ============================================================================

export class ApiClient {
    private baseUrl: string;
    private fetchImpl: typeof fetch;

    constructor(baseUrl: string = '', fetchImpl: typeof fetch | undefined = undefined) {
        this.baseUrl = baseUrl;
        // Use native fetch in browser, or the provided implementation
        // Don't bind to window - that causes SSR issues
        if (fetchImpl !== undefined) {
            this.fetchImpl = fetchImpl;
        } else if (typeof window !== 'undefined') {
            this.fetchImpl = window.fetch.bind(window);
        } else {
            this.fetchImpl = fetch;
        }
    }

    // ============================================================================
    // Private Methods
    // ============================================================================

    private async request<T>(
        endpoint: string,
        options: {
            method: HTTPMethod;
            body?: unknown;
            query?: Record<string, string | number | boolean | undefined>;
        }
    ): Promise<ApiResponse<T>> {
        const url = new URL(endpoint, this.baseUrl || window.location.origin);

        if (options.query) {
            Object.entries(options.query).forEach(([key, value]) => {
                if (value !== undefined) {
                    url.searchParams.set(key, String(value));
                }
            });
        }

        console.log('[API] Making request:', options.method, url.toString());

        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
            console.log('[API] Request timeout, aborting...');
            controller.abort();
        }, 10000); // 10s timeout

        try {
            const response = await this.fetchImpl(url.toString(), {
                method: options.method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: options.body ? JSON.stringify(options.body) : undefined,
                signal: controller.signal,
            });
            clearTimeout(timeoutId);
            console.log('[API] Response:', response.status, response.statusText);

            const data = await response.json().catch(() => null) as ApiResponse<T>;

            if (!response.ok) {
                const errorCode = data.error?.code || ErrorCodes.INTERNAL_ERROR;
                const errorMessage = data.error?.message || 'Request failed';
                const requestId = data.error?.requestId || 'unknown';
                throw new ApiError(errorCode, errorMessage, requestId);
            }

            return data;
        } catch (error) {
            clearTimeout(timeoutId);
            if (error instanceof Error && error.name === 'AbortError') {
                console.log('[API] Request timed out');
                throw new ApiError(ErrorCodes.GATEWAY_TIMEOUT, 'Request timed out after 10s', 'timeout');
            }
            console.log('[API] Request failed:', error instanceof Error ? error.message : error);
            throw error;
        }
    }

    private async requestWithRetry<T>(
        endpoint: string,
        options: {
            method: HTTPMethod;
            body?: unknown;
            query?: Record<string, string | number | boolean | undefined>;
        }
    ): Promise<ApiResponse<T>> {
        let lastError: Error | null = null;

        for (let attempt = 0; attempt <= RETRY_CONFIG.maxRetries; attempt++) {
            try {
                return await this.request<T>(endpoint, options);
            } catch (error) {
                lastError = error as Error;

                // Check if error is retryable
                if (error instanceof ApiError) {
                    const retryableCodes: readonly [string, string, string, string] = [
                        ErrorCodes.RATE_LIMITED,
                        ErrorCodes.SERVICE_UNAVAILABLE,
                        ErrorCodes.GATEWAY_TIMEOUT,
                        ErrorCodes.INTERNAL_ERROR,
                    ];

                    if (!retryableCodes.includes(error.code as (typeof retryableCodes)[number])) {
                        throw error;
                    }
                }

                // Calculate delay with exponential backoff
                if (attempt < RETRY_CONFIG.maxRetries) {
                    const delay = Math.min(
                        RETRY_CONFIG.baseDelayMs * Math.pow(2, attempt),
                        RETRY_CONFIG.maxDelayMs
                    );

                    // Add jitter (10-30%)
                    const jitter = delay * (0.1 + Math.random() * 0.2);

                    await new Promise(resolve => setTimeout(resolve, delay + jitter));
                }
            }
        }

        throw lastError;
    }

    // ============================================================================
    // Project Methods
    // ============================================================================

    /**
     * List all projects.
     */
    async listProjects(): Promise<ApiResponse<Project[]>> {
        return this.requestWithRetry<Project[]>('/api/projects', {
            method: 'GET',
        });
    }

    /**
     * Create a new project.
     */
    async createProject(name: string, rootPath: string): Promise<ApiResponse<Project>> {
        return this.requestWithRetry<Project>('/api/projects', {
            method: 'POST',
            body: { name, rootPath },
        });
    }

    // ============================================================================
    // Session Methods
    // ============================================================================

    /**
     * Create a new session.
     */
    async createSession(projectId?: string): Promise<ApiResponse<SessionResponse>> {
        return this.requestWithRetry<SessionResponse>('/api/sessions', {
            method: 'POST',
            body: { projectId },
        });
    }

    /**
     * Get session details.
     */
    async getSession(sessionId: string): Promise<ApiResponse<SessionResponse>> {
        return this.requestWithRetry<SessionResponse>(`/api/sessions/${sessionId}`, {
            method: 'GET',
        });
    }

    // ============================================================================
    // Context Methods
    // ============================================================================

    /**
     * Upload context document.
     */
    async uploadContext(
        sessionId: string,
        source: string,
        text: string
    ): Promise<ApiResponse<ContextUploadResponse>> {
        const body: UploadContextRequest = { source, text };
        return this.requestWithRetry<ContextUploadResponse>(
            `/api/sessions/${sessionId}/context/upload`,
            {
                method: 'POST',
                body,
            }
        );
    }

    /**
     * Upload multiple context files (batch).
     * Uploads sequentially to avoid overwhelming server.
     */
    async uploadContextBatch(
        sessionId: string,
        files: Array<{ source: string, text: string }>,
        onProgress?: (completed: number, total: number) => void
    ): Promise<number> {
        let successCount = 0;

        for (let i = 0; i < files.length; i++) {
            try {
                const { source, text } = files[i];
                await this.uploadContext(sessionId, source, text);
                successCount++;
            } catch (err) {
                console.error(`Failed to upload ${files[i].source}:`, err);
            }

            if (onProgress) {
                onProgress(i + 1, files.length);
            }
        }

        return successCount;
    }

    /**
     * Get context entries (list).
     */
    async getContextEntries(
        sessionId: string,
        options: ListEntriesQuery = {}
    ): Promise<ApiResponse<{ entries: Record<string, unknown>[]; total: number; hasMore: boolean }>> {
        return this.requestWithRetry(
            `/api/sessions/${sessionId}/context`,
            {
                method: 'GET',
                query: {
                    type: options.type,
                    limit: options.limit,
                    offset: options.offset,
                    newest_first: options.newest_first
                } as Record<string, string | number | boolean | undefined>
            }
        );
    }

    /**
     * Get context statistics.
     */
    async getContextStats(sessionId: string): Promise<ApiResponse<ContextStatsResponse>> {
        return this.requestWithRetry<ContextStatsResponse>(
            `/api/sessions/${sessionId}/context/stats`,
            {
                method: 'GET',
            }
        );
    }

    /**
     * Trigger context compaction.
     */
    async compactContext(
        sessionId: string,
        force?: boolean
    ): Promise<ApiResponse<CompactContextResponse>> {
        const body: CompactContextRequest = force !== undefined ? { force } : {};
        return this.requestWithRetry<CompactContextResponse>(
            `/api/sessions/${sessionId}/context/compact`,
            {
                method: 'POST',
                body,
            }
        );
    }

    // ============================================================================
    // Chat Methods
    // ============================================================================

    /**
     * Send chat message (non-streaming).
     */
    async sendChat(
        sessionId: string,
        query: string,
        options: {
            enableStreaming?: boolean;
            cancellationId?: string;
            skipGating?: boolean;
        } = {}
    ): Promise<ApiResponse<ChatResponse>> {
        const body: ChatRequest = {
            query,
            enableStreaming: options.enableStreaming,
            cancellationId: options.cancellationId,
            skipGating: options.skipGating,
        };
        return this.requestWithRetry<ChatResponse>(
            `/api/sessions/${sessionId}/chat`,
            {
                method: 'POST',
                body,
            }
        );
    }

    /**
     * Cancel a running chat.
     */
    async cancelRun(
        sessionId: string,
        cancellationId: string
    ): Promise<ApiResponse<CancelRunResponse>> {
        return this.request<CancelRunResponse>(
            `/api/sessions/${sessionId}/cancel`,
            {
                method: "POST",
                body: JSON.stringify({ cancellationId }),
            }
        );
    }

    async getTasks(
        sessionId: string
    ): Promise<ApiResponse<TaskRegistryResponse>> {
        return this.request<TaskRegistryResponse>(
            `/api/sessions/${sessionId}/tasks`
        );
    }

    async updateTask(
        sessionId: string,
        taskId: string,
        completed: boolean
    ): Promise<ApiResponse<{ updated: boolean }>> {
        return this.request<{ updated: boolean }>(
            `/api/sessions/${sessionId}/tasks`,
            {
                method: "PATCH",
                body: JSON.stringify({ taskId, completed }),
            }
        );
    }

    // ============================================================================
    // Trace Methods
    // ============================================================================

    /**
     * List traces for a session.
     */
    async listTraces(
        sessionId: string,
        limit?: number
    ): Promise<ApiResponse<TraceSummary[]>> {
        const response = await this.requestWithRetry<{ traces: TraceSummary[]; total: number }>(
            `/api/sessions/${sessionId}/traces`,
            {
                method: 'GET',
                query: { limit } as Record<string, string | number | boolean | undefined>,
            }
        );

        if (response.success && response.data) {
            return {
                success: true,
                data: response.data.traces
            };
        }

        return response as unknown as ApiResponse<TraceSummary[]>;
    }

    /**
     * Get single trace details.
     */
    async getTrace(
        sessionId: string,
        runId: string
    ): Promise<ApiResponse<TraceResponse>> {
        return this.requestWithRetry<TraceResponse>(
            `/api/sessions/${sessionId}/traces/${runId}`,
            {
                method: 'GET',
            }
        );
    }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let _clientInstance: ApiClient | null = null;

export function getApiClient(baseUrl?: string): ApiClient {
    if (!_clientInstance) {
        _clientInstance = new ApiClient(baseUrl);
    }
    return _clientInstance;
}

export function resetApiClient(): void {
    _clientInstance = null;
}
