import { LLMClient, LLMMessage, ToolDefinition, LLMConfig, LLMResponse } from './types';

// Configuration for retry behavior
const RETRY_CONFIG = {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 10000,
    // Status codes that should trigger a retry
    retryableStatuses: [429, 500, 502, 503, 504]
};

export class OpenRouterClient implements LLMClient {
    private apiKey: string;
    private baseUrl = 'https://openrouter.ai/api/v1';

    constructor(apiKey?: string) {
        // Store API key but don't validate at construction to allow lazy initialization
        this.apiKey = apiKey || process.env.OPENROUTER_API_KEY || '';

        // Debug: Log API key status (masked)
        const keyPresent = this.apiKey ? 'SET' : 'NOT_SET';
        const keyPrefix = this.apiKey ? this.apiKey.substring(0, 10) + '...' : 'none';
        console.log(`[OpenRouterClient] API key: ${keyPresent} (prefix: ${keyPrefix})`);
    }

    /**
     * Validate API key before making requests
     * Throws descriptive error if key is missing
     */
    private validateApiKey(): void {
        if (!this.apiKey) {
            throw new Error(
                'OPENROUTER_API_KEY is required. Set it in your environment or pass it to the OpenRouterClient constructor.'
            );
        }
    }

    async callRoot(messages: LLMMessage[], tools: ToolDefinition[], config: LLMConfig): Promise<LLMResponse> {
        return this.makeRequestWithRetry(messages, tools, config);
    }

    async callSub(messages: LLMMessage[], config: LLMConfig): Promise<LLMResponse> {
        return this.makeRequestWithRetry(messages, [], config);
    }

    /**
     * Make request with exponential backoff retry logic
     * Retries on rate limits (429) and server errors (5xx)
     */
    private async makeRequestWithRetry(
        messages: LLMMessage[],
        tools: ToolDefinition[],
        config: LLMConfig
    ): Promise<LLMResponse> {
        // Validate API key before attempting any requests
        this.validateApiKey();

        let lastError: Error | null = null;

        for (let attempt = 0; attempt < RETRY_CONFIG.maxRetries; attempt++) {
            try {
                return await this.makeRequest(messages, tools, config);
            } catch (error) {
                lastError = error as Error;

                // Check if error is retryable (rate limit or server error)
                const isRetryable = this.isRetryableError(lastError);

                if (!isRetryable || attempt === RETRY_CONFIG.maxRetries - 1) {
                    // Don't retry client errors or if we've exhausted retries
                    throw lastError;
                }

                // Calculate delay with exponential backoff
                const delay = Math.min(
                    RETRY_CONFIG.baseDelayMs * Math.pow(2, attempt),
                    RETRY_CONFIG.maxDelayMs
                );

                console.warn(
                    `OpenRouter request failed (attempt ${attempt + 1}/${RETRY_CONFIG.maxRetries}), ` +
                    `retrying in ${delay}ms: ${lastError.message}`
                );

                await this.sleep(delay);
            }
        }

        // Should not reach here, but TypeScript needs this
        throw lastError ?? new Error('Request failed with unknown error');
    }

    /**
     * Check if an error should trigger a retry
     */
    private isRetryableError(error: Error): boolean {
        const message = error.message.toLowerCase();
        // Check for rate limit or server error status codes
        return RETRY_CONFIG.retryableStatuses.some(status =>
            message.includes(String(status)) || message.includes('rate limit')
        );
    }

    /**
     * Simple sleep utility
     */
    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private async makeRequest(
        messages: LLMMessage[],
        tools: ToolDefinition[],
        config: LLMConfig
    ): Promise<LLMResponse> {
        const payload: Record<string, unknown> = {
            model: config.model,
            messages: messages.map(m => ({
                role: m.role,
                content: m.content,
                ...(m.name ? { name: m.name } : {}),
                ...(m.tool_call_id ? { tool_call_id: m.tool_call_id } : {})
            })),
            temperature: config.temperature ?? 0.7,
            // Default to 4096 tokens if not specified - prevents OpenRouter from using minimum default (~50-100 tokens)
            max_tokens: config.maxTokens ?? 4096,
        };

        if (tools.length > 0) {
            payload.tools = tools.map(t => ({
                type: 'function',
                function: t
            }));
            payload.tool_choice = 'auto';
        }

        console.log(`[OpenRouterClient] Making request to ${this.baseUrl}/chat/completions`);
        console.log(`[OpenRouterClient] Authorization: Bearer ${this.apiKey.substring(0, 15)}...`);
        console.log(`[OpenRouterClient] Model: ${config.model}`);
        console.log(`[OpenRouterClient] Messages count: ${messages.length}`);
        console.log(`[OpenRouterClient] Tools count: ${tools.length}`);

        const response = await fetch(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://github.com/Zenchant/rlm', // For OpenRouter rankings
                'X-Title': 'RLM Chat System',
            },
            body: JSON.stringify(payload),
        });

        console.log(`[OpenRouterClient] Response status: ${response.status}`);

        if (!response.ok) {
            // Include status code in error message for retry logic detection
            const errorBody = await response.json().catch(() => ({ error: 'Unknown error' }));
            throw new Error(
                `OpenRouter API error (${response.status}): ${JSON.stringify(errorBody)}`
            );
        }

        const data = await response.json();

        // Safety check for choices array
        if (!data.choices || !Array.isArray(data.choices) || data.choices.length === 0) {
            console.error('[OpenRouterClient] Invalid response format:', JSON.stringify(data));
            throw new Error(`OpenRouter API returned invalid response format: ${JSON.stringify(data)}`);
        }

        const choice = data.choices[0];

        console.log(`[OpenRouterClient] Response content length: ${choice.message.content?.length || 0}`);
        if (choice.message.tool_calls) {
            console.log(`[OpenRouterClient] Tool calls received: ${choice.message.tool_calls.length}`);
        }

        return {
            content: choice.message.content,
            toolCalls: choice.message.tool_calls,
            finishReason: choice.finish_reason,
            usage: {
                promptTokens: data.usage?.prompt_tokens || 0,
                completionTokens: data.usage?.completion_tokens || 0,
                totalTokens: data.usage?.total_tokens || 0,
            }
        };
    }
}

