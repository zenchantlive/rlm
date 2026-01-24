/**
 * SSE (Server-Sent Events) Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
    createSSEStream,
    createSSEEvent,
    runStartedEvent,
    operationStartedEvent,
    operationCompletedEvent,
    finalAnswerEvent,
    runFinishedEvent,
    errorEvent,
    createSSEResponse,
    createProgressEmitter,
} from "./sse";
import { SSEEventType } from "./types";

describe("createSSEEvent", () => {
    it("creates a basic SSE event", () => {
        const event = createSSEEvent("run_started", { runId: "test-123" });
        expect(event.type).toBe("run_started");
        expect(event.data).toEqual({ runId: "test-123" });
    });

    it("handles different event types", () => {
        const eventTypes: SSEEventType[] = [
            "run_started",
            "operation_started",
            "operation_completed",
            "subcall_started",
            "subcall_completed",
            "final_answer",
            "run_finished",
            "error",
            "budget_warning",
        ];

        for (const type of eventTypes) {
            const event = createSSEEvent(type, { test: true });
            expect(event.type).toBe(type);
            expect(event.data).toEqual({ test: true });
        }
    });
});

describe("Event Helper Functions", () => {
    describe("runStartedEvent", () => {
        it("creates run_started event with query preview", () => {
            const event = runStartedEvent("run-123", "This is a long query...", true);
            expect(event.type).toBe("run_started");
            expect(event.data.runId).toBe("run-123");
            expect(event.data.queryPreview).toBe("This is a long query...");
            expect(event.data.enableStreaming).toBe(true);
        });

        it("truncates long queries to 50 chars", () => {
            const longQuery = "a".repeat(100);
            const event = runStartedEvent("run-123", longQuery, false);
            expect(event.data.queryPreview).toHaveLength(50);
        });
    });

    describe("operationStartedEvent", () => {
        it("creates operation_started event with param count", () => {
            const event = operationStartedEvent("search_terms", 3);
            expect(event.type).toBe("operation_started");
            expect(event.data.operation).toBe("search_terms");
            expect(event.data.paramCount).toBe(3);
        });
    });

    describe("operationCompletedEvent", () => {
        it("creates operation_completed event with metadata only", () => {
            const event = operationCompletedEvent(
                "search_terms",
                { count: 5, chars: 1000, cached: true },
                150
            );
            expect(event.type).toBe("operation_completed");
            expect(event.data.operation).toBe("search_terms");
            expect(event.data.resultMeta.count).toBe(5);
            expect(event.data.resultMeta.chars).toBe(1000);
            expect(event.data.resultMeta.cached).toBe(true);
            expect(event.data.duration).toBe(150);
        });

        it("handles partial metadata", () => {
            const event = operationCompletedEvent(
                "context_stats",
                { count: 10 },
                50
            );
            expect(event.data.resultMeta.count).toBe(10);
            expect(event.data.resultMeta.cached).toBeUndefined();
        });
    });

    describe("finalAnswerEvent", () => {
        it("creates final_answer event with answer length", () => {
            const event = finalAnswerEvent(500);
            expect(event.type).toBe("final_answer");
            expect(event.data.answerLength).toBe(500);
        });
    });

    describe("runFinishedEvent", () => {
        it("creates run_finished event with all metadata", () => {
            const event = runFinishedEvent("complete", 5000, 8, 3, 2);
            expect(event.type).toBe("run_finished");
            expect(event.data.status).toBe("complete");
            expect(event.data.totalTime).toBe(5000);
            expect(event.data.totalOps).toBe(8);
            expect(event.data.totalSubcalls).toBe(3);
            expect(event.data.entriesCreated).toBe(2);
        });
    });

    describe("errorEvent", () => {
        it("creates error event", () => {
            const event = errorEvent("RUN_ERROR", "Something went wrong");
            expect(event.type).toBe("error");
            expect(event.data.code).toBe("RUN_ERROR");
            expect(event.data.message).toBe("Something went wrong");
        });
    });
});

describe("createSSEStream", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("cleans up resources on cancel - prevents memory leak", async () => {
        let cleanupCalled = false;

        const stream = createSSEStream(
            (send) => {
                return {
                    cleanup: () => {
                        cleanupCalled = true;
                    },
                };
            },
            { heartbeatInterval: 100 }
        );

        const reader = stream.getReader();

        // Cancel the stream immediately - this should trigger cleanup
        await reader.cancel();

        // Advance timers - if cleanup didn't work, heartbeat would keep running
        vi.advanceTimersByTime(500);

        expect(cleanupCalled).toBe(true);
    });
});

describe("createSSEResponse", () => {
    it("creates a Response with SSE headers", () => {
        const stream = new ReadableStream();
        const response = createSSEResponse(stream);

        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toBe("text/event-stream");
        expect(response.headers.get("Cache-Control")).toBe("no-cache");
        expect(response.headers.get("Connection")).toBe("keep-alive");
    });

    it("merges custom headers", () => {
        const stream = new ReadableStream();
        const response = createSSEResponse(stream, {
            status: 201,
            headers: { "X-Custom": "value" },
        });

        expect(response.status).toBe(201);
        expect(response.headers.get("X-Custom")).toBe("value");
    });
});

describe("createProgressEmitter", () => {
    it("creates emitter that calls onProgress for events", () => {
        const events: ReturnType<typeof createProgressEmitter>["onRunStarted"][] = [];

        const emitter = createProgressEmitter((event) => {
            events.push(event as any);
        });

        emitter.onRunStarted("run-123", "test query", true);
        emitter.onOperationStarted("search_terms", { query: "test" });
        emitter.onOperationCompleted("search_terms", { count: 5 }, 100);
        emitter.onFinalAnswer(500);
        emitter.onRunFinished("complete", 5000, 8, 3, 2);

        expect(events).toHaveLength(5);
        expect(events[0].type).toBe("run_started");
        expect(events[1].type).toBe("operation_started");
        expect(events[2].type).toBe("operation_completed");
        expect(events[3].type).toBe("final_answer");
        expect(events[4].type).toBe("run_finished");
    });

    it("handles undefined onProgress", () => {
        const emitter = createProgressEmitter(undefined);

        // Should not throw
        expect(() => {
            emitter.onRunStarted("run-123", "test", true);
            emitter.onOperationStarted("test", {});
            emitter.onOperationCompleted("test", {}, 100);
            emitter.onFinalAnswer(100);
            emitter.onRunFinished("complete", 1000, 1, 0, 0);
        }).not.toThrow();
    });

    it("extracts only metadata from operation results", () => {
        const receivedEvents: ReturnType<typeof createProgressEmitter>["onOperationCompleted"][] = [];

        const emitter = createProgressEmitter((event) => {
            if (event.type === "operation_completed") {
                receivedEvents.push(event as any);
            }
        });

        // Simulate an operation result with raw text (which should NOT be included)
        emitter.onOperationCompleted(
            "search_terms",
            {
                count: 5,
                cached: true,
                charLen: 1000,
                rawText: "This should not be in the event", // This should be stripped
            },
            100
        );

        expect(receivedEvents).toHaveLength(1);
        expect(receivedEvents[0].data.resultMeta.count).toBe(5);
        expect(receivedEvents[0].data.resultMeta.cached).toBe(true);
        expect(receivedEvents[0].data.resultMeta.chars).toBe(1000);
        // rawText should NOT be in the event
        expect(receivedEvents[0].data.resultMeta.rawText).toBeUndefined();
    });
});
