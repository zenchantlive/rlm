import crypto from 'crypto';
import { ContextStore, ContextEntry } from '../db/context-store';
import { extractTopTerms } from './tokenizer';
import { IndexV1Data, IndexV1Meta } from './types';

export class IndexingService {
    constructor(private contextStore: ContextStore) { }

    /**
     * Build and save an index snapshot for a range of conversation turns
     */
    async buildConversationIndexSnapshot(
        sessionId: string,
        fromTurnId: number,
        toTurnId: number
    ): Promise<ContextEntry> {
        const entries = await this.contextStore.getEntriesInTurnRange(sessionId, fromTurnId, toTurnId);

        const termToEntryIds: Record<string, string[]> = {};
        const entryIdToTopTerms: Record<string, string[]> = {};
        const entryMeta: Record<string, IndexV1Meta> = {};

        for (const entry of entries) {
            // Only index turns and summaries
            if (!['turn_user', 'turn_assistant', 'summary'].includes(entry.type)) continue;

            const topTerms = extractTopTerms(entry.text);
            entryIdToTopTerms[entry.entryId] = topTerms;

            entryMeta[entry.entryId] = {
                type: entry.type,
                turnId: entry.turnId,
                createdAt: entry.createdAt,
                charLen: entry.meta.charLen
            };

            for (const term of topTerms) {
                if (!termToEntryIds[term]) {
                    termToEntryIds[term] = [];
                }
                const list = termToEntryIds[term];
                if (!list.includes(entry.entryId)) {
                    list.push(entry.entryId);
                    // Cap at 200 entries per term, keeping newest (they are already sorted by createdAt asc)
                    if (list.length > 200) {
                        list.shift();
                    }
                }
            }
        }

        const indexData: IndexV1Data = {
            indexVersion: "v1",
            builtAt: new Date().toISOString(),
            covers: { fromTurnId, toTurnId },
            tokenizer: "simple",
            stopwords: "default_en_small",
            termToEntryIds,
            entryIdToTopTerms,
            entryMeta
        };

        const indexText = JSON.stringify(indexData);
        const projectId = entries.length > 0 ? entries[0].projectId : 'unknown';

        // Persist the summary
        return await this.contextStore.addEntry({
            sessionId,
            projectId,
            type: 'index_v1',
            source: 'indexing_service',
            text: indexText,
            meta: {
                charLen: indexText.length,
                tokenEst: Math.ceil(indexText.length / 4),
                hash: crypto.createHash('sha256').update(indexText).digest('hex').slice(0, 16),
                fromTurnId,
                toTurnId
            }
        });
    }

    /**
     * Build and save an index snapshot for all document chunks in a session
     */
    async buildDocumentIndexSnapshot(sessionId: string): Promise<ContextEntry> {
        const entries = await this.contextStore.getEntriesByType(sessionId, 'doc_chunk');

        const termToEntryIds: Record<string, string[]> = {};
        const entryIdToTopTerms: Record<string, string[]> = {};
        const entryMeta: Record<string, IndexV1Meta> = {};

        for (const entry of entries) {
            const topTerms = extractTopTerms(entry.text);
            entryIdToTopTerms[entry.entryId] = topTerms;

            entryMeta[entry.entryId] = {
                type: entry.type,
                createdAt: entry.createdAt,
                charLen: entry.meta.charLen,
                source: entry.source
            };

            for (const term of topTerms) {
                if (!termToEntryIds[term]) {
                    termToEntryIds[term] = [];
                }
                const list = termToEntryIds[term];
                if (!list.includes(entry.entryId)) {
                    list.push(entry.entryId);
                    if (list.length > 200) {
                        list.shift();
                    }
                }
            }
        }

        const indexData: IndexV1Data = {
            indexVersion: "v1",
            builtAt: new Date().toISOString(),
            covers: { docChunkIds: entries.map(e => e.entryId) },
            tokenizer: "simple",
            stopwords: "default_en_small",
            termToEntryIds,
            entryIdToTopTerms,
            entryMeta
        };

        const indexText = JSON.stringify(indexData);
        const projectId = entries.length > 0 ? entries[0].projectId : 'global';

        // Persist the document index
        return await this.contextStore.addEntry({
            sessionId,
            projectId,
            type: 'index_v1',
            source: 'doc_index',
            text: indexText,
            meta: {
                charLen: indexText.length,
                tokenEst: Math.ceil(indexText.length / 4),
                hash: crypto.createHash('sha256').update(indexText).digest('hex').slice(0, 16),
                isDocIndex: true as const
            }
        });
    }
}