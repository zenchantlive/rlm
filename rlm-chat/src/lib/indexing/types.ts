/**
 * Types for Level 1 Indexing snapshots (index_v1)
 */

export interface IndexV1Meta {
    type: string;
    turnId?: number;
    createdAt: string;
    charLen: number;
    source?: string;
}

export interface IndexV1Data {
    indexVersion: "v1";
    builtAt: string; // ISO timestamp
    covers: {
        fromTurnId?: number;
        toTurnId?: number;
        docChunkIds?: string[];
    };
    tokenizer: "simple";
    stopwords: "default_en_small";
    termToEntryIds: Record<string, string[]>; // max 200 entryIds per term
    entryIdToTopTerms: Record<string, string[]>; // for debugging
    entryMeta: Record<string, IndexV1Meta>;
    notes?: string;
}
