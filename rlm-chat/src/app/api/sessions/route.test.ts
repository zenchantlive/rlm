/**
 * API Endpoint Tests - Sessions
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "path";

// Mock the session manager and context store before imports
const mockSessionManager = {
    createSession: vi.fn(),
    getSession: vi.fn(),
    listSessions: vi.fn(),
    deleteSession: vi.fn(),
};

vi.mock("@/lib/engine/session-manager", () => ({
    getSessionManager: () => mockSessionManager,
}));

vi.mock("@/lib/db/context-store", () => ({
    getContextStore: vi.fn(() => ({
        runInTransaction: (fn: () => void) => fn(),
    })),
}));

const route = await import("./route");
const POST = route.POST;
const GET = route.GET;

describe("POST /api/sessions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("creates a session with generated ID", async () => {
        const mockSession = {
            sessionId: "550e8400-e29b-41d4-a716-446655440000",
            createdAt: new Date().toISOString(),
            activeContextVersion: 1,
        };
        mockSessionManager.createSession.mockReturnValue(mockSession);

        const request = new Request("http://localhost:3000/api/sessions", {
            method: "POST",
            body: JSON.stringify({}),
        });

        const response = await POST(request as any);
        expect(response.status).toBe(201);

        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.data).toBeDefined();
        expect(body.data.sessionId).toBe(mockSession.sessionId);
    });

    it("creates a session with provided ID", async () => {
        const providedId = "11111111-2222-3333-4444-555555555555";
        const mockSession = {
            sessionId: providedId,
            createdAt: new Date().toISOString(),
            activeContextVersion: 1,
        };
        mockSessionManager.createSession.mockReturnValue(mockSession);

        const request = new Request("http://localhost:3000/api/sessions", {
            method: "POST",
            body: JSON.stringify({ sessionId: providedId }),
        });

        const response = await POST(request as any);
        expect(response.status).toBe(201);

        const body = await response.json();
        expect(body.data.sessionId).toBe(providedId);
    });

    it("returns 400 for invalid sessionId format", async () => {
        const request = new Request("http://localhost:3000/api/sessions", {
            method: "POST",
            body: JSON.stringify({ sessionId: "not-a-uuid" }),
        });

        const response = await POST(request as any);
        expect(response.status).toBe(400);

        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error.code).toBe("INVALID_UUID");
        expect(body.error.requestId).toBeDefined();
    });

    it("returns 409 when session already exists", async () => {
        mockSessionManager.createSession.mockImplementation(() => {
            throw new Error("Session already exists");
        });

        const request = new Request("http://localhost:3000/api/sessions", {
            method: "POST",
            body: JSON.stringify({
                sessionId: "550e8400-e29b-41d4-a716-446655440000",
            }),
        });

        const response = await POST(request as any);
        expect(response.status).toBe(409);

        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error.code).toBe("SESSION_EXISTS");
    });

    it("returns 500 for internal errors", async () => {
        mockSessionManager.createSession.mockImplementation(() => {
            throw new Error("Database error");
        });

        const request = new Request("http://localhost:3000/api/sessions", {
            method: "POST",
            body: JSON.stringify({}),
        });

        const response = await POST(request as any);
        expect(response.status).toBe(500);

        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error.code).toBe("INTERNAL_ERROR");
        // Internal error message should not leak details
        expect(body.error.message).toBe("An internal error occurred");
    });
});

describe("GET /api/sessions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns list of sessions", async () => {
        const mockSessions = [
            {
                sessionId: "550e8400-e29b-41d4-a716-446655440000",
                createdAt: "2024-01-01T00:00:00.000Z",
                activeContextVersion: 1,
            },
            {
                sessionId: "660e8400-e29b-41d4-a716-446655440001",
                createdAt: "2024-01-02T00:00:00.000Z",
                activeContextVersion: 1,
            },
        ];
        mockSessionManager.listSessions.mockReturnValue(mockSessions);

        const request = new Request("http://localhost:3000/api/sessions");
        const response = await GET(request as any);
        expect(response.status).toBe(200);

        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.data.sessions).toHaveLength(2);
        expect(body.data.total).toBe(2);
    });

    it("returns empty list when no sessions exist", async () => {
        mockSessionManager.listSessions.mockReturnValue([]);

        const request = new Request("http://localhost:3000/api/sessions");
        const response = await GET(request as any);
        expect(response.status).toBe(200);

        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.data.sessions).toHaveLength(0);
        expect(body.data.total).toBe(0);
    });
});
