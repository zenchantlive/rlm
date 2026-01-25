import { RLMEngine } from '../../src/lib/engine/rlm-engine';
import { getContextStore } from '../../src/lib/db/context-store';
import { LLMClient, LLMResponse } from '../../src/lib/llm/types';
import fs from 'fs/promises';
import path from 'path';

async function testGatingMock() {
    console.log('--- STARTING MOCK TEST: APPROVAL GATE ---');
    
    const dbPath = './data/test-gate-mock.db';
    const store = getContextStore(dbPath);
    const sessionId = 'test-gate-mock-' + Date.now();

    // 1. Setup Mock LLM that writes a spec
    const mockLLM: LLMClient = {
        callRoot: async (messages): Promise<LLMResponse> => {
            // If it's the first call, return a tool call to write a spec
            if (messages.length === 2) {
                return {
                    content: 'I will write the spec.',
                    role: 'assistant',
                    finishReason: 'tool_calls',
                    usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
                    toolCalls: [
                        {
                            id: 'call_123',
                            type: 'function',
                            function: {
                                name: 'write_file',
                                arguments: JSON.stringify({ path: 'specs/calculator.md', content: '# Calculator Spec' })
                            }
                        }
                    ]
                };
            }
            // If it's the second call (which SHOULD NOT HAPPEN if gating works), return a success
            return {
                content: 'FINAL(This should not be reached)',
                role: 'assistant',
                finishReason: 'stop',
                usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
            };
        },
        callSub: async () => ({ content: '', role: 'assistant', finishReason: 'stop', usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 } })
    };

    const engine = new RLMEngine();
    // Inject mock LLM (using private access for test)
    (engine as any).llmClient = mockLLM;

    try {
        store.createSession(sessionId);
        
        const workspaceDir = path.resolve(process.cwd(), 'workspace');
        await fs.mkdir(path.join(workspaceDir, 'specs'), { recursive: true });

        console.log('Step 1: Running mock engine run...');
        const result = await engine.executeRun(sessionId, "Build a calculator");
        
        console.log('Run Status:', result.run.status);
        console.log('Final Answer:', result.run.finalAnswer || 'NONE');
        
        // Assertions
        if (result.run.status === 'awaiting_approval') {
            console.log('--- SUCCESS: ENGINE GATED AS EXPECTED ---');
        } else {
            throw new Error(`FAILURE: EXPECTED awaiting_approval, GOT ${result.run.status}`);
        }

        // Verify that the assistant turn was recorded even though we stopped early
        const entries = store.listEntries(sessionId, { newest_first: true });
        const hasAssistantTurn = entries.some(e => e.type === 'turn_assistant');
        if (!hasAssistantTurn) {
            throw new Error('FAILURE: Assistant turn was not committed to context store');
        }
        console.log('Confirmed: Assistant turn was committed.');

    } catch (error) {
        console.error('--- TEST FAILED ---');
        console.error(error);
        process.exit(1);
    } finally {
        store.close();
        try { await fs.unlink(dbPath); } catch {}
    }
}

testGatingMock();
