import * as jsdiff from 'diff';

export class DiffService {
    /**
     * Create a unified diff between two versions of a file.
     * Follows Git-like format for LLM compatibility.
     */
    static createUnifiedDiff(fileName: string, oldContent: string, newContent: string, contextLines: number = 3): string {
        // If it's a new file, we don't need a diff
        if (oldContent === "") {
            return `CREATED FILE: ${fileName}`;
        }

        const patch = jsdiff.createPatch(
            fileName,
            oldContent,
            newContent,
            "",
            "",
            { context: contextLines }
        );

        // createPatch includes header lines we might want to trim or keep
        // For the RLM, keeping them is usually better for 'Git-like' feel
        return patch;
    }

    /**
     * Parse line additions and deletions from a unified diff patch.
     */
    static getDiffStats(patch: string) {
        const lines = patch.split('\n');
        let additions = 0;
        let deletions = 0;

        for (const line of lines) {
            // Count lines starting with + but not +++
            if (line.startsWith('+') && !line.startsWith('+++')) {
                additions++;
            } 
            // Count lines starting with - but not ---
            else if (line.startsWith('-') && !line.startsWith('---')) {
                deletions++;
            }
        }

        return { additions, deletions };
    }
}
