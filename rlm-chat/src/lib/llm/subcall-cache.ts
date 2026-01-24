import crypto from 'crypto';

export interface CacheEntry {
    result: string;
    timestamp: number;
}

/**
 * LRU cache for subcall results to avoid redundant LLM calls.
 * Uses Map's insertion order for LRU tracking.
 */
export class SubcallCache {
    private cache: Map<string, CacheEntry> = new Map();
    private ttl: number;
    private maxSize: number;

    constructor(ttlMinutes = 60, maxSize = 1000) {
        this.ttl = ttlMinutes * 60 * 1000;
        this.maxSize = maxSize;
    }

    /**
     * Generate a unique cache key from text, instruction, and model
     */
    private generateKey(text: string, instruction: string, model: string): string {
        const hash = crypto.createHash('sha256')
            .update(text + instruction + model)
            .digest('hex');
        return hash;
    }

    /**
     * Get a cached result.
     * Implements LRU by moving accessed entries to the end of the Map.
     */
    async get(text: string, instruction: string, model: string): Promise<string | null> {
        const key = this.generateKey(text, instruction, model);
        const entry = this.cache.get(key);

        if (!entry) return null;

        // Check TTL expiration
        if (Date.now() - entry.timestamp > this.ttl) {
            this.cache.delete(key);
            return null;
        }

        // LRU: Move to end by deleting and re-inserting
        // Map maintains insertion order, so this makes it "most recently used"
        this.cache.delete(key);
        this.cache.set(key, entry);

        return entry.result;
    }

    /**
     * Set a cached result.
     * Evicts least recently used entry if at capacity.
     */
    async set(text: string, instruction: string, model: string, result: string): Promise<void> {
        const key = this.generateKey(text, instruction, model);

        // If key already exists, delete it first so re-insertion moves it to end
        if (this.cache.has(key)) {
            this.cache.delete(key);
        } else if (this.cache.size >= this.maxSize) {
            // Evict the oldest entry (first in Map iteration order = LRU)
            const oldestKey = this.cache.keys().next().value;
            if (oldestKey) {
                this.cache.delete(oldestKey);
            }
        }

        this.cache.set(key, {
            result,
            timestamp: Date.now()
        });
    }

    /**
     * Get current cache size
     */
    size(): number {
        return this.cache.size;
    }

    /**
     * Clear all cached entries
     */
    clear(): void {
        this.cache.clear();
    }
}

