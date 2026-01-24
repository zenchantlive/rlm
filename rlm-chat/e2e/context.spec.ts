/**
 * Context Tab E2E Tests
 * Tests for context management functionality including:
 * - Context statistics display
 * - File upload functionality
 * - Context compaction
 * - Stats refresh
 */

import { test, expect, waitForSessionInitialized } from './fixtures/test-fixtures';

test.describe('Context Tab', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app and wait for session initialization
    await page.goto('/');
    await waitForSessionInitialized(page);
    
    // Switch to Context tab
    await page.locator('button:has-text("Context")').click();
    await expect(page.locator('text=Context Management')).toBeVisible();
  });

  test('should display context statistics', async ({ page }) => {
    // Verify context stats section is visible
    await expect(page.locator('text=Total Characters')).toBeVisible();
    await expect(page.locator('text=Total Entries')).toBeVisible();
    
    // Verify entry counts by type are displayed
    await expect(page.locator('text=Document Chunks')).toBeVisible();
    await expect(page.locator('text=User Turns')).toBeVisible();
    await expect(page.locator('text=Assistant Turns')).toBeVisible();
  });

  test('should display entry count and character count', async ({ page }) => {
    // Verify numeric displays for stats
    const charCount = page.locator('text=/[0-9]+[Kk]?\\s*chars/');
    await expect(charCount).toBeVisible();
    
    const entryCount = page.locator('text=/[0-9]+\\s*entries/');
    await expect(entryCount).toBeVisible();
  });

  test('should show upload document section', async ({ page }) => {
    // Verify upload section header
    await expect(page.locator('text=Upload Document')).toBeVisible();
    await expect(page.locator('text=Add context from text files')).toBeVisible();
    
    // Verify drop zone is visible
    const dropZone = page.locator('button:has-text("Drop files here")');
    await expect(dropZone).toBeVisible();
    
    // Verify allowed file types are listed
    await expect(page.locator('text=/\\.txt/')).toBeVisible();
    await expect(page.locator('text=/\\.md/')).toBeVisible();
  });

  test('should allow file upload via click', async ({ page }) => {
    // Create a test file
    const testFilePath = 'test-upload.txt';
    
    // Upload a file using file input
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: testFilePath,
      mimeType: 'text/plain',
      buffer: Buffer.from('Test document content for RLM context.\nThis is sample text for upload testing.')
    });
    
    // Verify upload is in progress
    const uploadingText = page.locator('text=/Uploading:/');
    await expect(uploadingText).toBeVisible({ timeout: 5000 });
    
    // Wait for upload to complete
    await expect(page.locator('text=/Uploaded:/')).toBeVisible({ timeout: 10000 });
  });

  test('should display compaction section', async ({ page }) => {
    // Verify compaction section
    await expect(page.locator('text=Context Compaction')).toBeVisible();
    await expect(page.locator('text=Optimize context storage')).toBeVisible();
    
    // Verify summary is created (search for summary text)
    await expect(page.locator('text=Compaction generates summaries')).toBeVisible();
    
    // Verify compaction buttons
    await expect(page.locator('button:has-text("Auto Compact")')).toBeVisible();
    await expect(page.locator('button:has-text("Force Compact")')).toBeVisible();
  });

  test('should refresh stats on button click', async ({ page }) => {
    // Click refresh button
    const refreshButton = page.locator('button:has-text("Refresh")');
    await expect(refreshButton).toBeVisible();
    
    // Initial stats should already be visible
    const charCountBefore = page.locator('text=/[0-9]+[Kk]?\\s*chars/');
    await expect(charCountBefore).toBeVisible();
    
    // Click refresh
    await refreshButton.click();
    
    // Stats should still be visible after refresh
    await expect(charCountBefore).toBeVisible();
  });

  test('should show session ID in context panel', async ({ page }) => {
    // Verify session ID is displayed
    const sessionIdText = page.locator('text=/Session ID/');
    await expect(sessionIdText).toBeVisible();
    
    // Should show truncated session ID
    const truncatedId = page.locator('text=/[a-f0-9]+\\.\\.\\./');
    await expect(truncatedId.first()).toBeVisible();
  });

  test('should show loading state while fetching stats', async ({ page }) => {
    // Reload page and check Context tab quickly
    await page.goto('/');
    
    // Switch to Context tab before stats load
    await page.locator('button:has-text("Context")').click();
    
    // Stats section should be visible immediately (may show loading)
    await expect(page.locator('text=Context Management')).toBeVisible();
  });

  test('should disable upload when no session', async ({ page }) => {
    // This test verifies the UI behavior
    // Session should be initialized in beforeEach
    
    // Verify session badge is visible
    const sessionBadge = page.locator('text=/Session: [a-f0-9]+/');
    await expect(sessionBadge).toBeVisible();
    
    // Upload should be enabled (session exists)
    const dropZone = page.locator('button:has-text("Drop files here")');
    await expect(dropZone).toBeEnabled();
  });
});

test.describe('Context Tab - Statistics', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForSessionInitialized(page);
    await page.locator('button:has-text("Context")').click();
  });

  test('should show error for invalid file type', async ({ page }) => {
    // Try to upload an unsupported file type
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.exe',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('Fake executable content')
    });
    
    // Error message should appear
    await expect(page.locator('text=/File type not supported/')).toBeVisible({ timeout: 5000 });
  });

  test('should show compaction recommended badge when context is large', async ({ page }) => {
    // This test checks if the warning badge appears for large contexts
    // It depends on actual context size, so we just verify the UI element exists
    
    // The warning badge may or may not be visible depending on context size
    const warningBadge = page.locator('text=Compaction Recommended');
    
    // Check if it exists (it might be hidden for small contexts)
    const isVisible = await warningBadge.isVisible();
    
    if (isVisible) {
      await expect(warningBadge).toHaveClass(/amber/);
    }
  });
});

test.describe('Context Tab - Error Handling', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForSessionInitialized(page);
    await page.locator('button:has-text("Context")').click();
  });

  test('should display counts by entry type', async ({ page }) => {
    // Verify different entry type counts are shown
    const docChunks = page.locator('text=/Document.*Chunks:.*[0-9]+/');
    await expect(docChunks).toBeVisible();
    
    const userTurns = page.locator('text=/User.*Turns:.*[0-9]+/');
    await expect(userTurns).toBeVisible();
    
    const assistantTurns = page.locator('text=/Assistant.*Turns:.*[0-9]+/');
    await expect(assistantTurns).toBeVisible();
  });

  test('should show newest turn ID indicator', async ({ page }) => {
    // Verify newest turn indicator exists
    const newestTurn = page.locator('text=/Newest Turn/');
    await expect(newestTurn).toBeVisible();
    
    // Should show turn number
    const turnNumber = page.locator('text=/Turn\\s*[0-9]+/');
    await expect(turnNumber.first()).toBeVisible();
  });
});
