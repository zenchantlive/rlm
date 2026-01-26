import { readdir, readFile, writeFile } from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';
import crypto from 'crypto';
import { ContextStore } from '../db/context-store';
import { SearchService } from '../search/search-service';
import { LLMClient, LLMConfig } from '../llm/types';
import { SubcallCache } from '../llm/subcall-cache';
import { Budget } from './budget';
import { resolveSandboxPath } from '../utils/sandbox-fs';
import { DiffService } from '../utils/diff-service';

const execAsync = promisify(exec);

export class ToolRuntime {
    private searchService: SearchService;
    private cache: SubcallCache;

    constructor(
        private contextStore: ContextStore,
        private llmClient: LLMClient,
        private budget: Budget,
        private subModelConfig: LLMConfig,
        public project: { projectId: string; rootPath: string }
    ) {
        this.searchService = new SearchService(contextStore);
        this.cache = new SubcallCache();
    }

    async context_stats(sessionId: string) {
        const stats = await this.contextStore.getStats(sessionId, this.project.projectId);
        console.log('[RLM TOOL] context_stats →', JSON.stringify(stats));
        return stats;
    }

    async list_entries(sessionId: string, type?: string, limit = 50, offset = 0, newest_first = true) {
        const entries = await this.contextStore.listEntries(sessionId, { 
            projectId: this.project.projectId,
            type, 
            limit, 
            offset, 
            newest_first 
        });
        console.log(`[RLM TOOL] list_entries(type=${type}, limit=${limit}) → ${entries.length} entries`);
        return entries;
    }

    async get_entry(sessionId: string, entryId: string, maxChars = 8000) {
        // Validate entryId - it must be a non-empty string
        if (!entryId || typeof entryId !== 'string' || entryId === 'undefined' || entryId === 'null') {
            console.log(`[RLM TOOL] get_entry(${entryId}) → INVALID: entryId must be a valid string obtained from list_entries, search_terms, or search_entries`);
            throw new Error(`Invalid entryId "${entryId}". You must first use list_entries, search_terms, or search_entries to get valid entry IDs.`);
        }

        const entry = await this.contextStore.getEntry(sessionId, entryId);
        if (!entry) {
            console.log(`[RLM TOOL] get_entry(${entryId}) → NOT FOUND`);
            return { error: `Entry with ID "${entryId}" not found. Use list_entries to see available entries.` };
        }

        const text = entry.text.length > maxChars
            ? entry.text.substring(0, maxChars) + '\n[TRUNCATED: content exceeds maxChars limit]'
            : entry.text;

        console.log(`[RLM TOOL] get_entry(${entryId}) → ${text.length} chars (type: ${entry.type})`);
        return text;
    }

    async get_entries(sessionId: string, entryIds: string[], maxCharsEach = 4000) {
        const entries = await this.contextStore.getEntriesByIds(sessionId, entryIds);
        return entries.map(e => ({
            entryId: e.entryId,
            type: e.type,
            text: e.text.length > maxCharsEach
                ? e.text.substring(0, maxCharsEach) + '\n[TRUNCATED]'
                : e.text
        }));
    }

    /**
     * Perform term-based search using Level 1 Index.
     * This is the preferred search method for keyword retrieval.
     */
    async search_terms(sessionId: string, query: string, limit = 20) {
        const results = await this.searchService.search(sessionId, this.project.projectId, query, limit);
        console.log(`[RLM TOOL] search_terms("${query}") → ${results.length} results`);
        return results;
    }

    /**
     * Perform fallback substring search directly against stored entries.
     * Use this when term-based search yields insufficient results.
     * Bypasses the index entirely for direct text matching.
     */
    async search_entries(sessionId: string, query: string, types?: string[], limit = 20) {
        // Explicit substring search bypassing index
        const entries = this.contextStore.searchEntriesSubstring(sessionId, this.project.projectId, query, types, limit);

        console.log(`[RLM TOOL_SEARCH] search_entries("${query}") → ${entries.length} results`);

        return entries.map(entry => ({
            entryId: entry.entryId,
            score: this.calculateSubstringScore(entry.text, query),
            terms: [], // No terms extracted for substring search
            turnId: entry.turnId,
            type: entry.type,
            snippet: this.extractSnippet(entry.text, query),
            metaPreview: {
                type: entry.type,
                turnId: entry.turnId,
                createdAt: entry.createdAt,
                charLen: entry.meta.charLen
            }
        }));
    }

    /**
     * Calculate a simple score for substring matches
     * Higher score for more occurrences and exact matches
     */
    private calculateSubstringScore(text: string, query: string): number {
        const lowerText = text.toLowerCase();
        const lowerQuery = query.toLowerCase();

        // Count occurrences
        let count = 0;
        let pos = 0;
        while ((pos = lowerText.indexOf(lowerQuery, pos)) !== -1) {
            count++;
            pos += lowerQuery.length;
        }

        // Base score of 5, plus 1 per additional occurrence
        return Math.min(5 + count, 10);
    }

    /**
     * Extract a snippet around the first match of the query
     */
    private extractSnippet(text: string, query: string, length = 200): string {
        const index = text.toLowerCase().indexOf(query.toLowerCase());
        if (index === -1) return text.substring(0, length);

        const start = Math.max(0, index - Math.floor(length / 2));
        const end = Math.min(text.length, start + length);
        let snippet = text.substring(start, end);

        if (start > 0) snippet = '...' + snippet;
        if (end < text.length) snippet = snippet + '...';

        return snippet;
    }

    async llm_query(sessionId: string, text: string, instruction: string, modelOverride?: string) {
        if (!this.budget.canMakeSubcall(text.length)) {
            throw new Error(`Budget exceeded or input too large: ${this.budget.getStatus()}`);
        }

        const model = modelOverride || this.subModelConfig.model;

        // Check cache
        const cached = await this.cache.get(text, instruction, model);
        if (cached) {
            console.log(`[RLM TOOL] llm_query(${text.length} chars) → CACHED result`);
            return { result: cached, cached: true };
        }

        console.log(`[RLM TOOL] llm_query calling SUB-AGENT with ${text.length} chars, instruction: "${instruction.substring(0, 50)}..."`);

        // Make sub-agent call
        const response = await this.llmClient.callSub([
            { role: 'system', content: 'You are a specialized sub-agent processing context chunks for a root agent.' },
            { role: 'user', content: `INSTRUCTION: ${instruction}\n\nCONTEXT:\n${text}` }
        ], { ...this.subModelConfig, model });

        const result = response.content || '';

        // Update budget and cache
        this.budget.recordSubcall(text.length, result.length);
        await this.cache.set(text, instruction, model, result);

        console.log(`[RLM TOOL] llm_query SUB-AGENT returned ${result.length} chars`);
        return { result, cached: false };
    }

    async window_entry(sessionId: string, entryId: string, start: number, length: number) {
        const entry = await this.contextStore.getEntry(sessionId, entryId);
        if (!entry) return null;

        return entry.text.substring(start, start + length);
    }

    async list_files(sessionId: string, path: string = '.') {
        try {
            const fullPath = resolveSandboxPath(path, this.project.rootPath);
            // Check if directory exists first to avoid ENOENT errors
            try {
                const files = await readdir(fullPath);
                return { files };
            } catch (err: unknown) {
                const error = err as NodeJS.ErrnoException;
                if (error.code === 'ENOENT') {
                    return { files: [] }; // Return empty list for non-existent directories
                }
                throw err;
            }
        } catch (error) {
            return { error: error instanceof Error ? error.message : 'Unknown error' };
        }
    }

    async run_shell(sessionId: string, command: string) {
        try {
            // 1. Basic security check: command must start with allowed base
            const ALLOWED_COMMANDS = ['node', 'bun', 'npm', 'ls', 'cat', 'mkdir', 'dir'];
            const baseCommand = command.split(' ')[0];
            
            if (!ALLOWED_COMMANDS.includes(baseCommand)) {
                return { 
                    error: `Command '${baseCommand}' is not allowed. Whitelist: ${ALLOWED_COMMANDS.join(', ')}` 
                };
            }

            // 2. Resolve project root for execution
            const projectRoot = resolveSandboxPath('.', this.project.rootPath);

            // 3. Execute with timeout
            console.log(`[RLM TOOL] run_shell: ${command} (in ${projectRoot})`);
            const { stdout, stderr } = await execAsync(command, { 
                cwd: projectRoot,
                timeout: 30000 // 30s limit
            });

            // 4. Log to context for history
            await this.contextStore.addEntry({
                sessionId,
                projectId: this.project.projectId,
                type: 'system_meta',
                source: 'run_shell',
                text: `SHELL EXEC: ${command}\nSTDOUT: ${stdout}\nSTDERR: ${stderr}`,
                meta: { command, operation: 'run_shell' }
            });

            return { stdout, stderr, success: true };
        } catch (error: any) {
            return { 
                error: error.message, 
                stdout: error.stdout, 
                stderr: error.stderr, 
                code: error.code 
            };
        }
    }

    private isBinaryFile(path: string): boolean {
        const binaryExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.pdf', '.zip', '.exe', '.dll', '.so', '.dylib', '.wasm'];
        const ext = path.toLowerCase().slice(path.lastIndexOf('.'));
        return binaryExtensions.includes(ext);
    }

    async read_file(sessionId: string, path: string) {
        try {
            if (this.isBinaryFile(path)) {
                return { status: "error", error: "Cannot read binary file as text. Only text-based source files are supported." };
            }

            const fullPath = resolveSandboxPath(path, this.project.rootPath);
            const content = await readFile(fullPath, 'utf-8');
            
            // Source of Truth is on disk. 
            // We only store large chunks in RLM to enable 'search' and 'retrieval' 
            // if the file is eventually evicted from the main context.
            if (content.length > 4000) {
                const entry = await this.contextStore.addEntry({
                    sessionId,
                    projectId: this.project.projectId,
                    type: 'doc_chunk',
                    source: 'tool_runtime',
                    text: content,
                    meta: { 
                        path, 
                        source: 'read_file', 
                        charLen: content.length,
                        tokenEst: Math.ceil(content.length / 4),
                        hash: crypto.createHash('sha256').update(content).digest('hex').slice(0, 16)
                    }
                });
                
                this.budget.recordSubcall(0, content.length);
                return { 
                    status: "stored_large", 
                    entryId: entry.entryId, 
                    message: `Large file (${content.length} chars) stored in RLM. Use get_entry("${entry.entryId}") to read.` 
                };
            }
            
            return { status: "read", content };
        } catch (error) {
            return { error: error instanceof Error ? error.message : 'Unknown error' };
        }
    }

        async write_file(sessionId: string, path: string, content: string) {
            try {
                if (this.isBinaryFile(path)) {
                    return { status: "error", error: "Cannot write binary data via write_file. Use a specialized tool for binary assets." };
                }
    
                const fullPath = resolveSandboxPath(path, this.project.rootPath);
                
                // 1. Capture state BEFORE change for RLM Memory (Diffing)
                let oldContent = "";
                try {
                    oldContent = await readFile(fullPath, 'utf-8');
                } catch {
                    oldContent = ""; // New file
                }
    
                // 2. Perform the write
                await writeFile(fullPath, content, 'utf-8');
                
                // 3. Store the DIFF in RLM (The "Story" of the file)
                // Use high-fidelity Unified Diff for existing files
                const isNewFile = oldContent === "";
                let diffContent = "";
                let entryType: 'system_meta' | 'file_diff' = 'system_meta';
    
                if (isNewFile) {
                    diffContent = `CREATED FILE: ${path} (${content.length} chars)`;
                    entryType = 'system_meta';
                } else {
                    diffContent = DiffService.createUnifiedDiff(path, oldContent, content);
                    
                    // If the diff is somehow larger than the file (massive rewrite), 
                    // we might want to store a summary instead, but for now we keep the diff 
                    // as it represents the literal 'evolution'.
                    entryType = 'file_diff';
                }
    
                const stats = !isNewFile ? DiffService.getDiffStats(diffContent) : { additions: 0, deletions: 0 };
                console.log(`[DEBUG] Diff stats for ${path}: +${stats.additions}, -${stats.deletions}`);
    
                await this.contextStore.addEntry({
                    sessionId,
                    projectId: this.project.projectId,
                    type: entryType,
                    source: 'tool_runtime',
                    text: diffContent,
                    meta: { 
                        path, 
                        operation: 'write_file',
                        isNewFile,
                        additions: stats.additions,
                        deletions: stats.deletions,
                        charDelta: content.length - oldContent.length,
                        charLen: diffContent.length,
                        tokenEst: Math.ceil(diffContent.length / 4),
                        hash: crypto.createHash('sha256').update(diffContent).digest('hex').slice(0, 16)
                    }
                });
    
                this.budget.recordSubcall(content.length, 0);
                return { 
                    success: true, 
                    path, 
                    additions: stats.additions, 
                    deletions: stats.deletions,
                    isNewFile,
                    summary: isNewFile ? diffContent : `Updated with ${stats.additions} additions and ${stats.deletions} deletions.`
                };
            } catch (error) {
                return { error: error instanceof Error ? error.message : 'Unknown error' };
            }
        }
    
            async task_initialize(sessionId: string, tasks: string[]) {
                try {
                    this.contextStore.initializeTasks(this.project.projectId, tasks);
                    console.log(`[RLM TOOL] task_initialize → ${tasks.length} tasks initialized for project ${this.project.projectId}`);
                    
                    // Sync to TODO.md for user visibility
                    await this.syncTaskRegistryToDisk();
                    
                    return { success: true, message: `Task registry initialized with ${tasks.length} tasks and synced to TODO.md.` };
                } catch (error) {
                    return { error: error instanceof Error ? error.message : 'Unknown error' };
                }
            }
        
            async task_get_next(sessionId: string) {
                try {
                    const task = this.contextStore.getNextTask(this.project.projectId);
                    if (!task) {
                        return { status: "no_pending_tasks", message: "All tasks are completed or registry is empty." };
                    }
                    console.log(`[RLM TOOL] task_get_next → ${task.description}`);
                    return { 
                        status: "success", 
                        taskId: task.taskId, 
                        description: task.description,
                        order: task.displayOrder
                    };
                } catch (error) {
                    return { error: error instanceof Error ? error.message : 'Unknown error' };
                }
            }
        
                async task_complete(sessionId: string, taskId: string) {
                    try {
                        this.contextStore.markTaskComplete(taskId);
                        console.log(`[RLM TOOL] task_complete → ${taskId}`);
                        
                        // Sync to TODO.md for user visibility
                        await this.syncTaskRegistryToDisk();
                        
                        return { success: true, message: `Task ${taskId} marked as complete and synced to TODO.md.` };
                    } catch (error) {
                        return { error: error instanceof Error ? error.message : 'Unknown error' };
                    }
                }
            
                async get_all_tasks(sessionId: string) {
                    try {
                        const tasks = this.contextStore.getAllTasks(this.project.projectId);
                        return { 
                            success: true, 
                            tasks: tasks.map(t => ({
                                id: t.taskId,
                                description: t.description,
                                status: t.status,
                                order: t.displayOrder
                            }))
                        };
                    } catch (error) {
                        return { error: error instanceof Error ? error.message : 'Unknown error' };
                    }
                }        
                /**
        
                 * Synchronize the SQLite task registry to the physical TODO.md file.
        
                 * This provides a "Live Checklist" for the user.
        
                 */
        
                    private async syncTaskRegistryToDisk(): Promise<void> {
        
                        // 1. Get ALL tasks for this project
        
                        // Note: Using raw DB for a quick specialized sync without broad refactor
        
                        const db = this.contextStore.rawDb; 
        
                        
        
                        interface TaskSummaryRow {
        
                        description: string;
        
                        status: string;
        
                    }
        
            
        
                    const rows = db.prepare('SELECT description, status FROM tasks WHERE project_id = ? ORDER BY display_order ASC').all(this.project.projectId) as TaskSummaryRow[];
        
                    
        
                    if (rows.length === 0) return;
        
            
        
                    // 2. Format as Markdown
        
                    let markdown = `# Project Checklist\n\n`;
        
                    rows.forEach((row) => {
        
                        const checkbox = row.status === 'done' ? '[x]' : '[ ]';
        
                        markdown += `- ${checkbox} ${row.description}\n`;
        
                    });
        
            
        
                    // 3. Write to TODO.md
        
                    const todoPath = resolveSandboxPath('TODO.md', this.project.rootPath);
        
                    await writeFile(todoPath, markdown, 'utf-8');
        
                    console.log(`[RLM TOOL] Synced ${rows.length} tasks to TODO.md`);
        
                }    private generateDiffSummary(path: string, oldStr: string, newStr: string): string {
        if (oldStr === "") return `CREATED FILE: ${path} (${newStr.length} chars)`;
        
        const oldLines = oldStr.split('\n');
        const newLines = newStr.split('\n');
        
        return `UPDATED FILE: ${path}\n` +
               `- Previous length: ${oldStr.length} chars (${oldLines.length} lines)\n` +
               `- New length: ${newStr.length} chars (${newLines.length} lines)\n` +
               `- Change: ${newStr.length - oldStr.length > 0 ? '+' : ''}${newStr.length - oldStr.length} chars`;
    }
}
