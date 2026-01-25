import { readdir, readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import crypto from 'crypto';
import { ContextStore } from '../db/context-store';
import { SearchService } from '../search/search-service';
import { LLMClient, LLMConfig } from '../llm/types';
import { SubcallCache } from '../llm/subcall-cache';
import { Budget } from './budget';
import { resolveSandboxPath } from '../utils/sandbox-fs';

export class ToolRuntime {
    private searchService: SearchService;
    private cache: SubcallCache;

    constructor(
        private contextStore: ContextStore,
        private llmClient: LLMClient,
        private budget: Budget,
        private subModelConfig: LLMConfig
    ) {
        this.searchService = new SearchService(contextStore);
        this.cache = new SubcallCache();
    }

    // ... (list_entries, get_entry, etc remain the same) ...

    async list_files(sessionId: string, path: string = '.') {
        try {
            const fullPath = resolveSandboxPath(path);
            const files = await readdir(fullPath);
            return { files };
        } catch (error) {
            return { error: error instanceof Error ? error.message : 'Unknown error' };
        }
    }

    async read_file(sessionId: string, path: string) {
        try {
            const fullPath = resolveSandboxPath(path);
            const content = await readFile(fullPath, 'utf-8');
            
            // Source of Truth is on disk. 
            // We only store large chunks in RLM to enable 'search' and 'retrieval' 
            // if the file is eventually evicted from the main context.
            if (content.length > 4000) {
                const entry = await this.contextStore.addEntry({
                    sessionId,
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
            const fullPath = resolveSandboxPath(path);
            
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
            const diffSummary = this.generateDiffSummary(path, oldContent, content);
            await this.contextStore.addEntry({
                sessionId,
                type: 'system_meta',
                source: 'tool_runtime',
                text: diffSummary,
                meta: { 
                    path, 
                    operation: 'write_file',
                    isNewFile: oldContent === "",
                    charDelta: content.length - oldContent.length
                }
            });

            this.budget.recordSubcall(content.length, 0);
            return { success: true, path, diffSummary };
        } catch (error) {
            return { error: error instanceof Error ? error.message : 'Unknown error' };
        }
    }

    private generateDiffSummary(path: string, oldStr: string, newStr: string): string {
        if (oldStr === "") return `CREATED FILE: ${path} (${newStr.length} chars)`;
        
        const oldLines = oldStr.split('\n');
        const newLines = newStr.split('\n');
        
        return `UPDATED FILE: ${path}\n` +
               `- Previous length: ${oldStr.length} chars (${oldLines.length} lines)\n` +
               `- New length: ${newStr.length} chars (${newLines.length} lines)\n` +
               `- Change: ${newStr.length - oldStr.length > 0 ? '+' : ''}${newStr.length - oldStr.length} chars`;
    }
}
