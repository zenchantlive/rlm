import path from 'path';
import crypto from 'crypto';
import { readFile } from 'fs/promises';
import { resolveSandboxPath } from '../utils/sandbox-fs';
import { getContextStore, ContextStore, RunBudget, ContextEntry } from '../db/context-store';
import { OpenRouterClient } from '../llm/openrouter-client';
import { LLMClient, LLMMessage, ToolDefinition } from '../llm/types';
import { ToolRuntime } from '../runtime/tool-runtime';
import { Budget } from '../runtime/budget';
import { extractFinalAnswer } from '../agent/final-parser';
import { 
    ROOT_SYSTEM_PROMPT, 
    CHAT_SYSTEM_PROMPT, 
    COMPACTION_PROMPT,
    SYSTEM_CORE,
    PLANNING_PROMPT,
    EXECUTION_PROMPT,
    REVISION_PROMPT,
    PIVOT_INJECTION
} from '../agent/prompts';
import { ExecutionMode } from './types';
import { REPL_TOOLS } from '../agent/tools';
import { IndexingService } from '../indexing/indexing-service';
import { CancellationToken, CancellationError } from './cancellation';
import {
    RLMRun,
    RLMEngineConfig,
    RLMRunResult,
    RunProgressCallback,
    RLMOperation
} from './types';

// Default budget configuration
const DEFAULT_BUDGET: RunBudget = {
    maxIterations: 50, // Increased to prevent premature cutoff, relying on prompt to stop loops
    maxSubcalls: 100,
    maxInputCharsPerSubcall: 200000,
    maxRuntimeMs: 300000, // 5 minutes
    usedIterations: 0,
    usedSubcalls: 0,
    usedInputChars: 0,
    usedOutputChars: 0,
    startTime: 0
};

// Default engine configuration
const DEFAULT_CONFIG: RLMEngineConfig = {
    rootModel: 'google/gemini-3-flash-preview',
    subModel: 'google/gemini-3-flash-preview',
    temperature: 0.7,
    defaultBudget: DEFAULT_BUDGET
};

    /**
 * RLMEngine orchestrates the Recursive Language Model conversation loop.
 * It manages the root agent, tool execution, and context growth.
 */
export class RLMEngine {
    private contextStore: ContextStore;
    private llmClient: LLMClient;
    private indexingService: IndexingService;
    private config: RLMEngineConfig;

    constructor(config?: Partial<RLMEngineConfig>) {
        // Merge with defaults
        this.config = { ...DEFAULT_CONFIG, ...config };

        // Get shared ContextStore instance
        this.contextStore = getContextStore();

        // Create LLM client
        this.llmClient = new OpenRouterClient();

        // Initialize indexing service
        this.indexingService = new IndexingService(this.contextStore);
    }

    /**
     * Detect execution mode from user query.
     * - Engineer mode: coding tasks, file operations, project work
     * - Chat mode: Q&A, explanations, clarifications
     */
    detectExecutionMode(query: string): ExecutionMode {
        const lowerQuery = query.toLowerCase().trim();

        // Check for explicit mode hints
        if (lowerQuery.startsWith('[engineer]') || lowerQuery.startsWith('[build]')) {
            return 'engineer';
        }
        if (lowerQuery.startsWith('[chat]') || lowerQuery.startsWith('[ask]')) {
            return 'chat';
        }

        // Engineer mode triggers
        const engineerTriggers = [
            // Action verbs for building/creating
            'build', 'create', 'make', 'implement', 'add', 'write', 'edit', 'modify',
            'fix', 'refactor', 'debug', 'optimize', 'design', 'architect', 'setup',
            'configure', 'deploy', 'install', 'update', 'change', 'remove', 'delete',
            // Project keywords
            'project', 'feature', 'component', 'function', 'class', 'api', 'endpoint',
            'database', 'test', 'spec', 'plan', 'todo', 'task',
            // File extensions
            '.ts', '.js', '.tsx', '.jsx', '.html', '.css', '.py', '.java', '.go', '.rs'
        ];

        for (const trigger of engineerTriggers) {
            if (lowerQuery.includes(trigger)) {
                return 'engineer';
            }
        }

        // Chat mode triggers (pure Q&A, no action needed)
        const chatTriggers = [
            // Question words
            'what is', 'what are', 'what does', 'what was', 'what\'s',
            'how to', 'how does', 'how can', 'how do', 'how is', 'how are',
            'why is', 'why does', 'why are', 'why did',
            'when is', 'when does', 'when did', 'when was',
            'where is', 'where does', 'where can',
            'who is', 'who are', 'who does',
            'which is', 'which are',
            // Clarification requests
            'explain', 'describe', 'help me understand', 'tell me about',
            'difference between', 'compare', 'versus', 'vs ',
            // General knowledge
            'define', 'meaning', 'definition', 'example'
        ];

        // Only trigger chat mode for short queries (<100 chars) with question patterns
        if (query.length < 100) {
            for (const trigger of chatTriggers) {
                if (lowerQuery.includes(trigger)) {
                    return 'chat';
                }
            }
        }

        // Default to engineer mode (safer for a coding assistant)
        return 'engineer';
    }

    /**
     * Get system prompt based on execution mode and project state.
     */
    async getSystemPrompt(mode: ExecutionMode, goal: string, toolRuntime: ToolRuntime, isPivot: boolean): Promise<string> {
        if (mode === 'chat') return CHAT_SYSTEM_PROMPT;

        const core = SYSTEM_CORE(goal);

        if (isPivot) return core + REVISION_PROMPT;

        // Check HARD STATE Task Registry to determine mission
        try {
            const nextTask = this.contextStore.getNextTask(toolRuntime.project.projectId);
            if (nextTask) {
                const missionNotice = `\n### [MISSION] YOUR CURRENT TASK IS: ${nextTask.description}\n` +
                                     `You MUST implement this task now. Use 'task_complete' with ID "${nextTask.taskId}" once done.\n`;
                return core + EXECUTION_PROMPT + missionNotice;
            }
        } catch (err) {
            console.error('[RLMEngine] Error fetching next task:', err);
        }

        return core + PLANNING_PROMPT;
    }

    /**
     * Initialize a new run with fresh budget and state.
     */
    initializeRun(sessionId: string, projectId: string, query: string): RLMRun {
        const runId = crypto.randomUUID();
        const now = Date.now();
        const mode = this.detectExecutionMode(query);

        return {
            runId,
            sessionId,
            projectId,
            query,
            mode,
            operations: [],
            budget: {
                ...this.config.defaultBudget,
                startTime: now
            },
            modelConfig: {
                rootModel: this.config.rootModel,
                subModel: this.config.subModel,
                temperature: this.config.temperature
            },
            status: 'running',
            startTime: now
        };
    }

    /**
     * Execute a complete RLM run.
     */
    async executeRun(
        sessionId: string,
        projectId: string,
        query: string,
        options?: {
            cancellationToken?: CancellationToken;
            onProgress?: RunProgressCallback;
            skipGating?: boolean;
        }
    ): Promise<RLMRunResult> {
        const onProgress = options?.onProgress;
        let run: RLMRun | undefined;
        let budget: Budget | undefined;
        let cancellationToken: CancellationToken | undefined;

        try {
            // 1. Resolve Project (Safely inside try)
            const project = this.contextStore.getProject(projectId);
            if (!project) {
                throw new Error(`Project not found: ${projectId}`);
            }

            // 2. Initialize Run
            run = this.initializeRun(sessionId, projectId, query);
            
            cancellationToken = options?.cancellationToken ?? new CancellationToken(
                this.config.defaultBudget.maxRuntimeMs
            );

            // 3. Create budget tracker
            budget = new Budget(run.budget);

            // 4. Create tool runtime with project scoping
            const toolRuntime = new ToolRuntime(
                this.contextStore,
                this.llmClient,
                budget,
                { model: this.config.subModel, temperature: 0.5 },
                { projectId: project.projectId, rootPath: project.rootPath }
            );

            // Emit run started event
            onProgress?.({
                type: 'run_started',
                data: { runId: run.runId, query }
            });

            // Check for immediate cancellation
            if (cancellationToken.isCancelled) {
                run.status = 'canceled';
            } else {
                // Main execution loop
                await this.runLoop(run, toolRuntime, budget, cancellationToken, onProgress, options?.skipGating);
            }
        } catch (error) {
            if (error instanceof CancellationError) {
                if (run) run.status = 'canceled';
            } else {
                if (run) {
                    run.status = 'error';
                    run.error = error instanceof Error ? error.message : 'Unknown error';
                }
                console.error('RLM run error:', error);
                
                // If we didn't even get to create a run, emit a high-level error
                if (!run) {
                    onProgress?.({
                        type: 'error',
                        data: { message: error instanceof Error ? error.message : 'Failed to initialize run' }
                    });
                }
            }
        } finally {
            // Cleanup cancellation token
            cancellationToken?.cleanup();
        }

        // Commit context entries if run completed successfully
        let entriesCreated: string[] = [];
        let indexSnapshotCreated = false;
        let compactionTriggered = false;

        // If run doesn't exist (failed at project resolution), return an empty result early
        if (!run) {
            throw new Error('Run initialization failed.');
        }

        if ((run.status === 'complete' || run.status === 'awaiting_approval') && run.finalAnswer) {
            // Note: Context commit should ideally be a single transaction
            // We'll wrap these in a transaction in commitRunToContext
            const commitResult = await this.commitRunToContext(
                sessionId,
                projectId,
                query,
                run.finalAnswer,
                run.runId
            );
            entriesCreated = commitResult.entriesCreated;
            indexSnapshotCreated = commitResult.indexSnapshotCreated;
            compactionTriggered = commitResult.compactionTriggered;
        }

        // Emit run finished event
        onProgress?.({
            type: 'run_finished',
            data: {
                runId: run.runId,
                status: run.status,
                totalTime: Date.now() - run.startTime
            }
        });

        // Store run trace
        this.contextStore.createRunTrace({
            sessionId,
            projectId,
            query,
            status: run.status,
            budget: budget ? budget.getConfig() : this.config.defaultBudget,
            operations: run.operations as RLMOperation[],
            modelConfig: run.modelConfig,
            finalAnswer: run.finalAnswer
        });

        return {
            run,
            entriesCreated,
            indexSnapshotCreated,
            compactionTriggered
        };
    }
    /**
     * Get the project anchor intent from context store.
     */
    private async getProjectAnchor(sessionId: string, projectId: string): Promise<string | null> {
        const entries = this.contextStore.listEntries(sessionId, {
            projectId,
            type: 'turn_user',
            limit: 1,
            newest_first: false // Oldest first is the original intent
        });
        return entries.length > 0 ? entries[0].text : null;
    }

    /**
     * Main RLM loop: call LLM → execute tools → check for FINAL → repeat.
     */
    private async runLoop(
        run: RLMRun,
        toolRuntime: ToolRuntime,
        budget: Budget,
        cancellationToken: CancellationToken,
        onProgress?: RunProgressCallback,
        skipGating?: boolean
    ): Promise<void> {
        // 1. Pivot Detection
        const pivotKeywords = ['actually', 'wait', 'change', 'new requirement', 'new task', 'stop', 'instead', 'different'];
        const isPivot = pivotKeywords.some(kw => run.query.toLowerCase().includes(kw));

        // 2. Resolve Project Anchor (Original Intent)
        const anchorGoal = await this.getProjectAnchor(run.sessionId, run.projectId) || run.query;

        // 3. Select System Prompt based on REAL state
        const systemPrompt = await this.getSystemPrompt(run.mode, anchorGoal, toolRuntime, isPivot);
        
        const messages: LLMMessage[] = [
            { role: 'system', content: systemPrompt }
        ];

        // 4. Inject PIVOT notice if needed
        if (isPivot) {
            messages.push({
                role: 'system',
                content: PIVOT_INJECTION
            });
        }

        const tools: ToolDefinition[] = REPL_TOOLS;

        while (!budget.isExceeded()) {
            // Check for cancellation before each iteration
            cancellationToken.throwIfCancelled();

            // Record iteration
            budget.recordIteration();
            run.budget = budget.getConfig();

            // Soft Limit / Loop Detection (at 15 iterations)
            if (run.budget.usedIterations === 15) {
                 messages.push({
                    role: 'system',
                    content: `[SYSTEM NOTICE] You have used 15 iterations.
                    - If you are stuck in a loop (e.g., calling 'list_files' repeatedly), STOP and ask the user for clarification.
                    - If you are making complex progress, you may continue, but please verify your strategy.`
                });
            }

            // Budget Pressure (approaching hard limit)
            const remainingIterations = run.budget.maxIterations - run.budget.usedIterations;
            if (remainingIterations <= 2) {
                messages.push({
                    role: 'system',
                    content: `WARNING: Critical iteration limit approaching (${remainingIterations} left). You MUST conclude your task immediately. Output FINAL(...) now.`
                });
            }

            // Call root LLM
            const response = await this.llmClient.callRoot(messages, tools, {
                model: run.modelConfig.rootModel,
                temperature: run.modelConfig.temperature,
                maxTokens: 4096 // Allow full-length responses
            });

            // DEBUG: Log LLM response (avoid logging actual content to prevent exposure)
            console.log('[RLMEngine] LLM response:', {
                hasContent: !!response.content,
                contentLength: response.content?.length || 0,
                toolCallsCount: response.toolCalls?.length || 0,
                toolCalls: response.toolCalls?.map(tc => tc.function.name) || [],
                finishReason: response.finishReason
            });

            // Check for FINAL answer in content
            if (response.content) {
                const finalAnswer = extractFinalAnswer(response.content);
                if (finalAnswer) {
                    console.log('[RLMEngine] FINAL answer found:', finalAnswer.substring(0, 100));
                    run.finalAnswer = finalAnswer;
                    run.status = 'complete';

                    onProgress?.({
                        type: 'final_answer',
                        data: { answer: finalAnswer }
                    });

                    return;
                }

                // Add assistant message to conversation
                messages.push({ role: 'assistant', content: response.content });
            }

            // Execute tool calls if present
            if (response.toolCalls && response.toolCalls.length > 0) {
                // Check cancellation before processing tools
                cancellationToken.throwIfCancelled();

                for (const toolCall of response.toolCalls) {
                    const operation = await this.executeToolCall(
                        run,
                        toolRuntime,
                        toolCall,
                        onProgress
                    );

                    // Add tool result to messages
                    messages.push({
                        role: 'tool',
                        content: JSON.stringify(operation.result),
                        tool_call_id: toolCall.id,
                        name: toolCall.function.name
                    });

                    // GATING LOGIC: If a spec or plan was written, PAUSE the loop.
                    if (toolCall.function.name === 'write_file' && !skipGating) {
                        const args = JSON.parse(toolCall.function.arguments);
                        const rawPath = args.path || '';
                        
                        // Robust path normalization
                        // 1. Standardize slashes
                        let p = rawPath.replace(/\\/g, '/');
                        // 2. Normalize traversal
                        p = path.normalize(p).replace(/\\/g, '/');
                        
                        // 3. Recursively strip prefixes
                        let normalizedPath = p;
                        let changed = true;
                        while (normalizedPath && changed) {
                            const original = normalizedPath;
                            normalizedPath = normalizedPath
                                .replace(/^\.\//, '')
                                .replace(/^\//, '')
                                .replace(/^workspace\//i, '');
                            changed = normalizedPath !== original;
                        }
                        
                        const lowerPath = normalizedPath.toLowerCase();

                        // ONLY gate on specs or plans. 
                        // Do NOT gate on TODO.md updates or general file writes.
                        const isPlanningFile = lowerPath.startsWith('specs/') || lowerPath.startsWith('plans/');

                        if (isPlanningFile) {
                            console.log(`[RLMEngine] Gating active: detected write to ${normalizedPath}. Pausing for approval.`);
                            run.status = 'awaiting_approval';
                            run.finalAnswer = `I have generated the ${lowerPath.startsWith('specs/') ? 'specification' : 'implementation plan'}. Please review it in the workspace and click **Approve & Execute** to proceed.`;
                            return; // Hard exit from runLoop
                        }
                    }
                }

                // AFTER tool calls, check if we were gated during tool execution
                if (run.status === 'awaiting_approval') {
                    return;
                }
            }

            // If no tool calls and no FINAL, something went wrong or LLM is being chatty
            if ((!response.toolCalls || response.toolCalls.length === 0) && !response.content?.includes('FINAL')) {
                messages.push({
                    role: 'user',
                    content: 'Please continue your analysis or provide FINAL(your answer).'
                });
            }
        }

        // Budget exceeded - Force a graceful exit
        if (run.status === 'running') {
            run.status = 'budget_exceeded';
            const fallbackAnswer = "I apologize, but I reached my maximum iteration limit before finding a complete answer. Based on the search steps performed, I was unable to conclude with a specific result. Please try refining your query with more specific keywords.";

            run.finalAnswer = fallbackAnswer;

            console.log('[RLMEngine] Budget exceeded. Providing fallback answer.');

            onProgress?.({
                type: 'final_answer',
                data: { answer: fallbackAnswer }
            });
        }
    }

    /**
     * Execute a single tool call and record the operation.
     */
    private async executeToolCall(
        run: RLMRun,
        toolRuntime: ToolRuntime,
        toolCall: { id: string; function: { name: string; arguments: string } },
        onProgress?: RunProgressCallback
    ): Promise<RLMOperation> {
        const startTime = Date.now();
        const toolName = toolCall.function.name;

        // Parse tool arguments
        let args: Record<string, unknown> = {};
        try {
            args = JSON.parse(toolCall.function.arguments);
        } catch {
            console.error('Failed to parse tool arguments:', toolCall.function.arguments);
        }

        onProgress?.({
            type: 'operation_started',
            data: { operation: toolName, params: args }
        });

        // Execute the tool
        let result: unknown;
        try {
            result = await this.dispatchToolCall(toolRuntime, run.sessionId, toolName, args);
        } catch (error) {
            result = { error: error instanceof Error ? error.message : 'Unknown error' };
        }

        const operation: RLMOperation = {
            type: toolName,
            params: args as Record<string, string | number | boolean | undefined>,
            result: undefined, // Will be set below
            timestamp: new Date().toISOString(),
            budgetUsed: {}, // ToolRuntime updates the budget object directly
            durationMs: Date.now() - startTime
        };

        // Re-mapping result to a safe type for RLMOperation
        if (typeof result === 'object' && result !== null) {
            operation.result = result as Record<string, unknown> | Array<unknown>;
        } else if (typeof result === 'string' || typeof result === 'number' || typeof result === 'boolean') {
            operation.result = result;
        }

        run.operations.push(operation);

        onProgress?.({
            type: 'operation_completed',
            data: { operation: toolName, result, duration: operation.durationMs }
        });

        return operation;
    }

    /**
     * Dispatch a tool call to the appropriate ToolRuntime method.
     */
    private async dispatchToolCall(
        toolRuntime: ToolRuntime,
        sessionId: string,
        toolName: string,
        args: Record<string, unknown>
    ): Promise<unknown> {
        switch (toolName) {
            case 'read_file':
                const readPath = args.path as string;
                if (readPath.toLowerCase().endsWith('todo.md')) {
                    // INTERCEPT: Return database state instead of file content
                    const tasks = this.contextStore.getAllTasks(toolRuntime.project.projectId);
                    if (tasks.length === 0) return { status: "read", content: "# TODO\n\nNo tasks initialized. Use 'task_initialize'." };
                    
                    let md = "# Project Checklist\n\n";
                    tasks.forEach(t => {
                        md += `- [${t.status === 'done' ? 'x' : ' '}] ${t.description}\n`;
                    });
                    return { status: "read", content: md };
                }
                return toolRuntime.read_file(
                    sessionId,
                    args.path as string
                );

            case 'write_file':
                const writePath = args.path as string;
                if (writePath.toLowerCase().endsWith('todo.md')) {
                    // INTERCEPT: Forbid manual writes
                    return { 
                        error: "Manual writes to TODO.md are FORBIDDEN. You must use 'task_initialize' or 'task_complete' to manage the project state." 
                    };
                }
                return toolRuntime.write_file(
                    sessionId,
                    args.path as string,
                    args.content as string
                );

            case 'run_shell':
                return toolRuntime.run_shell(
                    sessionId,
                    args.command as string
                );

            case 'context_stats':
                return toolRuntime.context_stats(sessionId);

            case 'list_entries':
                return toolRuntime.list_entries(
                    sessionId,
                    args.type as string | undefined,
                    args.limit as number | undefined,
                    args.offset as number | undefined,
                    args.newest_first as boolean | undefined
                );

            case 'get_entry':
                return toolRuntime.get_entry(
                    sessionId,
                    args.entryId as string,
                    args.maxChars as number | undefined
                );

            case 'get_entries':
                return toolRuntime.get_entries(
                    sessionId,
                    args.entryIds as string[],
                    args.maxCharsEach as number | undefined
                );

            case 'search_terms':
                return toolRuntime.search_terms(
                    sessionId,
                    args.query as string,
                    args.limit as number | undefined
                );

            case 'search_entries':
                return toolRuntime.search_entries(
                    sessionId,
                    args.query as string,
                    args.types as string[] | undefined,
                    args.limit as number | undefined
                );

            case 'llm_query':
                return toolRuntime.llm_query(
                    sessionId,
                    args.text as string,
                    args.instruction as string,
                    args.model as string | undefined
                );

            case 'window_entry':
                return toolRuntime.window_entry(
                    sessionId,
                    args.entryId as string,
                    args.start as number,
                    args.length as number
                );

            case 'list_files':
                return toolRuntime.list_files(
                    sessionId,
                    args.path as string | undefined
                );

            case 'read_file':
                return toolRuntime.read_file(
                    sessionId,
                    args.path as string
                );

            case 'write_file':
                return toolRuntime.write_file(
                    sessionId,
                    args.path as string,
                    args.content as string
                );

            case 'task_initialize':
                return toolRuntime.task_initialize(
                    sessionId,
                    args.tasks as string[]
                );

            case 'task_get_next':
                return toolRuntime.task_get_next(sessionId);

            case 'task_complete':
                return toolRuntime.task_complete(
                    sessionId,
                    args.taskId as string
                );

            case 'get_all_tasks':
                return toolRuntime.get_all_tasks(sessionId);

            default:
                throw new Error(`Unknown tool: ${toolName}`);
        }
    }

    /**
     * Commit run results to context store.
     */
    private async commitRunToContext(
        sessionId: string,
        projectId: string,
        userQuery: string,
        assistantAnswer: string,
        runId: string
    ): Promise<{
        entriesCreated: string[];
        indexSnapshotCreated: boolean;
        compactionTriggered: boolean;
    }> {
        const nextTurnId = this.contextStore.getNextTurnId(sessionId);
        const entriesCreated: string[] = [];
        let indexSnapshotCreated = false;
        let compactionTriggered = false;

        try {
            // Note: better-sqlite3 transactions are synchronous.
            // We use the transaction wrapper for the atomic parts.
            this.contextStore.runInTransaction(() => {
                // Add user entry
                const userEntry = this.contextStore.addEntrySync({
                    sessionId,
                    projectId,
                    type: 'turn_user',
                    turnId: nextTurnId,
                    source: 'chat',
                    text: userQuery,
                    meta: {
                        charLen: userQuery.length,
                        tokenEst: Math.ceil(userQuery.length / 4),
                        hash: crypto.createHash('sha256').update(userQuery).digest('hex').slice(0, 16),
                        runId
                    }
                });
                entriesCreated.push(userEntry.entryId);

                // Add assistant entry
                const assistantEntry = this.contextStore.addEntrySync({
                    sessionId,
                    projectId,
                    type: 'turn_assistant',
                    turnId: nextTurnId,
                    source: 'chat',
                    text: assistantAnswer,
                    meta: {
                        charLen: assistantAnswer.length,
                        tokenEst: Math.ceil(assistantAnswer.length / 4),
                        hash: crypto.createHash('sha256').update(assistantAnswer).digest('hex').slice(0, 16),
                        runId
                    }
                });
                entriesCreated.push(assistantEntry.entryId);
            });

            // Index snapshot trigger (every 10 turns)
            if (nextTurnId > 0 && nextTurnId % 10 === 0) {
                try {
                    await this.indexingService.buildConversationIndexSnapshot(
                        sessionId,
                        1,
                        nextTurnId
                    );
                    indexSnapshotCreated = true;
                } catch (error) {
                    console.error('Failed to create index snapshot:', error);
                }
            }

            // Compaction disabled - pure RLM approach
            // The root LLM uses tools to search/retrieve context on-demand
            // and calls sub-agents (llm_query) for just-in-time summarization
            // No pre-computed summaries needed per RLM paper
            compactionTriggered = false;

            return {
                entriesCreated,
                indexSnapshotCreated,
                compactionTriggered
            };
        } catch (error) {
            console.error('Failed to commit run to context:', error);
            throw error;
        }
    }

    /**
     * Compact the context by summarizing old turns.
     * Takes the oldest 20 turns that haven't been summarized yet.
     */
    private async compactContext(sessionId: string, projectId: string, runtime: ToolRuntime): Promise<void> {
        // Find segments that need compaction
        const compactionEntries = this.contextStore.listEntries(sessionId, {
            type: 'turn_user', // We use turn_user to identify turns
            limit: 200,
            newest_first: false // Oldest first
        });

        // Filter out entries that are already superseded
        // Explicitly type validTurns to avoid 'never[]' inference
        const validTurns: ContextEntry[] = compactionEntries.filter(e => !e.meta.supersededBy);

        if (validTurns.length < 20) {
            return; // Not enough turns to compact
        }

        const turnsToCompact: ContextEntry[] = validTurns.slice(0, 20);
        const fromTurnId = turnsToCompact[0].turnId!;
        const toTurnId = turnsToCompact[turnsToCompact.length - 1].turnId!;

        // Get all related entries in this turn range (assistant turns too)
        const fullEntries = this.contextStore.getEntriesInTurnRange(sessionId, fromTurnId, toTurnId);
        const combinedText = fullEntries
            .map(e => `${e.type === 'turn_user' ? 'User' : 'Assistant'}: ${e.text}`)
            .join('\n\n');

        // Call sub-agent for summarization
        const queryResponse = await runtime.llm_query(
            sessionId,
            combinedText,
            COMPACTION_PROMPT
        ) as { result: string; cached: boolean };

        const summaryText = queryResponse.result;

        if (typeof summaryText !== 'string') {
            throw new Error('Compaction failed: sub-agent did not return a string');
        }

        // Save summary and mark entries as superseded
        this.contextStore.runInTransaction(() => {
            const summaryEntry = this.contextStore.addEntrySync({
                sessionId,
                projectId,
                type: 'summary',
                source: 'compaction_engine',
                text: summaryText,
                meta: {
                    fromTurnId,
                    toTurnId,
                    coveredEntryIds: fullEntries.map(e => e.entryId),
                    charLen: summaryText.length,
                    tokenEst: Math.ceil(summaryText.length / 4),
                    hash: crypto.createHash('sha256').update(summaryText).digest('hex').slice(0, 16)
                }
            });

            // Mark original entries as superseded
            for (const entry of fullEntries) {
                const updatedMeta = { ...entry.meta, supersededBy: summaryEntry.entryId };
                this.contextStore.updateEntryMetaSync(entry.entryId, updatedMeta);
            }
        });

        console.log(`Compacted turns ${fromTurnId}-${toTurnId} for session ${sessionId}`);
    }

    /**
     * Cleanup engine resources.
     */
    cleanup(): void {
        // Nothing to clean up currently
    }

    /**
     * Public API: Manually trigger context compaction.
     * This is called by the compaction API endpoint.
     */
    async compactContextManual(
        sessionId: string,
        force: boolean = false
    ): Promise<{
        compacted: boolean;
        summaryEntryId?: string;
        fromTurnId?: number;
        toTurnId?: number;
    }> {
        const contextStore = getContextStore();

        // 1. Resolve Session to get ProjectId
        const session = contextStore.getSession(sessionId);
        if (!session) return { compacted: false };
        const projectId = session.projectId;

        // 2. Check if compaction is needed (Scoped to Project)
        const stats = contextStore.getStats(sessionId, projectId);
        const COMPACTION_THRESHOLD = 50000; // 50k chars

        if (!force && stats.totalChars <= COMPACTION_THRESHOLD) {
            return { compacted: false };
        }

        // 3. Find manual entries (Scoped to Project)
        const manualEntries = contextStore.listEntries(sessionId, {
            projectId,
            type: 'turn_user',
            limit: 1,
            newest_first: true
        });

        if (manualEntries.length === 0) {
            return { compacted: false };
        }

        // Create a budget-isolated tool runtime for compaction
        const compactionBudget = new Budget({ ...DEFAULT_BUDGET, maxSubcalls: 5 });
        const compactionRuntime = new ToolRuntime(
            contextStore,
            this.llmClient,
            compactionBudget,
            { model: this.config.subModel, temperature: 0.3 },
            { projectId, rootPath: '.' }
        );

        // Call private compaction logic
        await this.compactContext(sessionId, projectId, compactionRuntime);

        // Find the summary entry we just created (Scoped to Project)
        const summaryEntries = contextStore.listEntries(sessionId, {
            projectId,
            type: 'summary',
            limit: 1,
            newest_first: true
        });

        if (summaryEntries.length > 0) {
            const summary = summaryEntries[0];
            return {
                compacted: true,
                summaryEntryId: summary.entryId,
                fromTurnId: typeof summary.meta.fromTurnId === 'number' ? summary.meta.fromTurnId : undefined,
                toTurnId: typeof summary.meta.toTurnId === 'number' ? summary.meta.toTurnId : undefined
            };
        }

        return { compacted: false };
    }
}

// Singleton instance
let _instance: RLMEngine | null = null;

/**
 * Get the shared RLMEngine instance (lazy singleton).
 */
export function getRLMEngine(config?: Partial<RLMEngineConfig>): RLMEngine {
    if (!_instance) {
        _instance = new RLMEngine(config);
    }
    return _instance;
}

/**
 * Reset the RLMEngine singleton (for testing).
 */
export function resetRLMEngine(): void {
    _instance?.cleanup();
    _instance = null;
}