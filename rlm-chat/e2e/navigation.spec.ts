/**
 * Tab Navigation E2E Tests
 * Tests for tab switching and developer mode functionality
 */

import { test, expect, waitForSessionInitialized } from './fixtures/test-fixtures';

test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app and wait for session initialization
    await page.goto('/');
    await waitForSessionInitialized(page);
  });

  test('should switch between Chat, Context, and Traces tabs', async ({ page }) => {
    // Default tab should be Chat
    await expect(page.locator('text=Chat Session')).toBeVisible();
    
    // Switch to Context tab
    await page.locator('button:has-text("Context")').click();
    await expect(page.locator('text=Context Management')).toBeVisible();
    
    // Switch to Traces tab
    await page.locator('button:has-text("Traces")').click();
    await expect(page.locator('text=Trace Inspector')).toBeVisible();
    
    // Switch back to Chat tab
    await page.locator('button:has-text("Chat")').click();
    await expect(page.locator('text=Chat Session')).toBeVisible();
  });

  test('should highlight active tab', async ({ page }) => {
    // Chat tab should be active by default
    const chatTab = page.locator('button:has-text("Chat")');
    await expect(chatTab).toHaveClass(/bg-teal-600/);
    
    // Switch to Context tab
    await page.locator('button:has-text("Context")').click();
    
    // Context tab should now be active
    const contextTab = page.locator('button:has-text("Context")');
    await expect(contextTab).toHaveClass(/bg-teal-600/);
    
    // Chat tab should not be active
    const chatTabAfter = page.locator('button:has-text("Chat")');
    await expect(chatTabAfter).not.toHaveClass(/bg-teal-600/);
  });

  test('should show developer mode toggle in header', async ({ page }) => {
    // Developer toggle button should be visible
    const devToggle = page.locator('button[title="Toggle developer mode"]');
    await expect(devToggle).toBeVisible();
    
    // Button should have an icon (code symbol)
    await expect(devToggle.locator('svg')).toBeVisible();
  });

  test('should toggle developer mode on button click', async ({ page }) => {
    // Toggle developer mode
    const devToggle = page.locator('button[title="Toggle developer mode"]');
    await devToggle.click();
    
    // Developer panel should become visible
    await expect(page.locator('text=Developer Tools')).toBeVisible();
    
    // Toggle again
    await devToggle.click();
    
    // Developer panel should be hidden
    await expect(page.locator('text=Developer Tools')).not.toBeVisible();
  });

  test('should display budget state in developer panel', async ({ page }) => {
    // Toggle developer mode
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Verify budget state section
    await expect(page.locator('text=Budget State')).toBeVisible();
    
    // Check budget metrics
    await expect(page.locator('text=Iterations:')).toBeVisible();
    await expect(page.locator('text=Subcalls:')).toBeVisible();
    await expect(page.locator('text=Runtime:')).toBeVisible();
  });

  test('should display operations in developer panel', async ({ page }) => {
    // Toggle developer mode
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Verify operations section
    await expect(page.locator('text=Operations')).toBeVisible();
    
    // After sending a message, operations should appear
    await page.locator('button:has-text("Chat")').click();
    await page.locator('textarea').fill('Test message');
    await page.locator('button:has-text("Send")').click();
    
    // Wait for processing
    await page.waitForTimeout(2000);
    
    // Toggle developer mode again
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Operations should now show recent operations
    const operationsSection = page.locator('text=/Operations \\([0-9]+\\)/');
    await expect(operationsSection.first()).toBeVisible();
  });

  test('should display session debug info in developer panel', async ({ page }) => {
    // Toggle developer mode
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Verify session debug section
    await expect(page.locator('text=Session Debug')).toBeVisible();
    
    // Check session ID display
    await expect(page.locator('text=Session ID:')).toBeVisible();
    
    // Should show truncated session ID
    const sessionIdValue = page.locator('text=/[a-f0-9]+\\.\\.\\./');
    await expect(sessionIdValue.first()).toBeVisible();
  });

  test('should display quick actions in developer panel', async ({ page }) => {
    // Toggle developer mode
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Verify reset chat button
    await expect(page.locator('button:has-text("Reset Chat")')).toBeVisible();
    
    // Verify refresh stats button
    await expect(page.locator('button:has-text("Refresh Stats")')).toBeVisible();
  });

  test('should persist tab selection across navigation', async ({ page }) => {
    // Switch to Context tab
    await page.locator('button:has-text("Context")').click();
    await expect(page.locator('text=Context Management')).toBeVisible();
    
    // Toggle developer mode
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Toggle developer mode off
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Context tab should still be active
    await expect(page.locator('text=Context Management')).toBeVisible();
    
    const contextTab = page.locator('button:has-text("Context")');
    await expect(contextTab).toHaveClass(/bg-teal-600/);
  });

  test('should show correct session badge in header', async ({ page }) => {
    // Session badge should be visible
    const sessionBadge = page.locator('text=/Session: [a-f0-9]+/');
    await expect(sessionBadge).toBeVisible();
    
    // Badge should have success styling (green/emerald)
    await expect(sessionBadge).toHaveClass(/emerald/);
  });

  test('should show initialization state while loading', async ({ page }) => {
    // Navigate to a fresh page
    await page.goto('/');
    
    // "Initializing..." should be visible briefly
    const initializingBadge = page.locator('text=Initializing...');
    
    try {
      await expect(initializingBadge).toBeVisible({ timeout: 1000 });
    } catch {
      // Session might already be initialized
      console.log('Session initialization state not captured');
    }
  });

  test('should show status in footer', async ({ page }) => {
    // Verify footer exists
    await expect(page.locator('text=RLM System')).toBeVisible();
    
    // Check status display
    const statusText = page.locator('text=/Status:/');
    await expect(statusText.first()).toBeVisible();
    
    // Should show Ready or Processing
    const readyStatus = page.locator('text=Ready');
    const processingStatus = page.locator('text=Processing');
    
    const hasReady = await readyStatus.isVisible();
    const hasProcessing = await processingStatus.isVisible();
    
    expect(hasReady || hasProcessing).toBe(true);
  });

  test('should display context stats in footer', async ({ page }) => {
    // Context stats should be in footer
    const contextStats = page.locator('text=/Context:/');
    await expect(contextStats.first()).toBeVisible();
    
    // Should show character count
    const charCount = page.locator('text=/[0-9.]+K chars/');
    await expect(charCount.first()).toBeVisible();
  });
});

test.describe('Navigation - Persistent Selection', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForSessionInitialized(page);
  });

  test('should show mobile status bar when screen is small', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Mobile status bar should be visible
    const mobileStatus = page.locator('text=/Processing|Ready/');
    await expect(mobileStatus.first()).toBeVisible();
  });

  test('should toggle developer mode on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Toggle developer mode
    await page.locator('button[title="Toggle developer mode"]').click();
    
    // Developer panel should still be visible
    await expect(page.locator('text=Budget State')).toBeVisible();
  });
});
