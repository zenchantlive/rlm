import { describe, it, expect } from 'vitest';
import { Budget } from './budget';
import { RunBudget } from '../db/context-store';

// Helper to create a budget configuration
function createBudgetConfig(overrides: Partial<RunBudget> = {}): RunBudget {
    return {
        maxIterations: 8,
        maxSubcalls: 40,
        maxInputCharsPerSubcall: 200000,
        maxRuntimeMs: 90000,
        usedIterations: 0,
        usedSubcalls: 0,
        usedInputChars: 0,
        usedOutputChars: 0,
        startTime: Date.now(),
        ...overrides
    };
}

describe('Budget', () => {
    describe('canMakeSubcall', () => {
        it('allows subcall when under all limits', () => {
            const budget = new Budget(createBudgetConfig());
            expect(budget.canMakeSubcall(1000)).toBe(true);
        });

        it('rejects subcall when max subcalls reached', () => {
            const budget = new Budget(createBudgetConfig({
                usedSubcalls: 40,
                maxSubcalls: 40
            }));
            expect(budget.canMakeSubcall(100)).toBe(false);
            expect(budget.getStatus()).toBe('max_subcalls_reached');
        });

        it('rejects subcall when input chars exceed limit', () => {
            const budget = new Budget(createBudgetConfig({
                maxInputCharsPerSubcall: 1000
            }));
            expect(budget.canMakeSubcall(1001)).toBe(false);
            expect(budget.canMakeSubcall(1000)).toBe(true);
        });

        it('rejects subcall when timed out', () => {
            const budget = new Budget(createBudgetConfig({
                maxRuntimeMs: 1000,
                startTime: Date.now() - 2000 // 2 seconds ago
            }));
            expect(budget.canMakeSubcall(100)).toBe(false);
            expect(budget.isTimedOut()).toBe(true);
            expect(budget.getStatus()).toBe('timeout_reached');
        });
    });

    describe('recordSubcall', () => {
        it('increments subcall counter and char usage', () => {
            const budget = new Budget(createBudgetConfig());

            budget.recordSubcall(1000, 500);

            const config = budget.getConfig();
            expect(config.usedSubcalls).toBe(1);
            expect(config.usedInputChars).toBe(1000);
            expect(config.usedOutputChars).toBe(500);
        });

        it('accumulates multiple subcalls', () => {
            const budget = new Budget(createBudgetConfig());

            budget.recordSubcall(1000, 500);
            budget.recordSubcall(2000, 1000);

            const config = budget.getConfig();
            expect(config.usedSubcalls).toBe(2);
            expect(config.usedInputChars).toBe(3000);
            expect(config.usedOutputChars).toBe(1500);
        });
    });

    describe('recordIteration', () => {
        it('increments iteration counter', () => {
            const budget = new Budget(createBudgetConfig());

            budget.recordIteration();
            budget.recordIteration();

            expect(budget.getConfig().usedIterations).toBe(2);
        });
    });

    describe('isExceeded', () => {
        it('returns false when under all limits', () => {
            const budget = new Budget(createBudgetConfig());
            expect(budget.isExceeded()).toBe(false);
        });

        it('returns true when max iterations reached', () => {
            const budget = new Budget(createBudgetConfig({
                usedIterations: 8,
                maxIterations: 8
            }));
            expect(budget.isExceeded()).toBe(true);
            expect(budget.getStatus()).toBe('max_iterations_reached');
        });

        it('returns true when max subcalls reached', () => {
            const budget = new Budget(createBudgetConfig({
                usedSubcalls: 40,
                maxSubcalls: 40
            }));
            expect(budget.isExceeded()).toBe(true);
        });

        it('returns true when timed out', () => {
            const budget = new Budget(createBudgetConfig({
                maxRuntimeMs: 100,
                startTime: Date.now() - 200
            }));
            expect(budget.isExceeded()).toBe(true);
        });
    });

    describe('getStatus', () => {
        it('returns ok when under all limits', () => {
            const budget = new Budget(createBudgetConfig());
            expect(budget.getStatus()).toBe('ok');
        });
    });

    describe('startTime initialization', () => {
        it('initializes startTime when set to 0', () => {
            const before = Date.now();
            const budget = new Budget(createBudgetConfig({ startTime: 0 }));
            const after = Date.now();

            const startTime = budget.getConfig().startTime;
            expect(startTime).toBeGreaterThanOrEqual(before);
            expect(startTime).toBeLessThanOrEqual(after);
        });
    });
});
