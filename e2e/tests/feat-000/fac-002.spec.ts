import { expect, test } from '@playwright/test';

import { appIdentity, routeFor, staticUrl } from '../../support/foundation';

test('Static build opens from a nested base path', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  let routePath = '/todo-list-tracker/';
  const identity = appIdentity();

  await test.step('Given the static build is published beneath a nested base path', async () => {
    const route = routeFor('FAC-002', 'route-static-nested-base');
    routePath = route.path;
    expect(route.delivery).toBe('static');
  });

  await test.step('When a visitor opens that nested app address', async () => {
    await page.goto(staticUrl(routePath));
  });

  await test.step('Then the To-Do List Tracker entry is shown', async () => {
    await expect(page.getByRole('heading', { level: 1, name: identity })).toBeVisible();
  });

  await test.step('And the application identifies itself as To-Do List Tracker', async () => {
    await expect(page).toHaveTitle(identity);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(identity);
  });
});

test('Static dashboard hash link opens from a nested base path', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  let routePath = '/todo-list-tracker/#/dashboard';
  const identity = appIdentity();

  await test.step('Given the static build is published beneath a nested base path', async () => {
    const route = routeFor('FAC-002', 'route-static-nested-dashboard');
    routePath = route.path;
    expect(route.delivery).toBe('static');
  });

  await test.step('When a visitor opens the dashboard hash link for that nested app', async () => {
    await page.goto(staticUrl(routePath));
  });

  await test.step('Then the To-Do List Tracker entry is shown', async () => {
    await expect(page.getByRole('heading', { level: 1, name: identity })).toBeVisible();
  });

  await test.step('And the application identifies itself as To-Do List Tracker', async () => {
    await expect(page).toHaveTitle(identity);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(identity);
  });
});
