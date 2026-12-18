import { expect, test } from '@playwright/test';

import {
  clock,
  credential,
  expectSignedOut,
  installFixedDate,
  openUninitialized,
  signInWithDisplayedCredentials,
  task,
  taskCard,
} from '../../support/feat001';

test('Sign-in protects the dashboard and opens the seeded sample workspace', { tag: ['@FEAT-001', '@FAC-001'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  const demo = credential();
  const incorrect = credential('credentials-incorrect-demo-pair');

  await test.step('Given a signed-out visitor opens the dashboard link', async () => {
    await openUninitialized(page, '#/dashboard');
  });

  await test.step('Then the sign-in page is shown', async () => {
    await expectSignedOut(page);
  });

  await test.step('And no tasks are shown', async () => {
    await expect(page.getByRole('listitem')).toHaveCount(0);
  });

  await test.step('And the displayed demo email and password are visible', async () => {
    await expect(page.getByText(demo.email)).toBeVisible();
    await expect(page.getByText(demo.password)).toBeVisible();
  });

  await test.step('And the page explains that the workspace is sample-only', async () => {
    await expect(page.getByText(/Use sample data only/i)).toBeVisible();
  });

  await test.step('When the visitor tries a different email and password', async () => {
    await page.getByLabel('Email').fill(incorrect.email);
    await page.getByLabel('Password').fill(incorrect.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
  });

  await test.step('Then the sign-in page shows an incorrect credentials error', async () => {
    await expect(page.getByRole('alert')).toHaveText('Use the displayed sample credentials.');
  });

  await test.step('When the visitor signs in with the displayed demo email and password', async () => {
    await signInWithDisplayedCredentials(page);
  });

  await test.step('Then the dashboard opens', async () => {
    await expect(page.getByRole('heading', { level: 1, name: 'Task dashboard' })).toBeVisible();
  });

  await test.step('And the sample tasks include overdue Pending work, Pending work that is not overdue, and Completed work', async () => {
    await expect(taskCard(page, task('invoice').title)).toContainText('Overdue');
    await expect(taskCard(page, task('quote').title)).toContainText('Pending');
    await expect(taskCard(page, task('quote').title)).not.toContainText('Overdue');
    await expect(taskCard(page, task('receipts').title)).toContainText('Completed');
  });
});

