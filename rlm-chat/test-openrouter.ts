/**
 * Minimal test script to verify OpenRouter API access
 * Run with: npx tsx test-openrouter.ts
 */
import 'dotenv/config';

const API_KEY = process.env.OPENROUTER_API_KEY;
if (!API_KEY) {
    console.error('OPENROUTER_API_KEY not set in environment');
    process.exit(1);
}

async function testOpenRouter() {
    console.log('Testing OpenRouter API...');
    console.log('API key prefix:', API_KEY!.substring(0, 15) + '...');

    // Most minimal request possible
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${API_KEY}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model: 'google/gemini-3-flash-preview',
            messages: [{ role: 'user', content: 'Hello' }],
        }),
    });

    console.log('Status:', response.status);
    console.log('Status text:', response.statusText);

    const data = await response.json().catch(() => ({ error: 'Failed to parse JSON' }));
    console.log('Response:', JSON.stringify(data, null, 2));

    if (!response.ok) {
        console.error('Request failed!');
        process.exit(1);
    }

    console.log('Success!');
    process.exit(0);
}

testOpenRouter();
