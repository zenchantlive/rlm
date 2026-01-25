import { resolve, sep, join } from 'path';

/**
 * Sandbox FS Utility
 * 
 * Centralizes security checks for the agent's workspace sandbox.
 * Ensures no path traversal or escape from the restricted directory.
 */

const WORKSPACE_ROOT = resolve(process.cwd(), 'workspace');

/**
 * Returns the absolute path to a specific project root within the workspace.
 */
export function getProjectRoot(projectPath: string = ''): string {
    // If the projectPath already starts with 'workspace', resolve from cwd
    // to avoid workspace/workspace nesting.
    if (projectPath.startsWith('workspace')) {
        return resolve(process.cwd(), projectPath);
    }
    return resolve(WORKSPACE_ROOT, projectPath);
}

/**
 * Resolves a user-provided relative path to an absolute path within a project sandbox.
 * Throws an error if the path attempts to escape the project root.
 * 
 * @param relativePath The path provided by the user/agent
 * @param projectPath The relative path of the project from workspace root
 * @returns The validated absolute path
 */
export function resolveSandboxPath(relativePath: string, projectPath: string = ''): string {
    const projectRoot = getProjectRoot(projectPath);
    
    // 1. Resolve to absolute path
    const targetPath = resolve(projectRoot, relativePath);

    // 2. Security Check: Must be within WORKSPACE_ROOT first
    const workspaceRootWithSep = WORKSPACE_ROOT.endsWith(sep) ? WORKSPACE_ROOT : WORKSPACE_ROOT + sep;
    if (!targetPath.startsWith(workspaceRootWithSep) && targetPath !== WORKSPACE_ROOT) {
        throw new Error(`Access denied: Path "${relativePath}" escapes the global workspace.`);
    }

    // 3. Security Check: Must be within the specific projectRoot
    const rootWithSep = projectRoot.endsWith(sep) ? projectRoot : projectRoot + sep;

    if (!targetPath.startsWith(rootWithSep) && targetPath !== projectRoot) {
        throw new Error(`Access denied: Path "${relativePath}" escapes the project sandbox.`);
    }

    return targetPath;
}

/**
 * Returns the absolute path to the global workspace root.
 */
export function getSandboxRoot(): string {
    return WORKSPACE_ROOT;
}