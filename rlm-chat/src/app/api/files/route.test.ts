import { describe, it, expect, afterAll } from 'vitest';
import { POST, GET } from './route';
import { join } from 'path';
import { unlink, readFile } from 'fs/promises';

describe('Files API (Tracer Bullet)', () => {
  const testPath = 'public/test-tracer-vitest.txt';
  const content = 'Hello Tracer Bullet Vitest';
  // With sandbox, the full path is now inside workspace/
  const fullPath = join(process.cwd(), 'workspace', testPath);

  it('should save a file to disk (in sandbox)', async () => {
    const req = new Request('http://localhost/api/files', {
      method: 'POST',
      body: JSON.stringify({ path: testPath, content }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.writtenTo).toBe(fullPath);

    // Verify on disk directly (same process context)
    const onDisk = await readFile(fullPath, 'utf-8');
    expect(onDisk).toBe(content);
  });

  it('should read the file back', async () => {
    const req = new Request(`http://localhost/api/files?path=${testPath}`, {
      method: 'GET',
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    
    const body = await res.json();
    expect(body.content).toBe(content);
  });

  it('should block path traversal', async () => {
    const req = new Request('http://localhost/api/files', {
      method: 'POST',
      body: JSON.stringify({ path: '../outside.txt', content: 'hack' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toContain('Invalid path');
  });

  it('should list files recursively (in sandbox)', async () => {
    const req = new Request('http://localhost/api/files?action=list', {
      method: 'GET',
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    
    const body = await res.json();
    expect(Array.isArray(body.files)).toBe(true);
    // Should verify it found the sandbox files
    expect(body.files).toContain('README.md'); 
    expect(body.files).not.toContain('package.json'); // Should NOT see root files
  });

  afterAll(async () => {
    try { await unlink(fullPath); } catch {}
  });
});
