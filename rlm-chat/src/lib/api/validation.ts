/**
 * Input Validation Utilities
 *
 * Reusable validators for API request parameters.
 * All functions throw ValidationError on invalid input.
 */

// ============================================================================
// Validation Error
// ============================================================================

export class ValidationError extends Error {
    constructor(
        public readonly code: string,
        message: string,
        public readonly field?: string
    ) {
        super(message);
        this.name = "ValidationError";
    }
}

// ============================================================================
// UUID Validation
// ============================================================================

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateUUID(value: unknown, paramName: string): string {
    if (typeof value !== "string") {
        throw new ValidationError("VALIDATION_ERROR", `${paramName} must be a string`, paramName);
    }

    if (!UUID_REGEX.test(value)) {
        throw new ValidationError("INVALID_UUID", `${paramName} must be a valid UUID v4`, paramName);
    }

    return value;
}

// ============================================================================
// String Validation
// ============================================================================

export function validateString(
    value: unknown,
    min: number,
    max: number,
    fieldName: string
): string {
    if (typeof value !== "string") {
        throw new ValidationError("VALIDATION_ERROR", `${fieldName} must be a string`, fieldName);
    }

    if (value.length < min) {
        throw new ValidationError(
            "STRING_TOO_SHORT",
            `${fieldName} must be at least ${min} characters`,
            fieldName
        );
    }

    if (value.length > max) {
        throw new ValidationError(
            "STRING_TOO_LONG",
            `${fieldName} must be at most ${max} characters`,
            fieldName
        );
    }

    return value;
}

export function validateOptionalString(
    value: unknown,
    min: number,
    max: number,
    fieldName: string
): string | undefined {
    if (value === undefined || value === null) {
        return undefined;
    }
    return validateString(value, min, max, fieldName);
}

// ============================================================================
// Number Validation
// ============================================================================

export function validateNumber(
    value: unknown,
    min: number,
    max: number,
    fieldName: string
): number {
    const num = Number(value);

    if (Number.isNaN(num)) {
        throw new ValidationError("VALIDATION_ERROR", `${fieldName} must be a number`, fieldName);
    }

    if (num < min) {
        throw new ValidationError(
            "NUMBER_TOO_SMALL",
            `${fieldName} must be at least ${min}`,
            fieldName
        );
    }

    if (num > max) {
        throw new ValidationError(
            "NUMBER_TOO_LARGE",
            `${fieldName} must be at most ${max}`,
            fieldName
        );
    }

    return num;
}

export function validateOptionalNumber(
    value: unknown,
    min: number,
    max: number,
    fieldName: string
): number | undefined {
    if (value === undefined || value === null) {
        return undefined;
    }
    return validateNumber(value, min, max, fieldName);
}

// ============================================================================
// Boolean Validation
// ============================================================================

export function validateBoolean(value: unknown, fieldName: string): boolean {
    if (typeof value !== "boolean") {
        throw new ValidationError("VALIDATION_ERROR", `${fieldName} must be a boolean`, fieldName);
    }
    return value;
}

export function validateOptionalBoolean(value: unknown, fieldName: string): boolean | undefined {
    if (value === undefined || value === null) {
        return undefined;
    }
    return validateBoolean(value, fieldName);
}

// ============================================================================
// Enum Validation
// ============================================================================

export function validateEnum<T extends string>(
    value: unknown,
    allowedValues: T[],
    fieldName: string
): T {
    if (typeof value !== "string") {
        throw new ValidationError("VALIDATION_ERROR", `${fieldName} must be a string`, fieldName);
    }

    if (!allowedValues.includes(value as T)) {
        throw new ValidationError(
            "INVALID_ENUM",
            `${fieldName} must be one of: ${allowedValues.join(", ")}`,
            fieldName
        );
    }

    return value as T;
}

// ============================================================================
// Query Parameter Validation
// ============================================================================

export function parseLimitQueryParam(value: string | null, defaultValue = 50): number {
    if (value === null) return defaultValue;

    const parsed = validateNumber(value, 1, 100, "limit");
    return parsed;
}

export function parseOffsetQueryParam(value: string | null, defaultValue = 0): number {
    if (value === null) return defaultValue;

    const parsed = validateNumber(value, 0, Number.MAX_SAFE_INTEGER, "offset");
    return parsed;
}

export function parseBooleanQueryParam(value: string | null, defaultValue = false): boolean {
    if (value === null) return defaultValue;

    const lower = value.toLowerCase();
    if (lower === "true" || lower === "1" || lower === "yes") return true;
    if (lower === "false" || lower === "0" || lower === "no") return false;

    throw new ValidationError("INVALID_BOOLEAN", "Query param must be true/false");
}
