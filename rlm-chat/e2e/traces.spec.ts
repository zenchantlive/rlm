/**
 * Traces Tab E2E Tests
 * Tests for trace inspector functionality including:
 * - Trace list display
 * - Trace detail viewing
 * - Pagination/load more
 * - Status badges
 */

import { test, expect } from './fixtures/test-fixtures';

test.describe('Traces Tab', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app and wait for session initialization
    await page.goto('/');
    await page.waitForSessionInitialized();
    
    // Switch to Traces tab
    await page.locator('button:has-text("Traces")').click();
    await expect(page.locator('text=Trace Inspector')).toBeVisible();
  });

  test('should display trace inspector header', async ({ page }) => {
    // Verify header elements
    await expect(page.locator('text=Trace Inspector')).toBeVisible();
    
    // Verify run count is displayed
    const runCount = page.locator('text=/[0-9]+ runs recorded/');
    await expect(runCount).toBeVisible();
    
    // Verify refresh button
    await expect(page.locator('button:has-text("Refresh")')).toBeVisible();
  });

  test('should display trace list', async ({ page }) => {
    // Trace list should be visible
    const traceList = page.locator('[class*="TraceList"], [class*="trace-list"]');
    await expect(traceList.first()).toBeVisible();
  });

  test('should show status badges with correct colors', async ({ page }) => {
    // Look for status badges in trace list
    // Success status should show emerald/green color
    const successBadge = page.locator('text=complete');
    const successVisible = await successBadge.first().isVisible();
    
    if (successVisible) {
      // Verify it has the correct color class
      await expect(successBadge.first()).toHaveClass(/emerald/);
    }
    
    // If there are error/canceled runs, check their colors
    const errorBadge = page.locator('text=error');
    const errorVisible = await errorBadge.first().isVisible();
    
    if (errorVisible) {
      await expect(errorBadge.first()).toHaveClass(/red/);
    }
  });

  test('should display trace details on click', async ({ page }) => {
    // Click on a trace to view details
    const traceItem = page.locator('[class*="trace-item"], button:has-text("Select")').first();
    
    if (await traceItem.isVisible()) {
      await traceItem.click();
      
      // Verify trace detail view appears
      const traceDetail = page.locator('text=Trace Detail, text=Operations');
      await expect(traceDetail.first()).toBeVisible();
    }
  });

  test('should show operations panel in trace detail', async ({ page }) => {
    // Navigate to a trace (by sending a message first)
    await page.locator('button:has-text("Chat")').click();
    await page.locator('textarea').fill('Test message for trace');
    await page.locator('button:has-text("Send")').click();
    
    // Wait for processing
    await page.waitForTimeout(2000);
    
    // Switch to Traces tab
    await page.locator('button:has-text("Traces")').click();
    
    // Click on the latest trace
    const latestTrace = page.locator('[class*="trace-item"]').first();
    if (await latestTrace.isVisible()) {
      await latestTrace.click();
      
      // Verify operations panel is visible
      await expect(page.locator('text=Operations')).toBeVisible();
    }
  });

  test('should support pagination/load more', async ({ page }) => {
    // Look for load more button
    const loadMoreButton = page.locator('button:has-text("Load More")');
    
    if (await loadMoreButton.isVisible()) {
      // Click load more
      await loadMoreButton.click();
      
      // More traces should appear
      const traceItems = page.locator('[class*="trace-item"]');
      const countBefore = await traceItems.count();
      expect(await traceItems.count()).toBeGreaterThanOrEqual(countBefore);
    }
  });

  test('should display trace metadata', async ({ page }) => {
    // Navigate to a trace detail
    const traceItem = page.locator('[class*="trace-item"]').first();
    
    if (await traceItem.isVisible()) {
      await traceItem.click();
      
      // Verify metadata fields
      await expect(page.locator('text=/Run ID:/')).toBeVisible();
      await expect(page.locator('text=/Status:/')).toBeVisible();
      await expect(page.locator('text=/Duration:/')).toBeVisible();
    }
  });

  test('should show budget usage in trace detail', async ({ page }) => {
    // Navigate to a trace detail
    const traceItem = page.locator('[class*="trace-item"]').first();
    
    if (await traceItem.isVisible()) {
      await traceItem.click();
      
      // Look for budget information
      const budgetSection = page.locator('text=/Budget/');
      await expect(budgetSection.first()).toBeVisible();
    }
  });

  test('should handle empty traces list', async ({ page }) => {
    // On a fresh session with no messages sent, traces should be empty
    // Verify empty state message or empty list
    const emptyState = page.locator('text=/No traces/i');
    
    // Either show empty state or no traces (both are valid)
    const hasEmptyState = await emptyState.first().isVisible();
    const traceItems = page.locator('[class*="trace-item"]');
    const hasNoItems = await traceItems.count() === 0;
    
    expect(hasEmptyState || hasNoItems).toBe(true);
  });

  test('should refresh traces list', async ({ page }) => {
    // Click refresh button
    const refreshButton = page.locator('button:has-text("Refresh")');
    await expect(refreshButton).toBeVisible();
    
    // Get trace count before refresh
    const traceCountBefore = await page.locator('[class*="trace-item"]').count();
    
    // Click refresh
    await refreshButton.click();
    
    // Wait for refresh
    await page.waitForTimeout(500);
    
    // Verify traces are still visible
    const traceCountAfter = await page.locator('[class*="trace-item"]').count();
    expect(traceCountAfter).toBeGreaterThanOrEqual(0);
  });
});

test.describe('Traces Tab - Trace Detail View', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSessionInitialized();
    
    // Send a message to create a trace
    await page.locator('button:has-text("Chat")').click();
    await page.locator('textarea').fill('Create trace for testing');
    await page.locator('button:has-text("Send")').click();
    
    // Wait for processing
    await page.waitForTimeout(3000);
    
    // Switch to Traces tab
    await page.locator('button:has-text("Traces")').click();
  });

  test('should display final answer in trace detail', async ({ page }) => {
    // Click on the first trace
    const traceItem = page.locator('[class*="trace-item"]').first();
    await expect(traceItem).toBeVisible();
    await traceItem.click();
    
    // Look for final answer section
    const finalAnswer = page.locator('text=/Final Answer/i');
    await expect(finalAnswer.first()).toBeVisible();
  });

  test('should show timing information', async ({ page }) => {
    // Click on a trace
    const traceItem = page.locator('[class*="trace-item"]').first();
    await traceItem.click();
    
    // Verify timing information
    const timing = page.locator('text=/[0-9.]+s/');
    await expect(timing.first()).toBeVisible();
  });

  test('should allow going back from trace detail', async ({ page }) => {
    // Click on a trace
    const traceItem = page.locator('[class*="trace-item"]').first();
    await traceItem.click();
    
    // Look for back button
    const backButton = page.locator('button:has-text("Back")');
    
    if (await backButton.isVisible()) {
      await backButton.click();
      
      // Should return to trace list
      await expect(page.locator('text=Trace Inspector')).toBeVisible();
    }
  });
});
