// src/lib/engine/cancellation.ts

/**
 * Error thrown when an operation is cancelled.
 * This is a distinct error type so callers can catch and handle cancellation specifically.
 */
export class CancellationError extends Error {
    constructor(message = 'Operation was cancelled') {
        super(message);
        this.name = 'CancellationError';
    }
}

/**
 * A cancellation token that allows cooperative cancellation of async operations.
 * Used to gracefully stop RLM runs when requested by the user.
 */
export class CancellationToken {
    // Whether cancellation has been requested
    private _isCancelled = false;
    // Callbacks to invoke when cancelled
    private _callbacks: Array<() => void> = [];
    // Timeout handle for auto-cancellation
    private _timeoutHandle: NodeJS.Timeout | null = null;

    /**
     * Create a new cancellation token.
     * @param timeoutMs Optional timeout after which to auto-cancel
     */
    constructor(timeoutMs?: number) {
        // Set up auto-cancellation timeout if specified
        if (timeoutMs && timeoutMs > 0) {
            this._timeoutHandle = setTimeout(() => {
                this.cancel();
            }, timeoutMs);
        }
    }

    /**
     * Whether cancellation has been requested.
     */
    get isCancelled(): boolean {
        return this._isCancelled;
    }

    /**
     * Request cancellation.
     * All registered callbacks will be invoked.
     */
    cancel(): void {
        // Only cancel once
        if (this._isCancelled) return;

        this._isCancelled = true;

        // Clear timeout since we're cancelling now
        if (this._timeoutHandle) {
            clearTimeout(this._timeoutHandle);
            this._timeoutHandle = null;
        }

        // Invoke all callbacks
        for (const callback of this._callbacks) {
            try {
                callback();
            } catch (error) {
                console.error('Error in cancellation callback:', error);
            }
        }
    }

    /**
     * Register a callback to be invoked when cancellation is requested.
     * If already cancelled, the callback is invoked immediately.
     * @param callback The callback to invoke on cancellation
     */
    onCancel(callback: () => void): void {
        // If already cancelled, invoke immediately
        if (this._isCancelled) {
            callback();
            return;
        }

        this._callbacks.push(callback);
    }

    /**
     * Throw CancellationError if cancellation has been requested.
     * Call this at the start of each operation to enable cooperative cancellation.
     */
    throwIfCancelled(): void {
        if (this._isCancelled) {
            throw new CancellationError();
        }
    }

    /**
     * Cleanup the token, clearing any pending timeouts.
     * Call this when the run completes to prevent memory leaks.
     */
    cleanup(): void {
        if (this._timeoutHandle) {
            clearTimeout(this._timeoutHandle);
            this._timeoutHandle = null;
        }
        this._callbacks = [];
    }
}
