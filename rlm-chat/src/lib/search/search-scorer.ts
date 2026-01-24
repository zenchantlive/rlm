import { IndexV1Data } from '../indexing/types';

export interface SearchResult {
    entryId: string;
    score: number;
    terms: string[];
    turnId?: number;
    type: string;
}

export class SearchScorer {
    /**
     * Score entries based on query terms and index data
     */
    scoreEntries(indexData: IndexV1Data, queryTerms: string[], limit: number): SearchResult[] {
        const entryScores = new Map<string, number>();
        const entryTermMatches = new Map<string, Set<string>>();

        // Find matches for each query term
        for (const term of queryTerms) {
            const entryIds = indexData.termToEntryIds[term] || [];
            for (const entryId of entryIds) {
                if (!entryTermMatches.has(entryId)) {
                    entryTermMatches.set(entryId, new Set());
                }
                entryTermMatches.get(entryId)!.add(term);
            }
        }

        // Calculate scores
        for (const [entryId, matchedTerms] of entryTermMatches.entries()) {
            let score = 0;

            // +3 for each exact term match from the query
            score += matchedTerms.size * 3;

            // +2 if multiple different query terms match this entry
            if (matchedTerms.size > 1) {
                score += 2;
            }

            // Recency bonus: newer turnId = higher score
            const entryMeta = indexData.entryMeta[entryId];
            if (entryMeta && entryMeta.turnId !== undefined) {
                // Bonus starts at turnId/10, capped at 5
                score += Math.min(entryMeta.turnId / 10, 5);
            }

            entryScores.set(entryId, score);
        }

        // Sort and rank
        return Array.from(entryScores.entries())
            .sort((a, b) => {
                const scoreA = a[1];
                const scoreB = b[1];

                // Primary sort: Score descending
                if (scoreB !== scoreA) return scoreB - scoreA;

                const metaA = indexData.entryMeta[a[0]];
                const metaB = indexData.entryMeta[b[0]];

                // Tie-break 1: turnId (newer first)
                if (metaA?.turnId !== undefined && metaB?.turnId !== undefined) {
                    if (metaB.turnId !== metaA.turnId) return metaB.turnId - metaA.turnId;
                }

                // Tie-break 2: createdAt (newer first)
                if (metaA?.createdAt && metaB?.createdAt) {
                    if (metaB.createdAt !== metaA.createdAt) return metaB.createdAt.localeCompare(metaA.createdAt);
                }

                // Tie-break 3: entryId (deterministic stable sort)
                return a[0].localeCompare(b[0]);
            })
            .slice(0, limit)
            .map(([entryId, score]) => ({
                entryId,
                score,
                terms: Array.from(entryTermMatches.get(entryId) || []),
                turnId: indexData.entryMeta[entryId]?.turnId,
                type: indexData.entryMeta[entryId]?.type
            }));
    }

    /**
     * Detection logic for "poor results" to trigger fallback substring search
     */
    shouldFallbackToSubstring(results: SearchResult[], queryTerms: string[]): boolean {
        // If query has terms but no results
        if (queryTerms.length > 0 && results.length === 0) return true;

        // If few results and query had multiple terms
        if (queryTerms.length > 1 && results.length < 3) return true;

        // If highest score is low (e.g. only one term matched once)
        if (results.length > 0 && results[0].score < 5) return true;

        return false;
    }
}
