/**
 * Markdown Checklist Parser
 * 
 * Logic for converting TODO.md markdown into structured JSON checklist items
 * and syncing UI changes back to markdown format.
 * 
 * Enhanced with Line-Index awareness to prevent duplicate text collisions.
 */

export interface ChecklistItem {
    id: string; // Line number based ID: line-{index}
    text: string;
    completed: boolean;
    depth: number;
    lineIndex: number;
}

export class MarkdownChecklist {
    /**
     * Parse markdown string into ChecklistItem array.
     * Supports '- [ ]' and '- [x]' formats.
     */
    static parse(markdown: string): ChecklistItem[] {
        const lines = markdown.split('\n');
        const items: ChecklistItem[] = [];
        
        // Regex for matching markdown checkboxes
        // Groups: 1: indentation, 2: completed (x or space), 3: text
        const checkboxRegex = /^(\s*)-\s*\[([xX\s])\]\s*(.*)$/;

        lines.forEach((line, index) => {
            const match = line.match(checkboxRegex);
            if (match) {
                items.push({
                    id: `todo-${index}`,
                    depth: Math.floor(match[1].length / 2),
                    completed: match[2].toLowerCase() === 'x',
                    text: match[3].trim(),
                    lineIndex: index
                });
            }
        });

        return items;
    }

    /**
     * Update a specific item's completion status in the markdown by LINE INDEX.
     * This avoids collisions when two tasks have identical text.
     */
    static toggleItem(markdown: string, lineIndex: number, completed: boolean): string {
        const lines = markdown.split('\n');
        const checkboxRegex = /(-\s*\[)([xX\s])(\]\s*)(.*)$/;

        const updatedLines = lines.map((line, index) => {
            if (index === lineIndex) {
                const match = line.match(checkboxRegex);
                if (match) {
                    return `${line.substring(0, line.indexOf('['))}[${completed ? 'x' : ' '}] ${match[4]}`;
                }
            }
            return line;
        });

        return updatedLines.join('\n');
    }
}