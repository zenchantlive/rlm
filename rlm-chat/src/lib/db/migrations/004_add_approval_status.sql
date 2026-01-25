-- Add 'awaiting_approval' to the allowed statuses in run_traces
PRAGMA foreign_keys=OFF;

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
            'budget_exceeded',
            'awaiting_approval'
        )
    ),
    budget TEXT NOT NULL, -- JSON blob
    operations TEXT NOT NULL, -- JSON blob
    model_config TEXT NOT NULL, -- JSON blob
    final_answer TEXT,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
);

INSERT INTO run_traces_new SELECT * FROM run_traces;

DROP TABLE run_traces;

ALTER TABLE run_traces_new RENAME TO run_traces;

CREATE INDEX idx_run_traces_session ON run_traces(session_id);
CREATE INDEX idx_run_traces_started ON run_traces(started_at);

PRAGMA foreign_keys=ON;
