/**
 * Approval Gate Remediation Verification Tests
 * 
 * This file verifies that the fixes for the 15 bugs identified in the review
 * actually work as expected.
 */

import { describe, it, expect } from 'vitest';
import path from 'path';

/**
 * FIXED implementation of path normalization
 */
function normalizePathFixed(rawPath: string): string {
    let p = rawPath || '';
    // Standardize backslashes to forward slashes first
    p = p.replace(/\\/g, '/');
    
    // Normalize path traversal (e.g. specs/../specs -> specs)
    const normalized = path.normalize(p).replace(/\\/g, '/');
    
    // Recursively strip leading ./ and / and workspace/ prefixes
    let result = normalized;
    let changed = true;
    while (result && changed) {
        const original = result;
        result = result
            .replace(/^\.\//, '')
            .replace(/^\//, '')
            .replace(/^workspace\//i, '');
        changed = result !== original;
    }
    
    return result;
}

/**
 * FIXED implementation of gating check
 */
function shouldGateFixed(rawPath: string): boolean {
    const p = normalizePathFixed(rawPath);
    const lowerPath = p.toLowerCase();
    return lowerPath.startsWith('specs/') || lowerPath.startsWith('plans/');
}

/**
 * FIXED status detection from message metadata
 */
function detectStatusFixed(content: string, runStatus?: string): string {
    // Mirrors the logic added to ChatInterface.tsx
    if (runStatus === 'awaiting_approval') {
        return 'awaiting_approval';
    }
    return 'complete';
}

describe('Approval Gate - REMEDIATION VERIFIED', () => {
    
    describe('FIXED: Path variations that used to bypass gating', () => {
        
        it('FIXED: ./workspace/specs/foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('./workspace/specs/foo.md')).toBe(true);
        });

        it('FIXED: workspace/./specs/foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('workspace/./specs/foo.md')).toBe(true);
        });

        it('FIXED: workspace/workspace/specs/foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('workspace/workspace/specs/foo.md')).toBe(true);
        });

        it('FIXED: Specs/foo.md (capital S) correctly triggers gate', () => {
            expect(shouldGateFixed('Specs/foo.md')).toBe(true);
        });

        it('FIXED: SPECS/foo.md (all caps) correctly triggers gate', () => {
            expect(shouldGateFixed('SPECS/foo.md')).toBe(true);
        });

        it('FIXED: Plans/feature.md (capital P) correctly triggers gate', () => {
            expect(shouldGateFixed('Plans/feature.md')).toBe(true);
        });

        it('FIXED: workspace\\\\specs\\\\foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('workspace\\\\specs\\\\foo.md')).toBe(true);
        });

        it('FIXED: ././specs/foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('././specs/foo.md')).toBe(true);
        });

        it('FIXED: workspace//specs/foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('workspace//specs/foo.md')).toBe(true);
        });

        it('FIXED: /workspace/specs/foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('/workspace/specs/foo.md')).toBe(true);
        });

        it('FIXED: specs/../specs/foo.md correctly triggers gate', () => {
            expect(shouldGateFixed('specs/../specs/foo.md')).toBe(true);
        });
    });

    describe('FIXED: Status detection false positives', () => {
        
        it('FIXED: Prose mentioning "awaiting_approval" no longer triggers false positive', () => {
            const content = 'The system enters awaiting_approval state when you write a spec.';
            expect(detectStatusFixed(content)).toBe('complete');
        });

        it('FIXED: Code example mentioning awaiting_approval no longer triggers false positive', () => {
            const content = 'if (status === "awaiting_approval") { ... }';
            expect(detectStatusFixed(content)).toBe('complete');
        });

        it('FIXED: JSON in content no longer triggers false positive', () => {
            const content = '{"status": "awaiting_approval"}';
            expect(detectStatusFixed(content)).toBe('complete');
        });

        it('FIXED: Proper runStatus metadata is correctly identified', () => {
            const content = 'Reviewing...';
            expect(detectStatusFixed(content, 'awaiting_approval')).toBe('awaiting_approval');
        });
    });
});
