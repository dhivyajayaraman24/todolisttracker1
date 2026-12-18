import { expect, test } from '@playwright/test';

import {
  clock,
  expectSignedOut,
  expectTaskHidden,
  expectTaskVisible,
  installFixedDate,
  seedWorkspace,
  signInWithDisplayedCredentials,
  task,
} from '../../support/feat001';

test('Refresh keeps saved workspace changes while signed in', { tag: ['@FEAT-001', '@FAC-007'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a seeded workspace', async () => {
    await seedWorkspace(page, 'state-refresh-changed-signed-in');
  });

  await test.step('And the user has added, edited, completed, and deleted tasks', async () => {
    await expectTaskVisible(page, task('refresh-added'));
    await expectTaskVisible(page, task('refresh-edited'));
    await expect(page.getByText(task('refresh-deleted').title)).toHaveCount(0);
  });

  await test.step('When the user refreshes the browser', async () => {
    await page.reload();
  });

  await test.step('Then the user remains signed in', async () => {
    await expect(page.getByRole('heading', { level: 1, name: 'Task dashboard' })).toBeVisible();
  });

  await test.step('And the saved addition is still shown', async () => {
    await expectTaskVisible(page, task('refresh-added'));
  });

  await test.step('And the saved edit is still shown', async () => {
    await expectTaskVisible(page, task('refresh-edited'));
  });

  await test.step('And the completed task is still Completed', async () => {
    await expect(page.getByRole('listitem').filter({ hasText: task('refresh-completed').title })).toContainText('Completed');
  });

  await test.step('And the deleted task is still absent', async () => {
    await expectTaskHidden(page, task('refresh-deleted'));
  });
});

test('Signing out protects tasks and signing in restores the saved workspace', { tag: ['@FEAT-001', '@FAC-007'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a saved workspace', async () => {
    await seedWorkspace(page, 'state-refresh-changed-signed-in');
    await expectTaskVisible(page, task('refresh-added'));
  });

  await test.step('When the user signs out', async () => {
    await page.getByRole('button', { name: 'Sign Out' }).click();
  });

  await test.step('Then the sign-in page is shown', async () => {
    await expectSignedOut(page);
  });

  await test.step('And no tasks are shown', async () => {
    await expect(page.getByRole('listitem')).toHaveCount(0);
  });

  await test.step('When the user uses Back', async () => {
    await page.goBack();
  });

  await test.step('Then tasks are still hidden', async () => {
    await expectSignedOut(page);
  });

  await test.step('When the user opens the dashboard link', async () => {
    await page.goto('#/dashboard');
  });

  await test.step('Then tasks are still hidden', async () => {
    await expectSignedOut(page);
  });

  await test.step('When the browser restores the dashboard page', async () => {
    await page.reload();
  });

  await test.step('Then tasks are still hidden', async () => {
    await expectSignedOut(page);
  });

  await test.step('When the user signs in again with the displayed demo email and password', async () => {
    await signInWithDisplayedCredentials(page);
  });

  await test.step('Then the same saved workspace is restored without reseeding', async () => {
    await expectTaskVisible(page, task('refresh-added'));
    await expectTaskVisible(page, task('refresh-edited'));
    await expectTaskVisible(page, task('refresh-completed'));
    await expectTaskHidden(page, task('invoice'));
  });
});

