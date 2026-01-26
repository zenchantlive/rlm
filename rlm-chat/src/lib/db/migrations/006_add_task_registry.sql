-- Migration: 006_add_task_registry.sql
-- Create tasks table for hard state management

CREATE TABLE IF NOT EXISTS tasks (
    task_id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'done'
    display_order INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);

-- Index for fast lookup by project and status
CREATE INDEX IF NOT EXISTS idx_tasks_project_status ON tasks(project_id, status, display_order);
