import { describe, it, expect } from 'vitest';
import { GET } from './[...path]/route';

describe('Sandbox File Server (Tracer Bullet)', () => {
  it('should serve index.html from workspace', async () => {
    const req = new Request('http://localhost/api/sandbox/index.html');
    const params = Promise.resolve({ path: ['index.html'] });
    
    const res = await GET(req, { params });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/html');
    expect(res.headers.get('Content-Security-Policy')).toContain("connect-src 'none'");
    
    const text = await res.text();
    expect(text).toContain('Hello from Workspace');
  });

  it('should block path traversal', async () => {
    const req = new Request('http://localhost/api/sandbox/../package.json');
    const params = Promise.resolve({ path: ['..', 'package.json'] });
    
    const res = await GET(req, { params });
    expect(res.status).toBe(403);
  });

  it('should return 404 for missing file', async () => {
    const req = new Request('http://localhost/api/sandbox/missing.txt');
    const params = Promise.resolve({ path: ['missing.txt'] });
    
    const res = await GET(req, { params });
    expect(res.status).toBe(404);
  });
});
