import { ContextStore } from '../db/context-store';
import { IndexingService } from './indexing-service';
import { extractTopTerms, tokenizeText } from './tokenizer';
import fs from 'fs';

async function testIndexing() {
    console.log('--- Testing Indexing System ---');

    // 1. Test Tokenizer
    console.log('Testing Tokenizer...');
    const text = 'The quick brown fox jumps over the lazy dog. Fox is brown.';
    const tokens = tokenizeText(text);
    console.log('Tokens:', tokens);
    const topTerms = extractTopTerms(text);
    console.log('Top Terms:', topTerms);

    if (!tokens.includes('fox') || tokens.includes('the')) {
        console.error('Tokenizer failed basic tests');
        process.exit(1);
    }
    if (topTerms[0] !== 'brown' && topTerms[0] !== 'fox') {
        // brown and fox both appear twice, tie-break is alphabetical: brown comes before fox
        console.error('Term extraction ranking failed');
        process.exit(1);
    }

    // 2. Test IndexingService
    console.log('\nTesting IndexingService...');
    const dbPath = './data/test-indexing.db';
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);

    const store = new ContextStore(dbPath);
    const service = new IndexingService(store);
    const sessionId = 'test-session-indexing';
    const projectId = 'test-project-indexing';
    store.createProject('Indexing Test Project', '.');
    store.createSession(sessionId, projectId);

    // 1. Add some sample turns
    console.log('Step 1: Adding turns...');
    await store.addEntry({
        sessionId,
        projectId,
        type: 'turn_user',
        turnId: 1,
        source: 'chat',
        text: 'What is the capital of France?',
        meta: { charLen: 34, tokenEst: 6, hash: 'test-hash-1' }
    });

    await store.addEntry({
        sessionId,
        projectId,
        type: 'turn_assistant',
        turnId: 1,
        source: 'chat',
        text: 'The capital of France is Paris. It is a major city.',
        meta: { charLen: 50, tokenEst: 8, hash: 'test-hash-2' }
    });

    // Build snapshot
    console.log('Building snapshot...');
    const indexEntry = await service.buildConversationIndexSnapshot(sessionId, 1, 1);
    const indexData = JSON.parse(indexEntry.text);

    console.log('Index contains terms:', Object.keys(indexData.termToEntryIds));
    if (!indexData.termToEntryIds['typescript']) {
        console.error('Index missing expected term "typescript"');
        process.exit(1);
    }

    console.log('Indexing System Tests Passed!');
    store.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
}

testIndexing().catch(err => {
    console.error('Test failed:', err);
    process.exit(1);
});
