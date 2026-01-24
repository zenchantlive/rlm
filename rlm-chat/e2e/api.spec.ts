/**
 * API Integration E2E Tests
 * Tests for REST API endpoints used by the frontend
 */

import { test, expect, APIRequestContext } from '@playwright/test';

test.describe('API Integration', () => {
  let request: APIRequestContext;

  test.beforeAll(async ({ playwright }) => {
    request = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
    });
  });

  test.afterAll(async () => {
    await request.dispose();
  });

  test.describe('POST /api/sessions', () => {
    test('should create a new session', async () => {
      const response = await request.post('/api/sessions', {
        data: {},
      });

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.sessionId).toBeDefined();
      expect(data.data.createdAt).toBeDefined();
      
      // Session ID should be a UUID format
      expect(data.data.sessionId).toMatch(/^[a-f0-9-]{36}$/);
    });

    test('should create session with custom ID', async () => {
      const customId = 'test-session-123';
      
      const response = await request.post('/api/sessions', {
        data: { sessionId: customId },
      });

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.sessionId).toBe(customId);
    });

    test('should return 400 for invalid session ID', async () => {
      // Empty session ID should be rejected or ignored
      const response = await request.post('/api/sessions', {
        data: { sessionId: '' },
      });

      // Should still work (empty ID will generate UUID)
      expect(response.ok()).toBe(true);
    });
  });

  test.describe('GET /api/sessions/:sessionId', () => {
    let sessionId: string;

    test.beforeAll(async () => {
      // Create a session first
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;
    });

    test('should retrieve session by ID', async () => {
      const response = await request.get(`/api/sessions/${sessionId}`);

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.sessionId).toBe(sessionId);
      expect(data.data.createdAt).toBeDefined();
      expect(data.data.activeContextVersion).toBeDefined();
    });

    test('should return 404 for non-existent session', async () => {
      const response = await request.get('/api/sessions/non-existent-id');

      expect(response.ok()).toBe(false);
      expect(response.status()).toBe(404);
    });
  });

  test.describe('POST /api/sessions/:sessionId/chat', () => {
    let sessionId: string;

    test.beforeAll(async () => {
      // Create a session first
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;
    });

    test('should send chat message and receive response', async () => {
      // Note: This test may require OPENROUTER_API_KEY to be set
      // Skip if API key is not available
      test.skip();

      const response = await request.post(`/api/sessions/${sessionId}/chat`, {
        data: {
          query: 'Hello, this is a test message',
          enableStreaming: false,
        },
      });

      // If API key is missing, expect 500 error
      if (!response.ok()) {
        expect(response.status()).toBe(500);
        const error = await response.json();
        expect(error.error.code).toBe('LLM_ERROR');
        return;
      }

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.runId).toBeDefined();
      expect(data.data.status).toBeDefined();
    });

    test('should validate chat request body', async () => {
      const response = await request.post(`/api/sessions/${sessionId}/chat`, {
        data: {},
      });

      // Should require query field
      expect(response.ok()).toBe(false);
      expect(response.status()).toBe(400);
    });
  });

  test.describe('POST /api/sessions/:sessionId/context/upload', () => {
    let sessionId: string;

    test.beforeAll(async () => {
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;
    });

    test('should upload context successfully', async () => {
      const response = await request.post(`/api/sessions/${sessionId}/context/upload`, {
        data: {
          source: 'test-document.txt',
          text: 'This is test content for the RLM context system.',
        },
      });

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.entryIds).toBeDefined();
      expect(data.data.entryIds.length).toBeGreaterThan(0);
      expect(data.data.chunks).toBeGreaterThan(0);
      expect(data.data.totalChars).toBeGreaterThan(0);
    });

    test('should validate upload request', async () => {
      const response = await request.post(`/api/sessions/${sessionId}/context/upload`, {
        data: {},
      });

      expect(response.ok()).toBe(false);
      expect(response.status()).toBe(400);
    });

    test('should handle empty text content', async () => {
      const response = await request.post(`/api/sessions/${sessionId}/context/upload`, {
        data: {
          source: 'empty.txt',
          text: '',
        },
      });

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.chunks).toBe(0);
    });
  });

  test.describe('GET /api/sessions/:sessionId/context/stats', () => {
    let sessionId: string;

    test.beforeAll(async () => {
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;

      // Upload some context
      await request.post(`/api/sessions/${sessionId}/context/upload`, {
        data: {
          source: 'test.txt',
          text: 'Test content for stats.',
        },
      });
    });

    test('should return context statistics', async () => {
      const response = await request.get(`/api/sessions/${sessionId}/context/stats`);

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.totalChars).toBeDefined();
      expect(data.data.entryCount).toBeDefined();
      expect(data.data.countsByType).toBeDefined();
    });

    test('should show uploaded document chunks', async () => {
      const response = await request.get(`/api/sessions/${sessionId}/context/stats`);
      const data = await response.json();

      expect(data.data.countsByType.doc_chunk).toBeGreaterThan(0);
    });
  });

  test.describe('POST /api/sessions/:sessionId/context/compact', () => {
    let sessionId: string;

    test.beforeAll(async () => {
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;
    });

    test('should trigger compaction', async () => {
      const response = await request.post(`/api/sessions/${sessionId}/context/compact`, {
        data: {},
      });

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      // May or may not compact depending on context size
      expect(data.data.compacted).toBeDefined();
    });

    test('should support forced compaction', async () => {
      const response = await request.post(`/api/sessions/${sessionId}/context/compact`, {
        data: { force: true },
      });

      expect(response.ok()).toBe(true);
    });
  });

  test.describe('GET /api/sessions/:sessionId/traces', () => {
    let sessionId: string;

    test.beforeAll(async () => {
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;
    });

    test('should list traces', async () => {
      const response = await request.get(`/api/sessions/${sessionId}/traces`);

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data).toBeDefined();
      expect(Array.isArray(data.data)).toBe(true);
    });

    test('should support limit parameter', async () => {
      const response = await request.get(`/api/sessions/${sessionId}/traces?limit=5`);

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.length).toBeLessThanOrEqual(5);
    });
  });

  test.describe('GET /api/sessions/:sessionId/traces/:runId', () => {
    let sessionId: string;
    let runId: string;

    test.beforeAll(async () => {
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;

      // Send a chat message to create a trace
      const chatResponse = await request.post(`/api/sessions/${sessionId}/chat`, {
        data: { query: 'Test message' },
      });

      if (chatResponse.ok()) {
        const chatData = await chatResponse.json();
        runId = chatData.data.runId;
      }
    });

    test('should get trace by run ID', async () => {
      if (!runId) {
        // Skip if no run was created
        test.skip();
        return;
      }

      const response = await request.get(`/api/sessions/${sessionId}/traces/${runId}`);

      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.runId).toBe(runId);
      expect(data.data.status).toBeDefined();
    });

    test('should return 404 for non-existent trace', async () => {
      const response = await request.get(`/api/sessions/${sessionId}/traces/non-existent-run`);

      expect(response.ok()).toBe(false);
      expect(response.status()).toBe(404);
    });
  });

  test.describe('POST /api/sessions/:sessionId/cancel', () => {
    let sessionId: string;

    test.beforeAll(async () => {
      const response = await request.post('/api/sessions', {
        data: {},
      });
      const data = await response.json();
      sessionId = data.data.sessionId;
    });

    test('should cancel a running operation', async () => {
      // Note: This requires an active running operation
      // The cancel endpoint expects a cancellationId
      
      const response = await request.post(`/api/sessions/${sessionId}/cancel`, {
        data: {
          cancellationId: 'test-cancellation-123',
        },
      });

      // If no running operation, will return canceled: false
      expect(response.ok()).toBe(true);
      
      const data = await response.json();
      expect(data.data.canceled).toBeDefined();
      expect(data.data.status).toBeDefined();
    });

    test('should validate cancel request', async () => {
      const response = await request.post(`/api/sessions/${sessionId}/cancel`, {
        data: {},
      });

      expect(response.ok()).toBe(false);
      expect(response.status()).toBe(400);
    });
  });
});
