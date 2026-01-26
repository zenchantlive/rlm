-- Add 'file_diff' to the allowed types in context_entries
-- SQLite doesn't support ALTER TABLE to change CHECK constraints, so we need to:
-- 1. Create a new table with the updated constraint
-- 2. Copy data
-- 3. Drop old table
-- 4. Rename new table

PRAGMA foreign_keys=OFF;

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
            'system_meta',
            'file_diff'
        )
    ),
    turn_id INTEGER,
    source TEXT NOT NULL,
    text TEXT NOT NULL,
    meta TEXT NOT NULL, -- JSON blob
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
);

INSERT INTO context_entries_new SELECT * FROM context_entries;

DROP TABLE context_entries;

ALTER TABLE context_entries_new RENAME TO context_entries;

CREATE INDEX idx_context_entries_session_type ON context_entries(session_id, type);
CREATE INDEX idx_context_entries_created ON context_entries(created_at);

PRAGMA foreign_keys=ON;
