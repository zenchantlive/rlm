/**
 * Folder Upload Utilities
 * 
 * Helper functions for recursively extracting files from folder crops
 * and filtering them for RLM context upload.
 */

// Supported code and text extensions
export const ALLOWED_EXTENSIONS = new Set([
    // Code
    '.ts', '.tsx', '.js', '.jsx',
    '.py', '.pyw',
    '.go', '.rs', '.java', '.kt', '.swift',
    '.c', '.cpp', '.h', '.hpp', '.cs',
    '.rb', '.php', '.pl', '.sh', '.bat', '.ps1',
    '.sql', '.r', '.m',

    // Config / Data
    '.json', '.yaml', '.yml', '.toml', '.xml',
    '.env', '.gitignore', '.dockerfile', '.conf', '.ini',
    '.eslintrc', '.prettierrc',

    // Documentation
    '.md', '.txt', '.rst', '.csv', '.html', '.css', '.scss', '.less'
]);

// Ignored directories
export const IGNORED_DIRS = new Set([
    'node_modules',
    '.git',
    '.idea',
    '.vscode',
    'dist',
    'build',
    'out',
    'coverage',
    '__pycache__',
    '.next',
    '.nuxt',
    'target', // Java/Rust
    'bin',
    'obj'
]);

export interface EXTRACTED_FILE {
    file: File;
    path: string; // Relative path including filename
}

/**
 * Extract files from DataTransferItemList (drag & drop)
 * Handles recursive directory traversal
 */
export async function extractFilesFromItems(items: DataTransferItemList): Promise<EXTRACTED_FILE[]> {
    const files: EXTRACTED_FILE[] = [];

    // Get all entries
    const entries: FileSystemEntry[] = [];
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file') {
            const entry = item.webkitGetAsEntry?.();
            if (entry) {
                entries.push(entry);
            } else {
                // Fallback for non-webkit browsers
                const file = item.getAsFile();
                if (file) {
                    files.push({ file, path: file.name });
                }
            }
        }
    }

    // Process entries recursively
    for (const entry of entries) {
        if (entry.isFile) {
            await processFileEntry(entry as FileSystemFileEntry, '', files);
        } else if (entry.isDirectory) {
            await processDirectoryEntry(entry as FileSystemDirectoryEntry, '', files);
        }
    }

    return files;
}

/**
 * Filter files based on allowed extensions and ignore list
 */
export function filterAllowedFiles(files: EXTRACTED_FILE[]): EXTRACTED_FILE[] {
    return files.filter(item => {
        const pathParts = item.path.split('/');
        const filename = pathParts[pathParts.length - 1];

        // check ignored directories
        for (const part of pathParts) {
            if (IGNORED_DIRS.has(part)) return false;
        }

        // Check if hidden file (except specific config files)
        if (filename.startsWith('.')) {
            const ext = filename; // treat entire name as extension for dotfiles like .gitignore
            return ALLOWED_EXTENSIONS.has(ext);
        }

        // Check extension
        const ext = '.' + filename.split('.').pop()?.toLowerCase();
        return ALLOWED_EXTENSIONS.has(ext) || ALLOWED_EXTENSIONS.has(filename);
    });
}

// Internal Helpers

function processFileEntry(entry: FileSystemFileEntry, parentPath: string, files: EXTRACTED_FILE[]): Promise<void> {
    return new Promise((resolve) => {
        entry.file((file) => {
            const fullPath = parentPath ? `${parentPath}/${file.name}` : file.name;
            files.push({ file, path: fullPath });
            resolve();
        });
    });
}

function processDirectoryEntry(entry: FileSystemDirectoryEntry, parentPath: string, files: EXTRACTED_FILE[]): Promise<void> {
    return new Promise((resolve) => {
        const fullPath = parentPath ? `${parentPath}/${entry.name}` : entry.name;

        // Skip ignored directories early
        if (IGNORED_DIRS.has(entry.name)) {
            resolve();
            return;
        }

        const reader = entry.createReader();

        // readEntries handles batch reading (browser dependent chunk size)
        const readEntries = () => {
            reader.readEntries(async (entries) => {
                if (entries.length === 0) {
                    resolve();
                    return;
                }

                const promises = entries.map(child => {
                    if (child.isFile) {
                        return processFileEntry(child as FileSystemFileEntry, fullPath, files);
                    } else if (child.isDirectory) {
                        return processDirectoryEntry(child as FileSystemDirectoryEntry, fullPath, files);
                    }
                    return Promise.resolve();
                });

                await Promise.all(promises);
                readEntries(); // Recurse to get remaining entries in this directory
            });
        };

        readEntries();
    });
}
