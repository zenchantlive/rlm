/**
 * API Validation Tests
 */

import { describe, it, expect } from "vitest";
import {
    validateUUID,
    validateString,
    validateOptionalString,
    validateNumber,
    validateOptionalNumber,
    validateBoolean,
    validateOptionalBoolean,
    validateEnum,
    parseLimitQueryParam,
    parseOffsetQueryParam,
    parseBooleanQueryParam,
    ValidationError,
} from "./validation";

describe("validateUUID", () => {
    it("throws for non-string values", () => {
        expect(() => validateUUID(123, "sessionId")).toThrow(ValidationError);
        expect(() => validateUUID(null, "sessionId")).toThrow(ValidationError);
        expect(() => validateUUID(undefined, "sessionId")).toThrow(ValidationError);
        expect(() => validateUUID({}, "sessionId")).toThrow(ValidationError);
    });

    it("throws for invalid UUID format", () => {
        expect(() => validateUUID("not-a-uuid", "sessionId")).toThrow(/must be a valid UUID/);
        expect(() => validateUUID("", "sessionId")).toThrow(/must be a valid UUID/);
        expect(() => validateUUID("12345", "sessionId")).toThrow(/must be a valid UUID/);
        expect(() => validateUUID("550e8400-e29b-41d4-a716-446655440000", "sessionId")).not.toThrow();
    });

    it("accepts valid UUID v4 format", () => {
        const validUUID = "550e8400-e29b-41d4-a716-446655440000";
        expect(validateUUID(validUUID, "sessionId")).toBe(validUUID);
    });
});

describe("validateString", () => {
    it("throws for non-string values", () => {
        expect(() => validateString(123, 1, 100, "test")).toThrow(ValidationError);
        expect(() => validateString(null, 1, 100, "test")).toThrow(ValidationError);
    });

    it("throws for strings that are too short", () => {
        expect(() => validateString("", 1, 100, "test")).toThrow(/must be at least 1 characters/);
        expect(() => validateString("ab", 5, 100, "test")).toThrow(/must be at least 5 characters/);
    });

    it("throws for strings that are too long", () => {
        expect(() => validateString("a".repeat(101), 1, 100, "test")).toThrow(/must be at most 100 characters/);
    });

    it("accepts strings within bounds", () => {
        expect(validateString("hello", 1, 100, "test")).toBe("hello");
        expect(validateString("a".repeat(50), 1, 100, "test")).toHaveLength(50);
    });
});

describe("validateOptionalString", () => {
    it("returns undefined for null/undefined", () => {
        expect(validateOptionalString(undefined, 1, 100, "test")).toBeUndefined();
        expect(validateOptionalString(null, 1, 100, "test")).toBeUndefined();
    });

    it("validates non-null values", () => {
        expect(validateOptionalString("hello", 1, 100, "test")).toBe("hello");
        expect(() => validateOptionalString("", 1, 100, "test")).toThrow(ValidationError);
    });
});

describe("validateNumber", () => {
    it("throws for non-numeric values", () => {
        expect(() => validateNumber("abc", 1, 100, "test")).toThrow(ValidationError);
        expect(() => validateNumber(NaN, 1, 100, "test")).toThrow(ValidationError);
    });

    it("throws for numbers outside range", () => {
        expect(() => validateNumber(0, 1, 100, "test")).toThrow(/must be at least 1/);
        expect(() => validateNumber(101, 1, 100, "test")).toThrow(/must be at most 100/);
    });

    it("accepts numbers within range", () => {
        expect(validateNumber(50, 1, 100, "test")).toBe(50);
        expect(validateNumber(1, 1, 100, "test")).toBe(1);
        expect(validateNumber(100, 1, 100, "test")).toBe(100);
    });
});

describe("validateOptionalNumber", () => {
    it("returns undefined for null/undefined", () => {
        expect(validateOptionalNumber(undefined, 1, 100, "test")).toBeUndefined();
        expect(validateOptionalNumber(null, 1, 100, "test")).toBeUndefined();
    });

    it("validates non-null values", () => {
        expect(validateOptionalNumber(50, 1, 100, "test")).toBe(50);
        expect(() => validateOptionalNumber(0, 1, 100, "test")).toThrow(ValidationError);
    });
});

describe("validateBoolean", () => {
    it("throws for non-boolean values", () => {
        expect(() => validateBoolean("true", "test")).toThrow(ValidationError);
        expect(() => validateBoolean(1, "test")).toThrow(ValidationError);
        expect(() => validateBoolean(null, "test")).toThrow(ValidationError);
    });

    it("accepts boolean values", () => {
        expect(validateBoolean(true, "test")).toBe(true);
        expect(validateBoolean(false, "test")).toBe(false);
    });
});

describe("validateOptionalBoolean", () => {
    it("returns undefined for null/undefined", () => {
        expect(validateOptionalBoolean(undefined, "test")).toBeUndefined();
        expect(validateOptionalBoolean(null, "test")).toBeUndefined();
    });

    it("validates non-null values", () => {
        expect(validateOptionalBoolean(true, "test")).toBe(true);
        expect(validateOptionalBoolean(false, "test")).toBe(false);
    });
});

describe("validateEnum", () => {
    it("throws for non-string values", () => {
        expect(() => validateEnum(123, ["a", "b"], "test")).toThrow(ValidationError);
    });

    it("throws for invalid enum values", () => {
        expect(() => validateEnum("c", ["a", "b"], "test")).toThrow(/must be one of/);
    });

    it("accepts valid enum values", () => {
        expect(validateEnum("a", ["a", "b"], "test")).toBe("a");
        expect(validateEnum("b", ["a", "b"], "test")).toBe("b");
    });
});

describe("parseLimitQueryParam", () => {
    it("returns default for null", () => {
        expect(parseLimitQueryParam(null)).toBe(50);
        expect(parseLimitQueryParam(null, 25)).toBe(25);
    });

    it("parses valid limit values", () => {
        expect(parseLimitQueryParam("10")).toBe(10);
        expect(parseLimitQueryParam("100")).toBe(100);
    });

    it("throws for out-of-range values", () => {
        expect(() => parseLimitQueryParam("0")).toThrow(ValidationError);
        expect(() => parseLimitQueryParam("101")).toThrow(ValidationError);
    });
});

describe("parseOffsetQueryParam", () => {
    it("returns default for null", () => {
        expect(parseOffsetQueryParam(null)).toBe(0);
        expect(parseOffsetQueryParam(null, 10)).toBe(10);
    });

    it("parses valid offset values", () => {
        expect(parseOffsetQueryParam("0")).toBe(0);
        expect(parseOffsetQueryParam("100")).toBe(100);
    });

    it("throws for negative values", () => {
        expect(() => parseOffsetQueryParam("-1")).toThrow(ValidationError);
    });
});

describe("parseBooleanQueryParam", () => {
    it("returns default for null", () => {
        expect(parseBooleanQueryParam(null)).toBe(false);
        expect(parseBooleanQueryParam(null, true)).toBe(true);
    });

    it("parses true values", () => {
        expect(parseBooleanQueryParam("true")).toBe(true);
        expect(parseBooleanQueryParam("TRUE")).toBe(true);
        expect(parseBooleanQueryParam("1")).toBe(true);
        expect(parseBooleanQueryParam("yes")).toBe(true);
    });

    it("parses false values", () => {
        expect(parseBooleanQueryParam("false")).toBe(false);
        expect(parseBooleanQueryParam("FALSE")).toBe(false);
        expect(parseBooleanQueryParam("0")).toBe(false);
        expect(parseBooleanQueryParam("no")).toBe(false);
    });

    it("throws for invalid boolean strings", () => {
        expect(() => parseBooleanQueryParam("maybe")).toThrow(ValidationError);
    });
});
