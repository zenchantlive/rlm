import { ToolDefinition } from '../llm/types';

/**
 * Tool Definitions for the Root Agent REPL
 */
export const REPL_TOOLS: ToolDefinition[] = [
    {
        name: 'context_stats',
        description: 'Get summary statistics of the current session context (total chars, entry counts, etc.)',
        parameters: {
            type: 'object',
            properties: {}
        }
    },
    {
        name: 'list_entries',
        description: 'List context entries with metadata including their entryId. Returns entryIds that can be used with get_entry. Use this when searches return 0 results to see what entries exist.',
        parameters: {
            type: 'object',
            properties: {
                type: { type: 'string', enum: ['doc_chunk', 'turn_user', 'turn_assistant', 'summary', 'index_v1', 'system_meta'], description: 'Filter by entry type. Use "doc_chunk" for uploaded files.' },
                limit: { type: 'integer', default: 50 },
                offset: { type: 'integer', default: 0 },
                newest_first: { type: 'boolean', default: true }
            }
        }
    },
    {
        name: 'get_entry',
        description: 'Retrieve the full text content of a specific entry by its ID. IMPORTANT: The entryId must be obtained from list_entries, search_terms, or search_entries - never invent IDs.',
        parameters: {
            type: 'object',
            properties: {
                entryId: { type: 'string', description: 'Entry ID obtained from list_entries, search_terms, or search_entries' },
                maxChars: { type: 'integer', default: 8000 }
            },
            required: ['entryId']
        }
    },
    {
        name: 'get_entries',
        description: 'Retrieve the text content of multiple entries at once.',
        parameters: {
            type: 'object',
            properties: {
                entryIds: { type: 'array', items: { type: 'string' } },
                maxCharsEach: { type: 'integer', default: 4000 }
            },
            required: ['entryIds']
        }
    },
    {
        name: 'search_terms',
        description: 'Perform a fast, term-based search using the Level 1 Index. Preferred for keyword retrieval.',
        parameters: {
            type: 'object',
            properties: {
                query: { type: 'string' },
                limit: { type: 'integer', default: 20 }
            },
            required: ['query']
        }
    },
    {
        name: 'search_entries',
        description: 'Perform a fallback substring/regex search when term-based search is insufficient.',
        parameters: {
            type: 'object',
            properties: {
                query: { type: 'string' },
                types: { type: 'array', items: { type: 'string' } },
                limit: { type: 'integer', default: 20 }
            },
            required: ['query']
        }
    },
    {
        name: 'llm_query',
        description: 'Delegate heavy context processing to a sub-agent. Useful for summarization or fact extraction from large chunks.',
        parameters: {
            type: 'object',
            properties: {
                text: { type: 'string', description: 'The context text to process' },
                instruction: { type: 'string', description: 'What the sub-agent should do with the text' },
                model: { type: 'string', description: 'Optional model override' }
            },
            required: ['text', 'instruction']
        }
    },
    {
        name: 'window_entry',
        description: 'Retrieve a specific window of text from a large entry.',
        parameters: {
            type: 'object',
            properties: {
                entryId: { type: 'string' },
                start: { type: 'integer' },
                length: { type: 'integer' }
            },
            required: ['entryId', 'start', 'length']
        }
    },
    {
        name: 'list_files',
        description: 'List files in the current working directory or a specified subdirectory of the project.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative path to list (default: ".")' }
            }
        }
    },
    {
        name: 'read_file',
        description: 'Read a file. If small, returns content. If large (>2000 chars), stores in context and returns entryId.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative path to the file.' }
            },
            required: ['path']
        }
    },
    {
        name: 'write_file',
        description: 'Write content to a file. Overwrites existing content. Creates a context entry for history.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative path to the file.' },
                content: { type: 'string', description: 'The full content to write.' }
            },
            required: ['path', 'content']
        }
    },
    {
        name: 'run_shell',
        description: 'Execute a terminal command within the project workspace. Restricted to node, bun, npm, ls, cat, and mkdir.',
        parameters: {
            type: 'object',
            properties: {
                command: { type: 'string', description: 'The command string to execute.' }
            },
            required: ['command']
        }
    },
    {
        name: 'task_initialize',
        description: 'Initialize the project task registry. This overwrites any existing tasks. Use this during the planning phase to lock in your implementation steps.',
        parameters: {
            type: 'object',
            properties: {
                tasks: { 
                    type: 'array', 
                    items: { type: 'string' },
                    description: 'List of task descriptions in implementation order.' 
                }
            },
            required: ['tasks']
        }
    },
    {
        name: 'task_get_next',
        description: 'Retrieve your current active task from the registry. Always call this at the start of an execution turn to ensure you are working on the right objective.',
        parameters: {
            type: 'object',
            properties: {}
        }
    },
    {
        name: 'task_complete',
        description: 'Mark the current active task as completed in the database. Call this immediately after finishing a checklist item.',
        parameters: {
            type: 'object',
            properties: {
                taskId: { type: 'string', description: 'The UUID of the task being completed.' }
            },
            required: ['taskId']
        }
    },
    {
        name: 'get_all_tasks',
        description: 'Retrieve the entire project checklist from the database.',
        parameters: {
            type: 'object',
            properties: {}
        }
    }
];
