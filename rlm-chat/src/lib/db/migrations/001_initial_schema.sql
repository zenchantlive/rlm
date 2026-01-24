-- Initial schema for RLM Chat System
-- Creates the core tables: sessions, context_entries, run_traces
-- Includes indexes and retention trigger
-- Sessions table
CREATE TABLE sessions (
    session_id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    active_context_version INTEGER DEFAULT 1
);
-- Context entries (append-only)
CREATE TABLE context_entries (
    entry_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    type TEXT NOT NULL CHECK (
        type IN (
            'doc_chunk',
            'turn_user',
            'turn_assistant',
            'summary',
            'index_v1',
            'system_meta'
        )
    ),
    turn_id INTEGER,
    source TEXT NOT NULL,
    text TEXT NOT NULL,
    meta TEXT NOT NULL,
    -- JSON
    FOREIGN KEY (session_id) REFERENCES sessions(session_id)
);
-- Run traces
CREATE TABLE run_traces (
    run_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    query TEXT NOT NULL,
    status TEXT NOT NULL CHECK (
        status IN (
            'running',
            'complete',
            'error',
            'canceled',
            'budget_exceeded'
        )
    ),
    budget TEXT NOT NULL,
    -- JSON
    operations TEXT NOT NULL,
    -- JSON array
    model_config TEXT NOT NULL,
    -- JSON: root model, sub model, temperatures, etc
    final_answer TEXT,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id)
);
-- Indexes for performance
CREATE INDEX idx_context_entries_session_type ON context_entries(session_id, type);
CREATE INDEX idx_context_entries_session_turn ON context_entries(session_id, turn_id);
CREATE INDEX idx_context_entries_created_at ON context_entries(created_at);
CREATE INDEX idx_run_traces_session ON run_traces(session_id);
-- Trace retention: keep last 50 runs per session
CREATE TRIGGER cleanup_old_traces
AFTER
INSERT ON run_traces BEGIN
DELETE FROM run_traces
WHERE session_id = NEW.session_id
    AND run_id NOT IN (
        SELECT run_id
        FROM run_traces
        WHERE session_id = NEW.session_id
        ORDER BY started_at DESC
        LIMIT 50
    );
END;
-- DOWN
-- Drop tables in reverse order to respect foreign keys
DROP TRIGGER IF EXISTS cleanup_old_traces;
DROP INDEX IF EXISTS idx_run_traces_session;
DROP INDEX IF EXISTS idx_context_entries_created_at;
DROP INDEX IF EXISTS idx_context_entries_session_turn;
DROP INDEX IF EXISTS idx_context_entries_session_type;
DROP TABLE IF EXISTS run_traces;
DROP TABLE IF EXISTS context_entries;
DROP TABLE IF EXISTS sessions;