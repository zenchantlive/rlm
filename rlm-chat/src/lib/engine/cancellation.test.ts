// src/lib/engine/cancellation.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CancellationToken, CancellationError } from './cancellation';

describe('CancellationToken', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('creation and initial state', () => {
        it('should not be cancelled initially', () => {
            const token = new CancellationToken();
            expect(token.isCancelled).toBe(false);
        });
    });

    describe('cancellation', () => {
        it('should become cancelled after cancel() is called', () => {
            const token = new CancellationToken();
            token.cancel();
            expect(token.isCancelled).toBe(true);
        });

        it('should call onCancel callback when cancelled', () => {
            const token = new CancellationToken();
            const callback = vi.fn();
            token.onCancel(callback);
            token.cancel();
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it('should call callback immediately if already cancelled', () => {
            const token = new CancellationToken();
            token.cancel();
            const callback = vi.fn();
            token.onCancel(callback);
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe('throwIfCancelled', () => {
        it('should not throw if not cancelled', () => {
            const token = new CancellationToken();
            expect(() => token.throwIfCancelled()).not.toThrow();
        });

        it('should throw CancellationError if cancelled', () => {
            const token = new CancellationToken();
            token.cancel();
            expect(() => token.throwIfCancelled()).toThrow(CancellationError);
        });
    });

    describe('timeout', () => {
        it('should auto-cancel after timeout', () => {
            const token = new CancellationToken(1000);
            expect(token.isCancelled).toBe(false);

            vi.advanceTimersByTime(1001);

            expect(token.isCancelled).toBe(true);
        });

        it('should not auto-cancel before timeout', () => {
            const token = new CancellationToken(1000);

            vi.advanceTimersByTime(999);

            expect(token.isCancelled).toBe(false);
        });
    });

    describe('cleanup', () => {
        it('should clear timeout on cleanup', () => {
            const token = new CancellationToken(1000);
            token.cleanup();

            vi.advanceTimersByTime(2000);

            // Should not auto-cancel after cleanup
            expect(token.isCancelled).toBe(false);
        });
    });
});
