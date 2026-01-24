/**
 * E2E Test Fixtures
 * Common utilities and helpers for RLM Chat System tests
 */

import { test as base, expect, APIRequestContext, Page } from '@playwright/test';

/**
 * Test Fixtures
 */
export const test = base.extend({
  // Create a new session via API before test
  createSession: async ({ request }: { request: APIRequestContext }) => {
    const response = await request.post('/api/sessions', {
      data: {},
    });
    
    expect(response.ok()).toBe(true);
    const data = await response.json();
    
    return {
      sessionId: data.data.sessionId,
      cleanup: async () => {
        // Cleanup is handled by the test database
      },
    };
  },

  // Wait for session initialization on the page
  waitForSessionInitialized: async ({ page }: { page: Page }) => {
    // Wait for the session badge to appear (indicates session is initialized)
    await expect(page.locator('[class*="inline-flex"][class*="items-center"]').first()).toBeVisible({ timeout: 30000 });
    
    // Wait for initialization badge to change from "Initializing..." to session ID
    await expect(page.locator('text=Initializing...')).not.toBeVisible({ timeout: 30000 });
  },

  // Wait for processing to complete
  waitForProcessingComplete: async ({ page }: { page: Page }) => {
    // Wait for processing indicator to disappear
    const processingText = page.locator('text=Processing');
    if (await processingText.isVisible()) {
      await expect(processingText).not.toBeVisible({ timeout: 60000 });
    }
  },

  // Get session ID from the UI
  getSessionId: async ({ page }: { page: Page }) => {
    const sessionBadge = page.locator('[class*="inline-flex"][class*="items-center"] >> text=/Session: [a-f0-9]+/');
    const text = await sessionBadge.textContent();
    return text?.replace('Session: ', '');
  },

  // Helper to fill and submit chat message
  sendChatMessage: async ({ page }: { page: Page }, message: string) => {
    const textarea = page.locator('textarea');
    await textarea.fill(message);
    
    const sendButton = page.locator('button:has-text("Send")');
    await sendButton.click();
  },

  // Switch to a specific tab
  switchToTab: async ({ page }: { page: Page }, tabName: 'Chat' | 'Context' | 'Traces') => {
    const tabButton = page.locator(`button:has-text("${tabName}")`);
    await tabButton.click();
    await expect(page.locator(`text=${tabName}`).first()).toBeVisible();
  },

  // Toggle developer mode
  toggleDeveloperMode: async ({ page }: { page: Page }) => {
    const devToggle = page.locator('button[title="Toggle developer mode"]');
    await devToggle.click();
  },
});

export { expect };

/**
 * Custom Assertions
 */

/**
 * Assert that a badge has the expected variant color
 */
export async function expectBadgeVariant(page: Page, text: string, variant: 'success' | 'warning' | 'error' | 'info' | 'neutral') {
  const badge = page.locator(`.inline-flex:has-text("${text}")`);
  await expect(badge).toHaveClass(new RegExp(variant === 'success' ? 'emerald' : variant === 'warning' ? 'amber' : variant === 'error' ? 'red' : variant === 'info' ? 'teal' : 'slate'));
}

/**
 * Assert that the chat interface is visible
 */
export async function expectChatInterface(page: Page) {
  await expect(page.locator('text=Chat Session')).toBeVisible();
  await expect(page.locator('textarea')).toBeVisible();
}

/**
 * Assert that the context panel is visible
 */
export async function expectContextPanel(page: Page) {
  await expect(page.locator('text=Context Management')).toBeVisible();
  await expect(page.locator('text=Upload Document')).toBeVisible();
}

/**
 * Assert that the trace viewer is visible
 */
export async function expectTraceViewer(page: Page) {
  await expect(page.locator('text=Trace Inspector')).toBeVisible();
}

/**
 * Assert that developer panel is visible
 */
export async function expectDeveloperPanel(page: Page) {
  await expect(page.locator('text=Developer Tools')).toBeVisible();
  await expect(page.locator('text=Budget State')).toBeVisible();
}

/**
 * Wait for API response with timeout
 */
export async function waitForApiResponse(
  page: Page,
  urlPattern: string,
  options: { timeout?: number } = {}
): Promise<unknown> {
  const timeout = options.timeout || 30000;
  
  const response = await page.waitForResponse(
    (response) => response.url().includes(urlPattern) && response.status() < 400,
    { timeout }
  );
  
  return response.json();
}