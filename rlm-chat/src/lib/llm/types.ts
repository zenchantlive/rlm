/**
 * Types for LLM Provider Abstraction
 */

export type MessageRole = 'system' | 'user' | 'assistant' | 'tool';

export interface LLMMessage {
    role: MessageRole;
    content: string;
    name?: string;
    tool_call_id?: string;
}

export interface ToolDefinition {
    name: string;
    description: string;
    parameters: Record<string, unknown>; // JSON Schema
}

export interface ToolCall {
    id: string;
    type: 'function';
    function: {
        name: string;
        arguments: string; // JSON string
    };
}

export interface LLMResponse {
    content?: string;
    toolCalls?: ToolCall[];
    finishReason: string;
    usage: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
}

export interface LLMConfig {
    model: string;
    temperature?: number;
    maxTokens?: number;
    provider?: 'openrouter' | 'openai' | 'anthropic';
}

export interface LLMClient {
    /**
     * Call the root agent (with tool support)
     */
    callRoot(messages: LLMMessage[], tools: ToolDefinition[], config: LLMConfig): Promise<LLMResponse>;

    /**
     * Call a sub-agent (stateless processing)
     */
    callSub(messages: LLMMessage[], config: LLMConfig): Promise<LLMResponse>;
}
