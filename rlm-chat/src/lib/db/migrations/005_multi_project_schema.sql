-- Multi-Project Support Migration
-- This migration introduces the 'projects' table and scopes all data to it.

PRAGMA foreign_keys=OFF;

-- 1. Create Projects Table
CREATE TABLE projects (
    project_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    root_path TEXT NOT NULL,
    created_at TEXT NOT NULL
);

-- 2. Update Sessions Table to include project_id
-- We drop and recreate to ensure constraints are clean
CREATE TABLE sessions_new (
    session_id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    active_context_version INTEGER DEFAULT 1,
    FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);

-- Data is not preserved per user request
DROP TABLE sessions;
ALTER TABLE sessions_new RENAME TO sessions;

-- 3. Update Context Entries
-- We add project_id here as well for faster searching bypassing session lookups
CREATE TABLE context_entries_new (
    entry_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    type TEXT NOT NULL CHECK (
        type IN (
            'doc_chunk',
            'turn_user',
            'turn_assistant',
            'summary',
            'index_v1',
            'system_meta',
            'file_diff'
        )
    ),
    turn_id INTEGER,
    source TEXT NOT NULL,
    text TEXT NOT NULL,
    meta TEXT NOT NULL, -- JSON blob
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);

DROP TABLE context_entries;
ALTER TABLE context_entries_new RENAME TO context_entries;

-- 4. Update Run Traces
CREATE TABLE run_traces_new (
    run_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    query TEXT NOT NULL,
    status TEXT NOT NULL CHECK (
        status IN (
            'running',
            'complete',
            'error',
            'canceled',
            'budget_exceeded',
            'awaiting_approval'
        )
    ),
    budget TEXT NOT NULL, -- JSON blob
    operations TEXT NOT NULL, -- JSON blob
    model_config TEXT NOT NULL, -- JSON blob
    final_answer TEXT,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);

DROP TABLE run_traces;
ALTER TABLE run_traces_new RENAME TO run_traces;

-- 5. Re-create Indexes
CREATE INDEX idx_sessions_project ON sessions(project_id);
CREATE INDEX idx_context_entries_project ON context_entries(project_id);
CREATE INDEX idx_context_entries_session_type ON context_entries(session_id, type);
CREATE INDEX idx_run_traces_project ON run_traces(project_id);

PRAGMA foreign_keys=ON;
