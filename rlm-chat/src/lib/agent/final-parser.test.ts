import { describe, it, expect } from 'vitest';
import { extractFinalAnswer, extractFinalVars, hasFinalMarker } from './final-parser';

describe('extractFinalAnswer', () => {
    describe('basic extraction', () => {
        it('extracts simple answer', () => {
            expect(extractFinalAnswer('FINAL(Hello world)')).toBe('Hello world');
        });

        it('extracts multi-line answer', () => {
            const text = 'FINAL(Line 1\nLine 2\nLine 3)';
            expect(extractFinalAnswer(text)).toBe('Line 1\nLine 2\nLine 3');
        });

        it('trims whitespace from answer', () => {
            expect(extractFinalAnswer('FINAL(  trimmed  )')).toBe('trimmed');
        });

        it('returns null when no FINAL marker', () => {
            expect(extractFinalAnswer('Just regular text')).toBeNull();
        });
    });

    describe('balanced parentheses handling', () => {
        it('handles nested parentheses in answer', () => {
            expect(extractFinalAnswer('FINAL(Call func() and bar())'))
                .toBe('Call func() and bar()');
        });

        it('handles deeply nested parentheses', () => {
            expect(extractFinalAnswer('FINAL(outer(inner(deep)))'))
                .toBe('outer(inner(deep))');
        });

        it('handles code with multiple function calls', () => {
            const text = 'FINAL(const result = foo(bar(x), baz(y)))';
            expect(extractFinalAnswer(text)).toBe('const result = foo(bar(x), baz(y))');
        });

        it('returns null for unclosed FINAL', () => {
            expect(extractFinalAnswer('FINAL(unclosed')).toBeNull();
        });

        it('returns null for unbalanced parentheses', () => {
            expect(extractFinalAnswer('FINAL(open( without close)')).toBeNull();
        });
    });

    describe('multiple FINAL markers', () => {
        it('returns last FINAL when multiple exist', () => {
            expect(extractFinalAnswer('FINAL(first) some text FINAL(second)'))
                .toBe('second');
        });

        it('handles FINAL mentioned in text before actual FINAL', () => {
            const text = 'I will now give my FINAL answer. FINAL(The actual answer)';
            expect(extractFinalAnswer(text)).toBe('The actual answer');
        });
    });

    describe('edge cases', () => {
        it('returns null for empty string', () => {
            expect(extractFinalAnswer('')).toBeNull();
        });

        it('handles FINAL( with empty content', () => {
            expect(extractFinalAnswer('FINAL()')).toBe('');
        });

        it('handles special characters in answer', () => {
            expect(extractFinalAnswer('FINAL(Answer with $pecial ch@rs!)'))
                .toBe('Answer with $pecial ch@rs!');
        });
    });
});

describe('hasFinalMarker', () => {
    it('returns true when FINAL marker exists', () => {
        expect(hasFinalMarker('Some text FINAL(answer)')).toBe(true);
    });

    it('returns false when no FINAL marker', () => {
        expect(hasFinalMarker('Just regular text')).toBe(false);
    });

    it('returns true for incomplete FINAL marker', () => {
        expect(hasFinalMarker('FINAL(')).toBe(true);
    });
});

describe('extractFinalVars', () => {
    it('extracts single variable', () => {
        const result = extractFinalVars('FINAL_VAR(name, value)');
        expect(result).toEqual({ name: 'value' });
    });

    it('extracts multiple variables', () => {
        const text = 'FINAL_VAR(var1, value1) and FINAL_VAR(var2, value2)';
        const result = extractFinalVars(text);
        expect(result).toEqual({
            var1: 'value1',
            var2: 'value2'
        });
    });

    it('handles nested parentheses in value', () => {
        const result = extractFinalVars('FINAL_VAR(code, func(x, y))');
        expect(result).toEqual({ code: 'func(x, y)' });
    });

    it('trims whitespace from values', () => {
        const result = extractFinalVars('FINAL_VAR(name,   spaced value  )');
        expect(result).toEqual({ name: 'spaced value' });
    });

    it('returns empty object when no vars', () => {
        const result = extractFinalVars('Just regular text');
        expect(result).toEqual({});
    });

    it('rejects invalid variable names', () => {
        const result = extractFinalVars('FINAL_VAR(invalid-name, value)');
        expect(result).toEqual({});
    });

    it('handles multi-line values', () => {
        const result = extractFinalVars('FINAL_VAR(multiline, line1\nline2\nline3)');
        expect(result).toEqual({ multiline: 'line1\nline2\nline3' });
    });
});
