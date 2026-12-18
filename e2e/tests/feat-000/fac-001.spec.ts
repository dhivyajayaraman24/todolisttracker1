import { expect, test } from '@playwright/test';

import { appIdentity, routeFor } from '../../support/foundation';

test('Preview opens the To-Do List Tracker entry', { tag: ['@FEAT-000', '@FAC-001'] }, async ({ page }) => {
  let routePath = '/';
  const identity = appIdentity();

  await test.step('Given the Preview is running for To-Do List Tracker', async () => {
    const route = routeFor('FAC-001', 'route-preview-root');
    routePath = route.path;
    expect(route.delivery).toBe('preview');
  });

  await test.step('When a visitor opens the Preview root', async () => {
    await page.goto(routePath);
  });

  await test.step('Then the To-Do List Tracker entry is shown', async () => {
    await expect(page.getByRole('heading', { level: 1, name: identity })).toBeVisible();
  });

  await test.step('And the application identifies itself as To-Do List Tracker', async () => {
    await expect(page).toHaveTitle(identity);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(identity);
  });
});
