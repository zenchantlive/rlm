# Context for Next Session - RLM Chat System Debug

## The Goal
Fix the RLM Chat System so users can send messages and get responses from the LLM.

## Current Symptom
When sending a chat message:
- Server logs show: `OpenRouter API error (401): {"error":{"message":"User not found.","code":401}}`
- Frontend shows: `Error: Cannot read properties of null (reading 'success')`
- Chat hangs indefinitely

## What We've Tried

### 1. Model Configuration Fix
- **Problem**: Engine was using `anthropic/claude-3-sonnet` but user wants Google Gemini
- **Fix**: Updated `rlm-chat/src/lib/engine/rlm-engine.ts` to use `google/gemini-3-flash-preview`
- **Result**: Still getting 401 error

### 2. Diagnostic Logging Added
Added extensive logging to `rlm-chat/src/lib/llm/openrouter-client.ts`:
```
[OpenRouterClient] API key: SET (prefix: sk-or-v1-4c41e1...)
[OpenRouterClient] Making request to https://openrouter.ai/api/v1/chat/completions
[OpenRouterClient] Authorization: Bearer sk-or-v1-4c41e1...
[OpenRouterClient] Model: google/gemini-3-flash-preview
[OpenRouterClient] Response status: 401
RLM run error: Error: OpenRouter API error (401): {"error":{"message":"User not found.","code":401}}
```

### 3. Minimal Test Script
Created `test-openrouter.js` with the simplest possible request:
```javascript
fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [{ role: 'user', content: 'Hello' }],
    }),
})
```
- **Result**: Still returns 401

### 4. API Key Verification
User insists the API key is valid and works "for sure" when tested elsewhere.

## Key Evidence
1. API key IS being read from `.env.local` (logs show "SET")
2. Authorization header IS being sent correctly (logs show Bearer prefix)
3. Model name IS correct (`google/gemini-3-flash-preview`)
4. Even the simplest possible request fails with 401

## Files Modified
- `rlm-chat/src/lib/engine/rlm-engine.ts` - Model name change
- `rlm-chat/src/lib/llm/openrouter-client.ts` - Added diagnostic logging
- `rlm-chat/test-openrouter.js` - Minimal test script (can be deleted)

## Files to Read (in order)

### 1. Project Context
- `rlm-chat/memory/project_brief.md` - Overall project description
- `rlm-chat/memory/active_state.md` - Current development phase
- `rlm-chat/memory/system_patterns.md` - Architecture decisions

### 2. Requirements
- `.kiro/specs/rlm-chat-system/requirements.md` - Full requirements spec

### 3. Core Code
- `rlm-chat/src/lib/llm/openrouter-client.ts` - The LLM client (main suspect)
- `rlm-chat/src/lib/agent/tools.ts` - Tool definitions sent to LLM
- `rlm-chat/src/lib/agent/prompts.ts` - System prompts
- `rlm-chat/src/lib/engine/rlm-engine.ts` - Main engine orchestration
- `rlm-chat/src/app/api/sessions/[sessionId]/chat/route.ts` - Chat API endpoint

### 4. Skills and Guidelines
- `.claude/skills/code-review-linus/skill.md` - Expert code review methodology
- `.claude/skills/systematic-debugging/skill.md` - Systematic debugging process
- `rlm-chat/CLAUDE.md` - Project-specific guidelines

### 5. Test Files
- `rlm-chat/src/lib/engine/rlm-engine.test.ts` - Engine tests
- `rlm-chat/test-openrouter.js` - Our minimal test (delete after)

## Questions for Next Session

1. Could the OpenRouter "User not found" error be caused by the **tool schema format** being incompatible with Gemini's expected format?

2. Could the **HTTP headers** (`HTTP-Referer`, `X-Title`) cause issues with certain models?

3. Could the **system prompt** (`ROOT_SYSTEM_PROMPT` in `prompts.ts`) contain something that triggers authentication failure?

4. Could this be a **Next.js API route caching/hot reload** issue where old code is still running?

5. Could the API key work in curl but fail in Node.js `fetch` due to some encoding difference?

6. Could the issue be **case sensitivity** in the model name or headers?

## What to Try Next
1. Test with curl from the command line to isolate Node.js vs OpenRouter
2. Try a different model (e.g., `openai/gpt-4o`) to see if Gemini-specific
3. Remove ALL extra headers and try again
4. Check if the tools array being sent causes issues
5. Verify the exact raw bytes being sent in the request

## Note
The API key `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` should NOT be shared publicly. User claims it works when tested "elsewhere."
