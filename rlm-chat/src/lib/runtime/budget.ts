import { RunBudget } from '../db/context-store';

export class Budget {
    private config: RunBudget;

    constructor(config: RunBudget) {
        this.config = { ...config };
        if (this.config.startTime === 0) {
            this.config.startTime = Date.now();
        }
    }

    public canMakeSubcall(inputChars: number): boolean {
        if (this.config.usedSubcalls >= this.config.maxSubcalls) return false;
        if (inputChars > this.config.maxInputCharsPerSubcall) return false;
        if (this.isTimedOut()) return false;
        return true;
    }

    public recordSubcall(inputChars: number, outputChars: number): void {
        this.config.usedSubcalls++;
        this.config.usedInputChars += inputChars;
        this.config.usedOutputChars += outputChars;
    }

    public recordIteration(): void {
        this.config.usedIterations++;
    }

    public isTimedOut(): boolean {
        return (Date.now() - this.config.startTime) > this.config.maxRuntimeMs;
    }

    public isExceeded(): boolean {
        return (
            this.config.usedIterations >= this.config.maxIterations ||
            this.config.usedSubcalls >= this.config.maxSubcalls ||
            this.isTimedOut()
        );
    }

    public getConfig(): RunBudget {
        return { ...this.config };
    }

    public getStatus(): string {
        if (this.config.usedIterations >= this.config.maxIterations) return 'max_iterations_reached';
        if (this.config.usedSubcalls >= this.config.maxSubcalls) return 'max_subcalls_reached';
        if (this.isTimedOut()) return 'timeout_reached';
        return 'ok';
    }
}
