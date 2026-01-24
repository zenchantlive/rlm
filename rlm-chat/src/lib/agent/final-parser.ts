/**
 * Utility for parsing FINAL answer from agent response
 * Handles balanced parentheses correctly for answers containing code/function calls
 */

/**
 * Extract FINAL answer from agent response.
 * Uses balanced parentheses matching to handle nested parens like func().
 * Takes the LAST occurrence of FINAL(...) to get the final answer.
 */
export function extractFinalAnswer(text: string): string | null {
    const startMarker = 'FINAL(';

    // Find the last occurrence of FINAL( to get the final answer
    const startIndex = text.lastIndexOf(startMarker);
    if (startIndex === -1) return null;

    // Use balanced parentheses matching
    let depth = 1;
    let endIndex = startIndex + startMarker.length;

    while (depth > 0 && endIndex < text.length) {
        const char = text[endIndex];
        if (char === '(') {
            depth++;
        } else if (char === ')') {
            depth--;
        }
        endIndex++;
    }

    // If parentheses are unbalanced, return null
    if (depth !== 0) {
        return null;
    }

    // Extract the content between FINAL( and the matching )
    const content = text.substring(startIndex + startMarker.length, endIndex - 1);
    return content.trim();
}

/**
 * Check if text contains a FINAL(...) marker
 */
export function hasFinalMarker(text: string): boolean {
    return text.includes('FINAL(');
}

/**
 * Extract FINAL_VAR(name, value) from agent response.
 * Supports multiple FINAL_VAR declarations in the same response.
 */
export function extractFinalVars(text: string): Record<string, string> {
    const vars: Record<string, string> = {};
    const marker = 'FINAL_VAR(';

    let searchStart = 0;
    while (true) {
        const startIndex = text.indexOf(marker, searchStart);
        if (startIndex === -1) break;

        // Find the variable name (up to comma)
        const contentStart = startIndex + marker.length;
        const commaIndex = text.indexOf(',', contentStart);
        if (commaIndex === -1) {
            searchStart = contentStart;
            continue;
        }

        const varName = text.substring(contentStart, commaIndex).trim();

        // Find the value using balanced parens
        let depth = 1;
        let endIndex = commaIndex + 1;

        while (depth > 0 && endIndex < text.length) {
            const char = text[endIndex];
            if (char === '(') {
                depth++;
            } else if (char === ')') {
                depth--;
            }
            endIndex++;
        }

        if (depth === 0) {
            const value = text.substring(commaIndex + 1, endIndex - 1).trim();
            if (varName && /^\w+$/.test(varName)) {
                vars[varName] = value;
            }
        }

        searchStart = endIndex;
    }

    return vars;
}

