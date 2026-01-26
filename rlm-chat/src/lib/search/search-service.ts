import { ContextStore, ContextEntry } from '../db/context-store';
import { IndexV1Data } from '../indexing/types';
import { tokenizeText } from '../indexing/tokenizer';
import { SearchScorer, SearchResult } from './search-scorer';

export interface ExtendedSearchResult extends SearchResult {
    snippet?: string;
    metaPreview: {
        type: string;
        turnId?: number;
        createdAt: string;
        charLen: number;
    };
}

export class SearchService {
    private scorer: SearchScorer;

    constructor(private contextStore: ContextStore) {
        this.scorer = new SearchScorer();
    }

    /**
     * Main search entry point
     */
    async search(sessionId: string, projectId: string, query: string, limit = 20): Promise<ExtendedSearchResult[]> {
        const queryTerms = tokenizeText(query);

        // 1. Try index-based search first
        const latestIndexEntry = await this.getLatestIndex(sessionId, projectId);
        let results: SearchResult[] = [];
        let indexData: IndexV1Data | null = null;

        if (latestIndexEntry) {
            // Safely parse index data with error handling
            try {
                indexData = JSON.parse(latestIndexEntry.text) as IndexV1Data;
                // Validate index version for forward compatibility
                if (indexData.indexVersion !== 'v1') {
                    console.warn(`Unsupported index version: ${indexData.indexVersion}, falling back to substring search`);
                    indexData = null;
                }
            } catch (parseError) {
                console.error('Failed to parse index entry, falling back to substring search:', parseError);
                indexData = null;
            }

            if (indexData) {
                results = this.scorer.scoreEntries(indexData, queryTerms, limit);
            }
        }

        // 2. Check if we should fallback
        if (!indexData || this.scorer.shouldFallbackToSubstring(results, queryTerms)) {
            const fallbackResults = await this.fallbackSearch(sessionId, projectId, query, limit);
            // Merge or replace? Design says: "fallback when results are poor"
            // For now, let's just use fallback results if they are better or if index search was poor.
            if (fallbackResults.length > results.length) {
                return fallbackResults;
            }
        }

        // Map results to extended format
        return results.map(r => {
            const entry = indexData?.entryMeta[r.entryId] ?? null;
            return {
                ...r,
                metaPreview: {
                    type: r.type,
                    turnId: r.turnId,
                    createdAt: entry?.createdAt || '',
                    charLen: entry?.charLen || 0
                }
            };
        });
    }

    private async getLatestIndex(sessionId: string, projectId: string): Promise<ContextEntry | null> {
        const entries = await this.contextStore.listEntries(sessionId, {
            projectId,
            type: 'index_v1',
            limit: 1,
            newest_first: true
        });
        return entries.length > 0 ? entries[0] : null;
    }

    private async fallbackSearch(sessionId: string, projectId: string, query: string, limit: number): Promise<ExtendedSearchResult[]> {
        const entries = await this.contextStore.searchEntriesSubstring(sessionId, projectId, query, [], limit);

        return entries.map(entry => ({
            entryId: entry.entryId,
            score: 5, // Flat score for substring matches
            terms: [], // Unknown terms for simple substring
            turnId: entry.turnId,
            type: entry.type,
            snippet: this.extractSnippet(entry.text, query),
            metaPreview: {
                type: entry.type,
                turnId: entry.turnId,
                createdAt: entry.createdAt,
                charLen: entry.meta.charLen
            }
        }));
    }

    private extractSnippet(text: string, query: string, length = 200): string {
        const index = text.toLowerCase().indexOf(query.toLowerCase());
        if (index === -1) return text.substring(0, length);

        const start = Math.max(0, index - Math.floor(length / 2));
        const end = Math.min(text.length, start + length);
        let snippet = text.substring(start, end);

        if (start > 0) snippet = '...' + snippet;
        if (end < text.length) snippet = snippet + '...';

        return snippet;
    }
}
