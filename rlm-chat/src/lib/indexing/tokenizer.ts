/**
 * Level 1 Indexing Tokenizer
 * Implements deterministic tokenization and term extraction
 */

// Default English small stopword list
export const STOPWORDS = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those',
    'it', 'its', 'they', 'them', 'their', 'what', 'which', 'who', 'whom', 'when', 'where', 'why', 'how'
]);

/**
 * Tokenize text: lowercase, split on non-alphanumeric, filter stopwords and short tokens
 */
export function tokenizeText(text: string): string[] {
    return text
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(token => token.length >= 2 && !STOPWORDS.has(token));
}

/**
 * Extract top terms with frequency counts
 * @param text The text to process
 * @param maxTerms Maximum number of terms to return (default 40)
 */
export function extractTopTerms(text: string, maxTerms = 40): string[] {
    const tokens = tokenizeText(text);
    if (tokens.length === 0) return [];

    const termCounts = new Map<string, number>();

    for (const token of tokens) {
        termCounts.set(token, (termCounts.get(token) || 0) + 1);
    }

    return Array.from(termCounts.entries())
        .sort((a, b) => {
            // Sort by frequency descending
            if (b[1] !== a[1]) return b[1] - a[1];
            // Deterministic tie-break by term alphabetical order
            return a[0].localeCompare(b[0]);
        })
        .slice(0, maxTerms)
        .map(([term]) => term);
}
