import Database from 'better-sqlite3';
import { MigrationManager } from './migrations';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface ContextMeta {
    charLen: number;
    tokenEst: number;
    hash: string;
    coveredEntryIds?: string[];
    supersededBy?: string;
    chunkIndex?: number;
    totalChunks?: number;
    [key: string]: string | number | string[] | boolean | undefined;
}

export interface Project {
    projectId: string;
    name: string;
    rootPath: string;
    createdAt: string;
}

export interface Session {
    sessionId: string;
    projectId: string;
    createdAt: string;
    activeContextVersion: number;
}

export interface ContextEntry {
    entryId: string;
    sessionId: string;
    projectId: string;
    createdAt: string;
    type: 'doc_chunk' | 'turn_user' | 'turn_assistant' | 'summary' | 'index_v1' | 'system_meta' | 'file_diff';
    turnId?: number;
    source: string;
    text: string;
    meta: ContextMeta;
}

export interface RunBudget {
    maxIterations: number;
    maxSubcalls: number;
    maxInputCharsPerSubcall: number;
    maxRuntimeMs: number;
    usedIterations: number;
    usedSubcalls: number;
    usedInputChars: number;
    usedOutputChars: number;
    startTime: number;
}

export interface RunOperation {
    type: string;
    params: Record<string, string | number | boolean | undefined>;
    result?: string | number | boolean | Record<string, unknown> | Array<unknown>;
    timestamp: string;
    budgetUsed: {
        subcalls?: number;
        inputChars?: number;
        outputChars?: number;
    };
    durationMs?: number;
}

export interface ModelConfig {
    rootModel: string;
    subModel: string;
    temperature?: number;
    maxTokens?: number;
}

export interface RunTrace {
    runId: string;
    sessionId: string;
    projectId: string;
    startedAt: string;
    endedAt?: string;
    query: string;
    status: 'running' | 'complete' | 'error' | 'canceled' | 'budget_exceeded' | 'awaiting_approval';
    budget: RunBudget;
    operations: RunOperation[];
    modelConfig: ModelConfig;
    finalAnswer?: string;
}

export interface ContextStats {
    totalChars: number;
    entryCount: number;
    countsByType: Record<string, number>;
    newestTurnId?: number;
    newestEntryId?: string;
}

export interface ListEntriesOptions {
    projectId: string; // MANDATORY for vault isolation
    type?: string;
    limit?: number;
    offset?: number;
    newest_first?: boolean;
}

export type TaskStatus = 'pending' | 'done';

export interface Task {
    taskId: string;
    projectId: string;
    description: string;
    status: TaskStatus;
    displayOrder: number;
    createdAt: string;
}

/**
 * Database row types for tasks
 */
interface TaskRow {
    task_id: string;
    project_id: string;
    description: string;
    status: string;
    display_order: number;
    created_at: string;
}

/**
 * Database row types for context_entries
 */
interface ContextEntryRow {
    entry_id: string;
    session_id: string;
    project_id: string;
    created_at: string;
    type: ContextEntry['type'];
    turn_id: number | null;
    source: string;
    text: string;
    meta: string; // JSON string
}

/**
 * Database row types for run_traces
 */
interface RunTraceRow {
    run_id: string;
    session_id: string;
    project_id: string;
    started_at: string;
    ended_at: string | null;
    query: string;
    status: RunTrace['status'];
    budget: string; // JSON string
    operations: string; // JSON string
    model_config: string; // JSON string
    final_answer: string | null;
}

/**
 * Database row types for projects
 */
interface ProjectRow {
    project_id: string;
    name: string;
    root_path: string;
    created_at: string;
}

/**
 * Database row types for sessions
 */
interface SessionRow {
    session_id: string;
    project_id: string;
    created_at: string;
    active_context_version: number;
}

export class ContextStore {
    private db: Database.Database;

    constructor(dbPath: string = './data/rlm-chat.db') {
        // Ensure data directory exists (skip for in-memory DB)
        if (dbPath !== ':memory:') {
            const dataDir = path.dirname(dbPath);
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
            }
        }

        this.db = new Database(dbPath);

        // Run migrations to ensure schema is up to date
        try {
            const migrationsDir = path.join(process.cwd(), 'src/lib/db/migrations');
            const migrationManager = new MigrationManager(dbPath, migrationsDir);
            migrationManager.migrate();
            // Enable foreign keys for cascading deletes
            this.db.pragma('foreign_keys = ON');
        } catch (error) {
            console.error('Migration failed:', error);
            throw error;
        }
    }

    // Project operations
    createProject(name: string, rootPath: string): Project {
        const projectId = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const stmt = this.db.prepare(`
            INSERT INTO projects (project_id, name, root_path, created_at)
            VALUES (?, ?, ?, ?)
        `);
        stmt.run(projectId, name, rootPath, createdAt);

        return { projectId, name, rootPath, createdAt };
    }

    listProjects(): Project[] {
        const stmt = this.db.prepare('SELECT * FROM projects ORDER BY created_at DESC');
        const rows = stmt.all() as ProjectRow[];
        return rows.map(row => ({
            projectId: row.project_id,
            name: row.name,
            rootPath: row.root_path,
            createdAt: row.created_at
        }));
    }

    getProject(projectId: string): Project | null {
        const stmt = this.db.prepare('SELECT * FROM projects WHERE project_id = ?');
        const row = stmt.get(projectId) as ProjectRow | undefined;
        if (!row) return null;
        return {
            projectId: row.project_id,
            name: row.name,
            rootPath: row.root_path,
            createdAt: row.created_at
        };
    }

    // Context entry operations
    private generateHash(text: string): string {
        return crypto.createHash('sha256').update(text).digest('hex');
    }

    private validateEntry(entry: Omit<ContextEntry, 'entryId' | 'createdAt'>): void {
        const validTypes = ['doc_chunk', 'turn_user', 'turn_assistant', 'summary', 'index_v1', 'system_meta', 'file_diff'];
        if (!validTypes.includes(entry.type)) {
            throw new Error(`Invalid entry type: ${entry.type}`);
        }

        if (!entry.projectId) {
            throw new Error('projectId is required for all entries');
        }

        if ((entry.type === 'turn_user' || entry.type === 'turn_assistant') && entry.turnId === undefined) {
            throw new Error(`turnId is required for type: ${entry.type}`);
        }

        if (entry.text.length === 0) {
            throw new Error('Entry text cannot be empty');
        }
    }

    async chunkDocument(sessionId: string, projectId: string, text: string, source: string, chunkSize = 200000): Promise<string[]> {
        const entryIds: string[] = [];
        const totalLen = text.length;

        for (let i = 0; i < totalLen; i += chunkSize) {
            const chunk = text.substring(i, i + chunkSize);
            const entry = await this.addEntry({
                sessionId,
                projectId,
                type: 'doc_chunk',
                source,
                text: chunk,
                meta: {
                    charLen: chunk.length,
                    tokenEst: Math.ceil(chunk.length / 4),
                    hash: this.generateHash(chunk),
                    chunkIndex: Math.floor(i / chunkSize),
                    totalChunks: Math.ceil(totalLen / chunkSize)
                }
            });
            entryIds.push(entry.entryId);
        }

        return entryIds;
    }

    async addEntry(entry: Omit<ContextEntry, 'entryId' | 'createdAt'>): Promise<ContextEntry> {
        this.validateEntry(entry);

        const entryId = crypto.randomUUID();
        const createdAt = new Date().toISOString();

        // Generate defaults and merge with provided meta
        const meta: ContextMeta = {
            ...entry.meta,
            hash: entry.meta.hash ?? this.generateHash(entry.text),
            charLen: (entry.meta.charLen as number) ?? entry.text.length,
            tokenEst: (entry.meta.tokenEst as number) ?? Math.ceil(entry.text.length / 4),
        };

        const fullEntry: ContextEntry = {
            ...entry,
            entryId,
            createdAt,
            meta
        };

        const stmt = this.db.prepare(`
            INSERT INTO context_entries (entry_id, session_id, project_id, created_at, type, turn_id, source, text, meta)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
            entryId,
            entry.sessionId,
            entry.projectId,
            createdAt,
            entry.type,
            entry.turnId ?? null,
            entry.source,
            entry.text,
            JSON.stringify(meta)
        );

        return fullEntry;
    }

    /**
     * Synchronous version of addEntry for use within transactions.
     */
    addEntrySync(entry: Omit<ContextEntry, 'entryId' | 'createdAt'>): ContextEntry {
        this.validateEntry(entry);

        const entryId = crypto.randomUUID();
        const createdAt = new Date().toISOString();

        const meta: ContextMeta = {
            ...entry.meta,
            hash: entry.meta.hash ?? this.generateHash(entry.text),
            charLen: (entry.meta.charLen as number) ?? entry.text.length,
            tokenEst: (entry.meta.tokenEst as number) ?? Math.ceil(entry.text.length / 4),
        };

        const fullEntry: ContextEntry = {
            ...entry,
            entryId,
            createdAt,
            meta
        };

        const stmt = this.db.prepare(`
            INSERT INTO context_entries (entry_id, session_id, project_id, created_at, type, turn_id, source, text, meta)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
            entryId,
            entry.sessionId,
            entry.projectId,
            createdAt,
            entry.type,
            entry.turnId ?? null,
            entry.source,
            entry.text,
            JSON.stringify(meta)
        );

        return fullEntry;
    }

    /**
     * Synchronous update of entry metadata.
     */
    updateEntryMetaSync(entryId: string, meta: ContextMeta): void {
        const stmt = this.db.prepare(`
            UPDATE context_entries SET meta = ? WHERE entry_id = ?
        `);
        stmt.run(JSON.stringify(meta), entryId);
    }

    // Session management
    createSession(sessionId: string, projectId: string): Session {
        const createdAt = new Date().toISOString();
        const stmt = this.db.prepare(`
            INSERT INTO sessions (session_id, project_id, created_at, active_context_version)
            VALUES (?, ?, ?, 1)
        `);
        stmt.run(sessionId, projectId, createdAt);

        return {
            sessionId,
            projectId,
            createdAt,
            activeContextVersion: 1
        };
    }

    /**
     * Delete a session and all its data (cascades context_entries and run_traces).
     */
    deleteSession(sessionId: string): void {
        const stmt = this.db.prepare('DELETE FROM sessions WHERE session_id = ?');
        stmt.run(sessionId);
    }

    getSession(sessionId: string): Session | null {
        const stmt = this.db.prepare('SELECT * FROM sessions WHERE session_id = ?');
        const row = stmt.get(sessionId) as SessionRow | undefined;
        if (!row) return null;

        return {
            sessionId: row.session_id,
            projectId: row.project_id,
            createdAt: row.created_at,
            activeContextVersion: row.active_context_version
        };
    }

    getEntry(sessionId: string, entryId: string): ContextEntry | null {
        const stmt = this.db.prepare(`
            SELECT * FROM context_entries
            WHERE session_id = ? AND entry_id = ?
        `);
        const row = stmt.get(sessionId, entryId) as ContextEntryRow | undefined;
        if (!row) return null;

        return this.rowToContextEntry(row);
    }

    listEntries(sessionId: string, options: ListEntriesOptions): ContextEntry[] {
        const { projectId, type, limit = 50, offset = 0, newest_first = true } = options;

        let sql = 'SELECT * FROM context_entries WHERE session_id = ? AND project_id = ?';
        const params: (string | number)[] = [sessionId, projectId];

        if (type) {
            if (type.includes(',')) {
                const types = type.split(',').map(t => t.trim());
                const placeholders = types.map(() => '?').join(',');
                sql += ` AND type IN (${placeholders})`;
                params.push(...types);
            } else {
                sql += ' AND type = ?';
                params.push(type);
            }
        }

        sql += ` ORDER BY created_at ${newest_first ? 'DESC' : 'ASC'}`;
        sql += ' LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const stmt = this.db.prepare(sql);
        const rows = stmt.all(...params) as ContextEntryRow[];

        return rows.map(row => this.rowToContextEntry(row));
    }

    getEntriesByIds(sessionId: string, entryIds: string[]): ContextEntry[] {
        if (entryIds.length === 0) return [];

        const placeholders = entryIds.map(() => '?').join(',');
        const sql = `
            SELECT * FROM context_entries
            WHERE session_id = ? AND entry_id IN (${placeholders})
            ORDER BY created_at ASC
        `;

        const stmt = this.db.prepare(sql);
        const rows = stmt.all(sessionId, ...entryIds) as ContextEntryRow[];

        return rows.map(row => this.rowToContextEntry(row));
    }

    getEntriesInTurnRange(sessionId: string, fromTurnId: number, toTurnId: number): ContextEntry[] {
        const stmt = this.db.prepare(`
            SELECT * FROM context_entries
            WHERE session_id = ? AND turn_id BETWEEN ? AND ?
            ORDER BY created_at ASC
        `);
        const rows = stmt.all(sessionId, fromTurnId, toTurnId) as ContextEntryRow[];
        return rows.map(row => this.rowToContextEntry(row));
    }

    getEntriesByType(sessionId: string, type: string): ContextEntry[] {
        const stmt = this.db.prepare(`
            SELECT * FROM context_entries
            WHERE session_id = ? AND type = ?
            ORDER BY created_at ASC
        `);
        const rows = stmt.all(sessionId, type) as ContextEntryRow[];
        return rows.map(row => this.rowToContextEntry(row));
    }

    // Search operations
    searchEntriesSubstring(sessionId: string, projectId: string, query: string, types?: string[], limit = 20): ContextEntry[] {
        let sql = 'SELECT * FROM context_entries WHERE session_id = ? AND project_id = ?';
        const params: (string | number)[] = [sessionId, projectId];

        if (types && types.length > 0) {
            const typePlaceholders = types.map(() => '?').join(',');
            sql += ` AND type IN (${typePlaceholders})`;
            params.push(...types);
        }

        // Simple substring search in text field
        sql += ' AND text LIKE ?';
        params.push(`%${query}%`);

        sql += ' ORDER BY created_at DESC LIMIT ?';
        params.push(limit);

        const stmt = this.db.prepare(sql);
        const rows = stmt.all(...params) as ContextEntryRow[];
        return rows.map(row => this.rowToContextEntry(row));
    }

    // Stats and analytics
    getStats(sessionId: string, projectId?: string): ContextStats {
        // Get total stats
        let sql = 'SELECT COUNT(*) as entry_count, SUM(LENGTH(text)) as total_chars, MAX(turn_id) as newest_turn_id, MAX(entry_id) as newest_entry_id FROM context_entries WHERE session_id = ?';
        const params: string[] = [sessionId];

        if (projectId) {
            sql += ' AND project_id = ?';
            params.push(projectId);
        }

        const totalStats = this.db.prepare(sql).get(...params) as { entry_count: number; total_chars: number | null; newest_turn_id: number | null; newest_entry_id: string | null };

        // Get counts by type
        let typeSql = 'SELECT type, COUNT(*) as count FROM context_entries WHERE session_id = ?';
        const typeParams: string[] = [sessionId];

        if (projectId) {
            typeSql += ' AND project_id = ?';
            typeParams.push(projectId);
        }

        typeSql += ' GROUP BY type';

        const typeCounts = this.db.prepare(typeSql).all(...typeParams) as { type: string; count: number }[];

        const countsByType: Record<string, number> = {};
        typeCounts.forEach(row => {
            countsByType[row.type] = row.count;
        });

        return {
            totalChars: totalStats.total_chars ?? 0,
            entryCount: totalStats.entry_count ?? 0,
            countsByType,
            newestTurnId: totalStats.newest_turn_id ?? undefined,
            newestEntryId: totalStats.newest_entry_id ?? undefined
        };
    }

    // Utility methods
    getNextTurnId(sessionId: string): number {
        const result = this.db.prepare(`
            SELECT COALESCE(MAX(turn_id), 0) + 1 as next_turn_id
            FROM context_entries
            WHERE session_id = ?
        `).get(sessionId) as { next_turn_id: number };

        return result.next_turn_id;
    }

    // Run trace operations
    createRunTrace(run: Omit<RunTrace, 'runId' | 'startedAt'>): RunTrace {
        const runId = crypto.randomUUID();
        const startedAt = new Date().toISOString();

        const stmt = this.db.prepare(`
            INSERT INTO run_traces (run_id, session_id, project_id, started_at, query, status, budget, operations, model_config, final_answer, ended_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
            runId,
            run.sessionId,
            run.projectId,
            startedAt,
            run.query,
            run.status,
            JSON.stringify(run.budget),
            JSON.stringify(run.operations),
            JSON.stringify(run.modelConfig),
            run.finalAnswer ?? null,
            run.endedAt ?? null
        );

        return {
            ...run,
            runId,
            startedAt
        };
    }

    updateRunTrace(runId: string, updates: Partial<Pick<RunTrace, 'status' | 'endedAt' | 'finalAnswer' | 'operations'>>): void {
        const setParts: string[] = [];
        const params: (string | number | null)[] = [];

        if (updates.status !== undefined) {
            setParts.push('status = ?');
            params.push(updates.status);
        }

        if (updates.endedAt !== undefined) {
            setParts.push('ended_at = ?');
            params.push(updates.endedAt);
        }

        if (updates.finalAnswer !== undefined) {
            setParts.push('final_answer = ?');
            params.push(updates.finalAnswer);
        }

        if (updates.operations !== undefined) {
            setParts.push('operations = ?');
            params.push(JSON.stringify(updates.operations));
        }

        if (setParts.length === 0) return;

        const sql = `UPDATE run_traces SET ${setParts.join(', ')} WHERE run_id = ?`;
        params.push(runId);

        const stmt = this.db.prepare(sql);
        stmt.run(...params);
    }

    getRunTrace(runId: string): RunTrace | null {
        const stmt = this.db.prepare('SELECT * FROM run_traces WHERE run_id = ?');
        const row = stmt.get(runId) as RunTraceRow | undefined;
        if (!row) return null;

        return this.rowToRunTrace(row);
    }

    getRunTraces(sessionId: string, limit = 50): RunTrace[] {
        const stmt = this.db.prepare(`
            SELECT * FROM run_traces
            WHERE session_id = ?
            ORDER BY started_at DESC
            LIMIT ?
        `);
        const rows = stmt.all(sessionId, limit) as RunTraceRow[];
        return rows.map(row => this.rowToRunTrace(row));
    }

    /**
     * List all sessions in the database.
     */
    listSessions(projectId?: string): Session[] {
        let sql = 'SELECT * FROM sessions';
        const params: string[] = [];
        if (projectId) {
            sql += ' WHERE project_id = ?';
            params.push(projectId);
        }
        sql += ' ORDER BY created_at DESC';
        const stmt = this.db.prepare(sql);
        const rows = stmt.all(...params) as SessionRow[];
        return rows.map(row => ({
            sessionId: row.session_id,
            projectId: row.project_id,
            createdAt: row.created_at,
            activeContextVersion: row.active_context_version
        }));
    }

    // Task Registry Operations
    initializeTasks(projectId: string, taskDescriptions: string[]): void {
        const now = new Date().toISOString();
        
        this.runInTransaction(() => {
            // 1. Clear existing tasks for this project
            this.db.prepare('DELETE FROM tasks WHERE project_id = ?').run(projectId);

            // 2. Insert new tasks
            const stmt = this.db.prepare(`
                INSERT INTO tasks (task_id, project_id, description, status, display_order, created_at)
                VALUES (?, ?, ?, 'pending', ?, ?)
            `);

            taskDescriptions.forEach((desc, index) => {
                stmt.run(crypto.randomUUID(), projectId, desc, index, now);
            });
        });
    }

    getNextTask(projectId: string): Task | null {
        const stmt = this.db.prepare(`
            SELECT * FROM tasks 
            WHERE project_id = ? AND status = 'pending'
            ORDER BY display_order ASC
            LIMIT 1
        `);
        const row = stmt.get(projectId) as TaskRow | undefined;
        if (!row) return null;

        return {
            taskId: row.task_id,
            projectId: row.project_id,
            description: row.description,
            status: row.status as TaskStatus,
            displayOrder: row.display_order,
            createdAt: row.created_at
        };
    }

    getAllTasks(projectId: string): Task[] {
        const stmt = this.db.prepare(`
            SELECT * FROM tasks 
            WHERE project_id = ?
            ORDER BY display_order ASC
        `);
        const rows = stmt.all(projectId) as TaskRow[];
        
        return rows.map(row => ({
            taskId: row.task_id,
            projectId: row.project_id,
            description: row.description,
            status: row.status as TaskStatus,
            displayOrder: row.display_order,
            createdAt: row.created_at
        }));
    }

    toggleTask(taskId: string, completed: boolean): void {
        const status: TaskStatus = completed ? 'done' : 'pending';
        const stmt = this.db.prepare(`
            UPDATE tasks SET status = ? WHERE task_id = ?
        `);
        const info = stmt.run(status, taskId);
        if (info.changes === 0) {
            throw new Error(`Task ${taskId} not found.`);
        }
    }

    markTaskComplete(taskId: string): void {
        const stmt = this.db.prepare(`
            UPDATE tasks SET status = 'done' WHERE task_id = ?
        `);
        const info = stmt.run(taskId);
        if (info.changes === 0) {
            throw new Error(`Task ${taskId} not found in registry.`);
        }
    }

    // Helper methods
    private rowToContextEntry(row: ContextEntryRow): ContextEntry {
        let meta: ContextMeta = {
            charLen: 0,
            tokenEst: 0,
            hash: ''
        };

        try {
            meta = JSON.parse(row.meta) as ContextMeta;
        } catch (error) {
            console.error(`Failed to parse context entry meta for ${row.entry_id}:`, error);
            // Fallback meta for safety
            meta = {
                charLen: row.text.length,
                tokenEst: Math.ceil(row.text.length / 4),
                hash: 'error-parsing-meta'
            };
        }

        return {
            entryId: row.entry_id,
            sessionId: row.session_id,
            projectId: row.project_id,
            createdAt: row.created_at,
            type: row.type,
            turnId: row.turn_id ?? undefined,
            source: row.source,
            text: row.text,
            meta
        };
    }

    private rowToRunTrace(row: RunTraceRow): RunTrace {
        const parseJson = <T>(json: string, fallback: T): T => {
            try {
                return JSON.parse(json) as T;
            } catch (error) {
                console.error(`Failed to parse run trace field:`, error);
                return fallback;
            }
        };

        return {
            runId: row.run_id,
            sessionId: row.session_id,
            projectId: row.project_id,
            startedAt: row.started_at,
            endedAt: row.ended_at ?? undefined,
            query: row.query,
            status: row.status,
            budget: parseJson<RunBudget>(row.budget, {
                maxIterations: 0,
                maxSubcalls: 0,
                maxInputCharsPerSubcall: 0,
                maxRuntimeMs: 0,
                usedIterations: 0,
                usedSubcalls: 0,
                usedInputChars: 0,
                usedOutputChars: 0,
                startTime: 0
            }),
            operations: parseJson<RunOperation[]>(row.operations, []),
            modelConfig: parseJson<ModelConfig>(row.model_config, { rootModel: 'unknown', subModel: 'unknown' }),
            finalAnswer: row.final_answer ?? undefined
        };
    }

    /**
     * Get the raw database connection (internal use only, e.g. tests or specialized sync).
     */
    get rawDb(): Database.Database {
        return this.db;
    }

    // Cleanup
    close(): void {
        this.db.close();
        (this as any).db = null;
    }

    /**
     * Run a function within a database transaction.
     * Note: This only works for synchronous functions.
     */
    runInTransaction<T>(fn: () => T): T {
        return this.db.transaction(fn)();
    }

    /**
     * Execute a raw SQL statement.
     */
    exec(sql: string): void {
        this.db.exec(sql);
    }
}

// Lazy singleton with factory function for testability
// Allows custom database paths and prevents database connection at module import
let _instance: ContextStore | null = null;

/**
 * Get the singleton ContextStore instance.
 * Creates a new instance on first call, returns existing instance on subsequent calls.
 * @param dbPath Optional database path (only used on first call)
 */
export function getContextStore(dbPath?: string): ContextStore {
    if (!_instance) {
        _instance = new ContextStore(dbPath);
    }
    return _instance;
}

/**
 * Reset the singleton instance (for testing purposes).
 * Closes the existing connection and clears the instance.
 */
export function resetContextStore(): void {
    if (_instance) {
        _instance.close();
        _instance = null;
    }
}

// Legacy export for backward compatibility - lazily initialized
// Note: Prefer using getContextStore() for new code
export const contextStore = {
    get instance(): ContextStore {
        return getContextStore();
    }
};
