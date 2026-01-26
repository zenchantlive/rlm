import { readdir, stat } from 'fs/promises';
import { join, resolve } from 'path';
import { getProjectRoot } from './sandbox-fs';

/**
 * Find the most recently modified file in specs/ or plans/ directories.
 * Used for "Magic Jump" navigation during approval gates.
 */
export async function findLatestPlan(projectId: string, projectRootPath: string): Promise<string | null> {
    const root = getProjectRoot(projectRootPath);
    const dirs = ['specs', 'plans'];
    let latestFile: string | null = null;
    let latestMtime = 0;

    for (const dir of dirs) {
        try {
            const dirPath = resolve(root, dir);
            const files = await readdir(dirPath);

            for (const file of files) {
                if (!file.endsWith('.md')) continue;
                
                const filePath = join(dirPath, file);
                const s = await stat(filePath);
                
                if (s.mtimeMs > latestMtime) {
                    latestMtime = s.mtimeMs;
                    // Return project-relative path
                    latestFile = join(dir, file).replace(/\\/g, '/');
                }
            }
        } catch {
            // Directory might not exist, skip
            continue;
        }
    }

    return latestFile;
}
