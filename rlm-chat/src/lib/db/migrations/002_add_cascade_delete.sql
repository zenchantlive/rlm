-- Add cascading deletes to foreign keys
-- SQLite doesn't support ALTER TABLE DROP CONSTRAINT, so we have to recreate tables
-- Enable foreign keys
PRAGMA foreign_keys = OFF;
-- Recreate context_entries with ON DELETE CASCADE
CREATE TABLE context_entries_new (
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
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
);
INSERT INTO context_entries_new
SELECT *
FROM context_entries;
DROP TABLE context_entries;
ALTER TABLE context_entries_new
    RENAME TO context_entries;
-- Recreate run_traces with ON DELETE CASCADE
CREATE TABLE run_traces_new (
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
    operations TEXT NOT NULL,
    model_config TEXT NOT NULL,
    final_answer TEXT,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
);
INSERT INTO run_traces_new
SELECT *
FROM run_traces;
DROP TABLE run_traces;
ALTER TABLE run_traces_new
    RENAME TO run_traces;
-- Re-create indexes
CREATE INDEX idx_context_entries_session_type ON context_entries(session_id, type);
CREATE INDEX idx_context_entries_session_turn ON context_entries(session_id, turn_id);
CREATE INDEX idx_context_entries_created_at ON context_entries(created_at);
CREATE INDEX idx_run_traces_session ON run_traces(session_id);
-- Re-create trigger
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
PRAGMA foreign_keys = ON;
-- DOWN
-- No down migration needed for this hardening step as it's purely internal improvement