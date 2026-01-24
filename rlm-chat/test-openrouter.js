// Simple test script - run with: node test-openrouter.js
const fs = require('fs');

// Read .env file manually
const envContent = fs.readFileSync('.env.local', 'utf-8');
const match = envContent.match(/OPENROUTER_API_KEY=(.+)/);
if (!match) {
    console.error('OPENROUTER_API_KEY not found in .env.local');
    process.exit(1);
}
const API_KEY = match[1].trim();

async function test() {
    console.log('Testing OpenRouter...');
    console.log('Key prefix:', API_KEY.substring(0, 15) + '...');

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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

    console.log('Status:', res.status);
    const data = await res.json().catch(() => ({ error: 'parse error' }));
    console.log('Response:', JSON.stringify(data, null, 2));

    if (!res.ok) process.exit(1);
    console.log('SUCCESS!');
}

test();
