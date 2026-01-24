import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

export interface Migration {
    version: number;
    name: string;
    up: string;
    down?: string;
}

export class MigrationManager {
    private db: Database.Database;
    private migrationsDir: string;

    constructor(dbPath: string, migrationsDir: string) {
        this.db = new Database(dbPath);
        this.migrationsDir = migrationsDir;
        this.initializeMigrationsTable();
    }

    private initializeMigrationsTable(): void {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    }

    getCurrentVersion(): number {
        const result = this.db.prepare('SELECT MAX(version) as version FROM schema_migrations').get() as { version: number | null };
        return result.version || 0;
    }

    loadMigrations(): Migration[] {
        const files = fs.readdirSync(this.migrationsDir)
            .filter(file => file.endsWith('.sql'))
            .sort();

        const migrations: Migration[] = [];

        for (const file of files) {
            const filePath = path.join(this.migrationsDir, file);
            const content = fs.readFileSync(filePath, 'utf-8');

            // Parse version and name from filename (e.g., "001_initial_schema.sql")
            const match = file.match(/^(\d{3})_(.+)\.sql$/);
            if (!match) {
                throw new Error(`Invalid migration filename: ${file}. Expected format: XXX_description.sql`);
            }

            const version = parseInt(match[1], 10);
            const name = match[2];

            // Split content on -- DOWN marker
            const parts = content.split('-- DOWN');
            const up = parts[0].trim();
            const down = parts[1]?.trim();

            migrations.push({
                version,
                name,
                up,
                down
            });
        }

        return migrations.sort((a, b) => a.version - b.version);
    }

    migrate(targetVersion?: number): void {
        const migrations = this.loadMigrations();
        const currentVersion = this.getCurrentVersion();

        if (targetVersion === undefined) {
            targetVersion = Math.max(...migrations.map(m => m.version));
        }

        if (targetVersion > currentVersion) {
            // Upgrade
            for (const migration of migrations) {
                if (migration.version > currentVersion && migration.version <= targetVersion) {
                    console.log(`Applying migration ${migration.version}: ${migration.name}`);
                    this.applyMigration(migration);
                }
            }
        } else if (targetVersion < currentVersion) {
            // Downgrade (if supported)
            for (const migration of migrations.slice().reverse()) {
                if (migration.version > targetVersion && migration.version <= currentVersion) {
                    if (!migration.down) {
                        throw new Error(`Cannot downgrade: migration ${migration.version} has no down script`);
                    }
                    console.log(`Reverting migration ${migration.version}: ${migration.name}`);
                    this.revertMigration(migration);
                }
            }
        }
    }

    private applyMigration(migration: Migration): void {
        this.db.exec('BEGIN TRANSACTION');

        try {
            this.db.exec(migration.up);
            this.db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(migration.version, migration.name);
            this.db.exec('COMMIT');
        } catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }

    private revertMigration(migration: Migration): void {
        if (!migration.down) {
            throw new Error(`Migration ${migration.version} has no down script`);
        }

        this.db.exec('BEGIN TRANSACTION');

        try {
            this.db.exec(migration.down);
            this.db.prepare('DELETE FROM schema_migrations WHERE version = ?').run(migration.version);
            this.db.exec('COMMIT');
        } catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }

    close(): void {
        this.db.close();
    }
}

// Utility function to run migrations for the RLM Chat System
export function runMigrations(dbPath: string = './data/rlm-chat.db', migrationsDir: string = './src/lib/db/migrations'): void {
    const manager = new MigrationManager(dbPath, migrationsDir);

    try {
        console.log('Running database migrations...');
        manager.migrate();
        console.log(`Database migrated to version ${manager.getCurrentVersion()}`);
    } finally {
        manager.close();
    }
}
