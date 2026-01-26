import { test, expect } from '@playwright/test';
import { unlink } from 'fs/promises';

test('API: Save and Read file end-to-end', async ({ request }) => {
  const testPath = 'public/test-tracer-api.txt';
  const content = 'Hello Tracer Bullet via API';
  
  // 1. Send Save Request
  const saveRes = await request.post('/api/files', {
    data: { path: testPath, content }
  });
  expect(saveRes.ok()).toBeTruthy();
  const saveBody = await saveRes.json();
  console.log('API wrote to:', saveBody.writtenTo);

  // 2. Verify via READ API (The Real User Path)
  // We rely on the API being able to read its own writes
  const readRes = await request.get(`/api/files?path=${testPath}`);
  expect(readRes.ok()).toBeTruthy();
  const readBody = await readRes.json();
  
  expect(readBody.content).toBe(content);
  
  // Cleanup (Best effort)
  if (saveBody.writtenTo) {
      try { await unlink(saveBody.writtenTo); } catch {}
  }
});