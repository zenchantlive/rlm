/**
 * API Error Handling
 *
 * Centralized error handling that prevents information leakage.
 * Never expose internal error details (stack traces, DB errors, etc.) to clients.
 */

import crypto from "crypto";
import { ValidationError } from "./validation";

// ============================================================================
// ApiError Class
// ============================================================================

/**
 * Concrete ApiError class for runtime instantiation.
 * Matches the ApiError interface in types.ts.
 */
export class ApiError extends Error {
    constructor(
        public readonly code: string,
        public readonly message: string,
        public readonly requestId: string
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

// ============================================================================
// Error Response Builder
// ============================================================================

/**
 * Generate a secure request ID for error correlation
 */
function generateRequestId(): string {
    return crypto.randomBytes(8).toString("hex");
}

/**
 * Create a standardized API error response
 * NEVER expose internal error details to the client
 */
export function createApiError(
    code: ApiError["code"],
    message: string,
    requestId?: string
): ApiError {
    return new ApiError(
        code,
        message,
        requestId || generateRequestId()
    );
}

// ============================================================================
// Error Codes
// ============================================================================

export const ErrorCodes = {
    // Validation errors (4xx)
    VALIDATION_ERROR: "VALIDATION_ERROR",
    INVALID_UUID: "INVALID_UUID",
    MISSING_FIELD: "MISSING_FIELD",
    UNKNOWN_FIELD: "UNKNOWN_FIELD",
    INVALID_REQUEST: "INVALID_REQUEST",

    // Not found errors (404)
    SESSION_NOT_FOUND: "SESSION_NOT_FOUND",
    ENTRY_NOT_FOUND: "ENTRY_NOT_FOUND",
    TRACE_NOT_FOUND: "TRACE_NOT_FOUND",

    // Conflict errors (409)
    SESSION_EXISTS: "SESSION_EXISTS",

    // Rate limiting (429)
    RATE_LIMITED: "RATE_LIMITED",
    TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",

    // Server errors (5xx)
    INTERNAL_ERROR: "INTERNAL_ERROR",
    DATABASE_ERROR: "DATABASE_ERROR",
    LLM_ERROR: "LLM_ERROR",
    TIMEOUT_ERROR: "TIMEOUT_ERROR",
    CANCELLATION_ERROR: "CANCELLATION_ERROR",
    SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
    GATEWAY_TIMEOUT: "GATEWAY_TIMEOUT",
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

// ============================================================================
// Error Mapping
// ============================================================================

/**
 * Map internal errors to safe API error responses
 * This is the critical security boundary - sanitize everything here
 */
export function mapToApiError(
    error: unknown,
    defaultMessage = "An internal error occurred"
): ApiError {
    const requestId = generateRequestId();

    // Handle known error types
    if (error instanceof ValidationError) {
        return createApiError(
            error.code as ApiError["code"],
            error.message,
            requestId
        );
    }

    // Default to internal error
    const code = ErrorCodes.INTERNAL_ERROR;
    const message = defaultMessage;

    // Handle known error types with specific mappings
    if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase();

        // Database errors - never expose SQL details
        if (
            errorMessage.includes("sql") ||
            errorMessage.includes("database") ||
            errorMessage.includes("sqlite")
        ) {
            return createApiError(
                ErrorCodes.DATABASE_ERROR,
                "A database error occurred",
                requestId
            );
        }

        // LLM errors - generic message, don't expose provider details
        if (
            errorMessage.includes("openrouter") ||
            errorMessage.includes("llm") ||
            errorMessage.includes("model") ||
            errorMessage.includes("api key")
        ) {
            return createApiError(
                ErrorCodes.LLM_ERROR,
                "A language model error occurred",
                requestId
            );
        }

        // Timeout errors
        if (
            errorMessage.includes("timeout") ||
            errorMessage.includes("timed out")
        ) {
            return createApiError(
                ErrorCodes.TIMEOUT_ERROR,
                "The operation timed out",
                requestId
            );
        }

        // Cancellation errors
        if (
            errorMessage.includes("cancel") ||
            errorMessage.includes("aborted")
        ) {
            return createApiError(
                ErrorCodes.CANCELLATION_ERROR,
                "The operation was cancelled",
                requestId
            );
        }

        // For unknown errors, log internally but return generic message
        console.error(`[API Error] Request ${requestId}:`, {
            name: error.name,
            message: error.message,
            stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
        });
    }

    // Log unknown errors internally
    if (!(error instanceof Error)) {
        console.error(`[API Error] Request ${requestId}: Unknown error`, error);
    }

    return createApiError(code, message, requestId);
}

// ============================================================================
// Next.js API Route Error Handler
// ============================================================================

/**
 * Safe wrapper for API route handlers
 * Catches all errors and returns standardized error responses
 */
export async function withErrorHandler<T>(
    handler: () => Promise<T>,
    options?: {
        onError?: (error: unknown, requestId: string) => void;
    }
): Promise<{ data?: T; error?: ApiError }> {
    try {
        const data = await handler();
        return { data };
    } catch (error) {
        const apiError = mapToApiError(error);
        options?.onError?.(error, apiError.requestId);
        return { error: apiError };
    }
}

// ============================================================================
// Not Found Helpers
// ============================================================================

export function sessionNotFound(sessionId: string): ApiError {
    return createApiError(
        ErrorCodes.SESSION_NOT_FOUND,
        `Session not found: ${sessionId}`
    );
}

export function entryNotFound(entryId: string): ApiError {
    return createApiError(
        ErrorCodes.ENTRY_NOT_FOUND,
        `Entry not found: ${entryId}`
    );
}

export function traceNotFound(runId: string): ApiError {
    return createApiError(
        ErrorCodes.TRACE_NOT_FOUND,
        `Trace not found: ${runId}`
    );
}

// ============================================================================
// Validation Error Helpers
// ============================================================================

export function missingField(fieldName: string): ApiError {
    return createApiError(
        ErrorCodes.MISSING_FIELD,
        `Missing required field: ${fieldName}`
    );
}

export function invalidField(fieldName: string, reason: string): ApiError {
    return createApiError(
        ErrorCodes.VALIDATION_ERROR,
        `Invalid ${fieldName}: ${reason}`
    );
}

export function invalidUUID(fieldName: string): ApiError {
    return createApiError(
        ErrorCodes.INVALID_UUID,
        `${fieldName} must be a valid UUID`
    );
}
