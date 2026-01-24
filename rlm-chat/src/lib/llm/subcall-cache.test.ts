import { describe, it, expect, beforeEach } from 'vitest';
import { SubcallCache } from './subcall-cache';

describe('SubcallCache', () => {
    let cache: SubcallCache;

    beforeEach(() => {
        cache = new SubcallCache(60, 10); // 60 min TTL, max 10 entries for testing
    });

    describe('get and set', () => {
        it('returns null for cache miss', async () => {
            const result = await cache.get('text', 'instruction', 'model');
            expect(result).toBeNull();
        });

        it('returns cached value on hit', async () => {
            await cache.set('text', 'instruction', 'model', 'cached result');
            const result = await cache.get('text', 'instruction', 'model');
            expect(result).toBe('cached result');
        });

        it('differentiates by text', async () => {
            await cache.set('text1', 'instruction', 'model', 'result1');
            await cache.set('text2', 'instruction', 'model', 'result2');

            expect(await cache.get('text1', 'instruction', 'model')).toBe('result1');
            expect(await cache.get('text2', 'instruction', 'model')).toBe('result2');
        });

        it('differentiates by instruction', async () => {
            await cache.set('text', 'instruction1', 'model', 'result1');
            await cache.set('text', 'instruction2', 'model', 'result2');

            expect(await cache.get('text', 'instruction1', 'model')).toBe('result1');
            expect(await cache.get('text', 'instruction2', 'model')).toBe('result2');
        });

        it('differentiates by model', async () => {
            await cache.set('text', 'instruction', 'model1', 'result1');
            await cache.set('text', 'instruction', 'model2', 'result2');

            expect(await cache.get('text', 'instruction', 'model1')).toBe('result1');
            expect(await cache.get('text', 'instruction', 'model2')).toBe('result2');
        });
    });

    describe('LRU eviction', () => {
        it('evicts least recently used when at capacity', async () => {
            // Fill cache to capacity (10 entries)
            for (let i = 0; i < 10; i++) {
                await cache.set(`text${i}`, 'instruction', 'model', `result${i}`);
            }
            expect(cache.size()).toBe(10);

            // Add one more, should evict the first (LRU)
            await cache.set('text_new', 'instruction', 'model', 'result_new');
            expect(cache.size()).toBe(10);

            // First entry should be evicted
            expect(await cache.get('text0', 'instruction', 'model')).toBeNull();
            // New entry should exist
            expect(await cache.get('text_new', 'instruction', 'model')).toBe('result_new');
        });

        it('moves accessed entries to end (most recently used)', async () => {
            // Fill cache
            for (let i = 0; i < 10; i++) {
                await cache.set(`text${i}`, 'instruction', 'model', `result${i}`);
            }

            // Access the first entry (makes it most recently used)
            await cache.get('text0', 'instruction', 'model');

            // Add new entries to trigger eviction
            await cache.set('textA', 'instruction', 'model', 'resultA');
            await cache.set('textB', 'instruction', 'model', 'resultB');

            // text0 should still exist (was accessed, moved to end)
            expect(await cache.get('text0', 'instruction', 'model')).toBe('result0');

            // text1 and text2 should be evicted (were LRU)
            expect(await cache.get('text1', 'instruction', 'model')).toBeNull();
            expect(await cache.get('text2', 'instruction', 'model')).toBeNull();
        });

        it('updates existing key without eviction', async () => {
            for (let i = 0; i < 10; i++) {
                await cache.set(`text${i}`, 'instruction', 'model', `result${i}`);
            }

            // Update existing key
            await cache.set('text5', 'instruction', 'model', 'updated_result');
            expect(cache.size()).toBe(10); // Size unchanged

            expect(await cache.get('text5', 'instruction', 'model')).toBe('updated_result');
        });
    });

    describe('TTL expiration', () => {
        it('returns null for expired entries', async () => {
            // Create cache with very short TTL (1ms)
            const shortTtlCache = new SubcallCache(0.00001); // ~0.6ms

            await shortTtlCache.set('text', 'instruction', 'model', 'result');

            // Wait for expiration
            await new Promise(resolve => setTimeout(resolve, 10));

            const result = await shortTtlCache.get('text', 'instruction', 'model');
            expect(result).toBeNull();
        });

        it('removes expired entries from cache on access', async () => {
            const shortTtlCache = new SubcallCache(0.00001);

            await shortTtlCache.set('text', 'instruction', 'model', 'result');
            expect(shortTtlCache.size()).toBe(1);

            await new Promise(resolve => setTimeout(resolve, 10));
            await shortTtlCache.get('text', 'instruction', 'model');

            expect(shortTtlCache.size()).toBe(0);
        });
    });

    describe('clear', () => {
        it('removes all entries', async () => {
            await cache.set('text1', 'instruction', 'model', 'result1');
            await cache.set('text2', 'instruction', 'model', 'result2');
            expect(cache.size()).toBe(2);

            cache.clear();
            expect(cache.size()).toBe(0);
            expect(await cache.get('text1', 'instruction', 'model')).toBeNull();
        });
    });

    describe('size', () => {
        it('returns current cache size', async () => {
            expect(cache.size()).toBe(0);

            await cache.set('text1', 'instruction', 'model', 'result1');
            expect(cache.size()).toBe(1);

            await cache.set('text2', 'instruction', 'model', 'result2');
            expect(cache.size()).toBe(2);
        });
    });
});
