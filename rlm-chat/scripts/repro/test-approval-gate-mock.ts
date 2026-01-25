import { Project, getContextStore } from '../../src/lib/db/context-store';
import { LLMClient, LLMMessage } from '../../src/lib/llm/types';
import { RLMEngine } from '../../src/lib/engine/rlm-engine';
import fs from 'fs/promises';
import path from 'path';

export async function testApprovalGateMock() {
    console.log('--- STARTING MOCK APPROVAL GATE TEST ---');
    
    const dbPath = './data/test-gate-mock.db';
    const store = getContextStore(dbPath);
    const sessionId = 'mock-session-123';

    // 1. Create a Mock LLM that returns a tool call on first interaction
    const mockLLM: LLMClient = {
        callRoot: async (messages: LLMMessage[]) => {
            if (messages.length === 2) {
                return {
                    content: 'I will write the spec.',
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
                finishReason: 'stop',
                usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
            };
        },
        callSub: async () => ({
            content: '',
            finishReason: 'stop',
            usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
        })
    };

    const engine = new RLMEngine();
    // Inject mocks
    (engine as unknown as { llmClient: LLMClient }).llmClient = mockLLM;

    try {
        const project = store.createProject('Mock Project', 'workspace') as Project;
        store.createSession(sessionId, project.projectId);
        
        const workspaceDir = path.resolve(process.cwd(), 'workspace');
        await fs.mkdir(path.join(workspaceDir, 'specs'), { recursive: true });

        console.log('Step 1: Running mock engine run...');
        const result = await engine.executeRun(sessionId, project.projectId, "Build a calculator");
        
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

testApprovalGateMock();
