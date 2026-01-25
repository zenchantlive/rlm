/**
 * Approval Gate Bug Detection Tests
 *
 * These tests are written to EXPOSE BUGS in the current implementation.
 * They should FAIL against the current code, proving the bugs exist.
 *
 * TDD RED PHASE: These tests document what SHOULD happen.
 */

import { describe, it, expect } from 'vitest';

/**
 * Extract the path normalization logic from rlm-engine.ts for isolated testing.
 * This is the CURRENT (buggy) implementation.
 */
function normalizePathCurrent(rawPath: string): string {
    let path = rawPath || '';
    // Current implementation from rlm-engine.ts:334
    path = path.replace(/^(\.\/|workspace\/)/, '');
    return path;
}

/**
 * Check if a path should trigger the approval gate.
 * Mirrors logic from rlm-engine.ts:336
 */
function shouldGateCurrent(rawPath: string): boolean {
    const path = normalizePathCurrent(rawPath);
    return path.startsWith('specs/') || path.startsWith('plans/');
}

describe('Approval Gate Path Normalization - BUG DETECTION', () => {

    describe('BUGS: Path variations that bypass gating', () => {

        // BUG 1: Double prefix doesn't get fully stripped
        it('BUG: ./workspace/specs/foo.md bypasses gate (double prefix)', () => {
            // This SHOULD gate, but current implementation won't
            // Because ./workspace/ -> workspace/specs/foo.md (only strips ./)
            expect(shouldGateCurrent('./workspace/specs/foo.md')).toBe(true);
        });

        // BUG 2: workspace prefix followed by ./ doesn't work
        it('BUG: workspace/./specs/foo.md bypasses gate (embedded ./)', () => {
            // After stripping workspace/, we get ./specs/foo.md
            // But that still starts with ./, not specs/
            expect(shouldGateCurrent('workspace/./specs/foo.md')).toBe(true);
        });

        // BUG 3: Repeated workspace prefix
        it('BUG: workspace/workspace/specs/foo.md bypasses gate (double workspace)', () => {
            // Only first workspace/ is stripped
            expect(shouldGateCurrent('workspace/workspace/specs/foo.md')).toBe(true);
        });

        // BUG 4: Case sensitivity
        it('BUG: Specs/foo.md (capital S) bypasses gate', () => {
            // JavaScript startsWith is case-sensitive
            expect(shouldGateCurrent('Specs/foo.md')).toBe(true);
        });

        it('BUG: SPECS/foo.md (all caps) bypasses gate', () => {
            expect(shouldGateCurrent('SPECS/foo.md')).toBe(true);
        });

        it('BUG: Plans/feature.md (capital P) bypasses gate', () => {
            expect(shouldGateCurrent('Plans/feature.md')).toBe(true);
        });

        // BUG 5: Path traversal
        it('BUG: specs/../specs/foo.md bypasses gate (path traversal)', () => {
            // After normalization with path.normalize(), this would become specs/foo.md
            // But current regex doesn't handle this
            expect(shouldGateCurrent('specs/../specs/foo.md')).toBe(true);
        });

        it('BUG: ./specs/../specs/foo.md bypasses gate', () => {
            expect(shouldGateCurrent('./specs/../specs/foo.md')).toBe(true);
        });

        // BUG 6: Windows-style paths (if running on Windows or cross-platform)
        it('BUG: workspace\\specs\\foo.md (backslashes) bypasses gate', () => {
            // Windows paths use backslashes
            expect(shouldGateCurrent('workspace\\specs\\foo.md')).toBe(true);
        });

        // BUG 7: Multiple leading ./
        it('BUG: ././specs/foo.md bypasses gate (multiple ./)', () => {
            expect(shouldGateCurrent('././specs/foo.md')).toBe(true);
        });

        // BUG 8: Trailing slashes on workspace
        it('BUG: workspace//specs/foo.md bypasses gate (double slash)', () => {
            expect(shouldGateCurrent('workspace//specs/foo.md')).toBe(true);
        });

        // BUG 9: Absolute paths (if ever passed)
        it('BUG: /workspace/specs/foo.md bypasses gate (absolute path)', () => {
            // Leading / means the prefix doesn't match
            expect(shouldGateCurrent('/workspace/specs/foo.md')).toBe(true);
        });
    });

    describe('WORKING: Paths that correctly trigger gating', () => {
        // These should pass (document what works)

        it('specs/foo.md triggers gate', () => {
            expect(shouldGateCurrent('specs/foo.md')).toBe(true);
        });

        it('plans/feature.md triggers gate', () => {
            expect(shouldGateCurrent('plans/feature.md')).toBe(true);
        });

        it('./specs/foo.md triggers gate (single ./ prefix)', () => {
            expect(shouldGateCurrent('./specs/foo.md')).toBe(true);
        });

        it('workspace/specs/foo.md triggers gate (single workspace/ prefix)', () => {
            expect(shouldGateCurrent('workspace/specs/foo.md')).toBe(true);
        });
    });

    describe('CORRECT: Paths that should NOT trigger gating', () => {
        // Implementation files should NOT gate

        it('src/app.js does NOT trigger gate', () => {
            expect(shouldGateCurrent('src/app.js')).toBe(false);
        });

        it('workspace/index.html does NOT trigger gate', () => {
            expect(shouldGateCurrent('workspace/index.html')).toBe(false);
        });

        it('specifications/foo.md does NOT trigger gate (wrong folder name)', () => {
            // 'specifications' != 'specs'
            expect(shouldGateCurrent('specifications/foo.md')).toBe(false);
        });

        it('planning/foo.md does NOT trigger gate (wrong folder name)', () => {
            // 'planning' != 'plans'
            expect(shouldGateCurrent('planning/foo.md')).toBe(false);
        });

        it('myspecs/foo.md does NOT trigger gate (prefix match required)', () => {
            expect(shouldGateCurrent('myspecs/foo.md')).toBe(false);
        });
    });
});

describe('String Matching Status Detection - BUG DETECTION', () => {
    /**
     * Simulates the ChatInterface.tsx status detection logic (line 87)
     * This is the CURRENT (buggy) implementation.
     */
    function detectStatusFromMessageCurrent(content: string, runStatus?: string): string {
        // Current logic from ChatInterface.tsx:87
        if (content.includes('awaiting_approval') || runStatus === 'awaiting_approval') {
            return 'awaiting_approval';
        }
        return 'complete';
    }

    describe('BUGS: False positives from string matching', () => {

        it('BUG: Prose mentioning "awaiting_approval" triggers false positive', () => {
            const content = 'The system enters awaiting_approval state when you write a spec.';
            // This SHOULD return 'complete' (no actual approval pending)
            // But current implementation returns 'awaiting_approval' because of string match
            expect(detectStatusFromMessageCurrent(content)).toBe('complete');
        });

        it('BUG: Code example containing awaiting_approval triggers false positive', () => {
            const content = `Here's how status works:
\`\`\`typescript
if (status === 'awaiting_approval') {
    showApprovalGate();
}
\`\`\``;
            expect(detectStatusFromMessageCurrent(content)).toBe('complete');
        });

        it('BUG: Error message mentioning awaiting_approval triggers false positive', () => {
            const content = "Failed to transition from 'awaiting_approval' to 'running'";
            expect(detectStatusFromMessageCurrent(content)).toBe('complete');
        });

        it('BUG: Documentation about awaiting_approval triggers false positive', () => {
            const content = 'STATUS VALUES: running, complete, error, awaiting_approval';
            expect(detectStatusFromMessageCurrent(content)).toBe('complete');
        });

        it('BUG: JSON containing awaiting_approval triggers false positive', () => {
            const content = '{"status": "awaiting_approval", "other": "data"}';
            // Unless runStatus is ALSO set, this is just JSON in content
            expect(detectStatusFromMessageCurrent(content, undefined)).toBe('complete');
        });
    });

    describe('CORRECT: Proper status detection', () => {

        it('runStatus metadata should be the source of truth', () => {
            const content = 'I wrote the spec. Please review.';
            expect(detectStatusFromMessageCurrent(content, 'awaiting_approval')).toBe('awaiting_approval');
        });

        it('No runStatus and no string match = complete', () => {
            const content = 'I finished the task.';
            expect(detectStatusFromMessageCurrent(content, undefined)).toBe('complete');
        });

        it('runStatus complete should return complete', () => {
            const content = 'Done!';
            expect(detectStatusFromMessageCurrent(content, 'complete')).toBe('complete');
        });
    });
});
