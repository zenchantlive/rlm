import { resolve, normalize, sep } from 'path';

/**
 * Sandbox FS Utility
 * 
 * Centralizes security checks for the agent's workspace sandbox.
 * Ensures no path traversal or escape from the restricted directory.
 */

const SANDBOX_ROOT = resolve(process.cwd(), 'workspace');

/**
 * Resolves a user-provided relative path to an absolute path within the sandbox.
 * Throws an error if the path attempts to escape the sandbox.
 * 
 * @param relativePath The path provided by the user/agent (e.g. "index.html", "./sub/file.txt")
 * @returns The validated absolute path
 */
export function resolveSandboxPath(relativePath: string): string {
    // 1. Resolve to absolute path
    const targetPath = resolve(SANDBOX_ROOT, relativePath);

    // 2. Ensure it starts with the sandbox root + separator
    // Note: We append 'sep' to prevent "workspace-secret" from matching "workspace" prefix
    const rootWithSep = SANDBOX_ROOT.endsWith(sep) ? SANDBOX_ROOT : SANDBOX_ROOT + sep;

    if (!targetPath.startsWith(rootWithSep) && targetPath !== SANDBOX_ROOT) {
        throw new Error(`Access denied: Path "${relativePath}" is outside the allowed sandbox.`);
    }

    return targetPath;
}

/**
 * Returns the absolute path to the sandbox root.
 */
export function getSandboxRoot(): string {
    return SANDBOX_ROOT;
}