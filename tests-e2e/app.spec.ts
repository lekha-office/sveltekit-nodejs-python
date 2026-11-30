import { test, expect } from '@playwright/test';

test.describe('Offline-First SvelteKit PWA Boilerplate', () => {
  test('loads home page, fetches /app-config, and works on offline notes', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SvelteKit PWA Boilerplate');
    await expect(page.getByTestId('network-status')).toContainText('Online');

    // Navigate to Offline Notes demo
    await page.goto('/notes');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Offline-First Notes');

    // Simulate going offline
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.getByTestId('network-status')).toContainText('Offline');

    // Create a note while offline
    await page.locator('#note-title').fill('Created While Offline');
    await page.locator('#note-content').fill('Stored in IndexedDB');
    await page.getByTestId('add-note-btn').click();

    await expect(page.getByText('Created While Offline')).toBeVisible();
    await expect(page.getByTestId('pending-sync-badge')).toContainText('1 pending sync');

    // Restore online
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByTestId('network-status')).toContainText('Online');
  });

  test('serves manifest.webmanifest and /app-config with zero-cache headers', async ({ request }) => {
    const cfgRes = await request.get('/app-config');
    expect(cfgRes.status()).toBe(200);
    expect(cfgRes.headers()['cache-control']).toContain('no-store');
    const body = await cfgRes.json();
    expect(body.success).toBe(true);
    expect(body.data.apiBaseUrl).toBe('/api');

    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    expect(manifestRes.headers()['cache-control']).toContain('no-store');
  });
});
