# Code Review: Workspace Tracer Bullet

## Summary
The "File Editing" vertical slice works and has unit tests, but lacks security testing and robust error handling in the UI. The infinite loop bug is fixed, but the API security relies on a single check that isn't verified by tests.

---

## 🔴 Critical Issues
**[Must fix - correctness, security, data integrity risks]**

### Issue: Missing Security Tests for Path Traversal
**Impact:** Security Hole. We assume `startsWith(root)` works, but haven't proven it blocks `../../secret.env`.
**Fix:**
Add a test case to `src/app/api/files/route.test.ts`:
```typescript
it('should block path traversal', async () => {
  const req = new Request('http://localhost/api/files', {
    method: 'POST',
    body: JSON.stringify({ path: '../outside.txt', content: 'hack' }),
  });
  const res = await POST(req);
  expect(res.status).toBe(403);
});
```
**Why:** Untested security code is broken security code.

---

## 🟠 High Priority
**[Significant problems - performance, design flaws, maintainability]**

### Issue: `SimpleEditor` displays errors as code comments
**Impact:** User Confusion. If `loadFile` fails, the editor shows `// Error loading...`. If the user hits "Save", they overwrite the file with the error message!
**Fix:**
Block saving if the content is the error state, or use a separate UI state for "Load Failed".
```tsx
// SimpleEditor.tsx
if (error) return <div className="text-red-500">Failed to load: {error.message}</div>;
```
**Why:** Data Loss Risk. Overwriting a file with its own error message is a classic destructive bug.

---

## 🟡 Medium Priority
**[Quality improvements - readability, testing, minor inefficiencies]**

### Issue: `fs/promises` imports in API Route
**Impact:** Vercel Edge Runtime compatibility.
**Fix:** We are using Node runtime (`export const dynamic = 'force-dynamic'`), so it's fine for now. But if we ever move to Edge, this breaks.
**Status:** Acceptable for Tracer Bullet.

---

## 🟢 Strengths
- **Simple Architecture:** The vertical slice is clean (UI -> Hook -> API -> FS).
- **Type Safety:** Zod schemas (in the plans, though manual validation used in route) and TypeScript interfaces are used.
- **Fix Verified:** The infinite loop was correctly addressed with `useCallback`.

---

## Next Steps
1.  **Add Security Test:** Verify path traversal protection in `route.test.ts`.
2.  **Fix Editor Safety:** Prevent saving error messages in `SimpleEditor.tsx`.
3.  **Proceed to Tracer 3:** Live Preview.
