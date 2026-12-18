import { expect, test } from '@playwright/test';

import {
  clock,
  expectSignedOut,
  expectTaskVisible,
  fillTaskForm,
  formInput,
  installFixedDate,
  installStorageFailureControls,
  seedWorkspace,
  setStorageFailure,
  storageOutcome,
  task,
  taskCard,
} from '../../support/feat001';

test('Storage read failure hides tasks while the session cannot be verified', { tag: ['@FEAT-001', '@FAC-010'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  await installStorageFailureControls(page);

  await test.step('Given browser storage cannot verify whether the user is signed in', async () => {
    await seedWorkspace(page, 'state-seeded-signed-in', '/');
    await setStorageFailure(page, 'read', true);
  });

  await test.step('When the user opens the dashboard link', async () => {
    await page.goto('#/dashboard');
  });

  await test.step('Then the sign-in page is shown', async () => {
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Storage needs attention' })).toBeVisible();
  });

  await test.step('And tasks stay hidden', async () => {
    await expect(page.getByRole('listitem')).toHaveCount(0);
  });

  await test.step('And the page reports that task storage could not be read', async () => {
    await expect(page.getByRole('alert')).toHaveText(storageOutcome('storage-read-unavailable').user_visible_message ?? '');
  });
});

test('Failed task save reports failure and keeps saved data unchanged', { tag: ['@FEAT-001', '@FAC-010'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  await installStorageFailureControls(page);
  const target = task('failed-save-target');

  await test.step('Given the user is signed in to a saved workspace', async () => {
    await seedWorkspace(page, 'state-failed-save-signed-in');
    await expectTaskVisible(page, target);
  });

  await test.step('When browser storage fails while the user saves a task change', async () => {
    await taskCard(page, target.title).getByRole('button', { name: `Edit ${target.title}` }).click();
    await fillTaskForm(page, formInput('form-failed-save-change'));
    await setStorageFailure(page, 'write', true);
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  await test.step('Then the dashboard reports that task storage could not be read', async () => {
    await expect(page.getByRole('status')).toContainText('Storage could not save this draft');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alert')).toContainText(storageOutcome('storage-task-commit-fails').user_visible_message ?? '');
  });

  await test.step('And the saved task data is unchanged', async () => {
    await setStorageFailure(page, 'write', false);
    await page.reload();
    await expectTaskVisible(page, target);
    await expect(taskCard(page, target.title)).toContainText(target.description);
    await expect(page.getByText(String(formInput('form-failed-save-change').title))).toHaveCount(0);
  });
});

test('Unconfirmed sign-out hides tasks until a retry completes shared sign-out', { tag: ['@FEAT-001', '@FAC-010'] }, async ({ page, context }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  await installStorageFailureControls(page);
  let second = page;

  await test.step('Given the same signed-in workspace is open in two tabs', async () => {
    await seedWorkspace(page, 'state-two-tab-signed-in');
    second = await context.newPage();
    await installFixedDate(second, clock('clock-fixed-2026-04-15').today);
    await second.goto('#/dashboard');
    await expectTaskVisible(second, task('two-tab-shared-task'));
  });

  await test.step('When browser storage fails while the user signs out in the first tab', async () => {
    await setStorageFailure(page, 'write', true);
    await page.getByRole('button', { name: 'Sign Out' }).click();
  });

  await test.step('Then tasks are hidden in the first tab', async () => {
    await expect(page.getByRole('listitem')).toHaveCount(0);
  });

  await test.step('And the first tab reports that shared sign-out was not confirmed', async () => {
    await expect(page.getByRole('alert')).toHaveText(storageOutcome('storage-sign-out-commit-fails').user_visible_message ?? '');
  });

  await test.step('And the second tab remains signed in with tasks visible', async () => {
    await expectTaskVisible(second, task('two-tab-shared-task'));
  });

  await test.step('When browser storage works again and the user retries sign-out', async () => {
    await setStorageFailure(page, 'write', false);
    await page.getByRole('button', { name: 'Retry Sign Out' }).click();
  });

  await test.step('Then both tabs return to sign-in', async () => {
    await expectSignedOut(page);
    await expectSignedOut(second);
  });

  await test.step('And neither tab shows tasks', async () => {
    await expect(page.getByRole('listitem')).toHaveCount(0);
    await expect(second.getByRole('listitem')).toHaveCount(0);
  });
});

