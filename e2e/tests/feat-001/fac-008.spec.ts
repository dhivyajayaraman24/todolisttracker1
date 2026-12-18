import { expect, test } from '@playwright/test';

import {
  clock,
  counts,
  deleteTask,
  expectCounts,
  expectNoTasksYet,
  expectTaskHidden,
  installFixedDate,
  seedWorkspace,
  signInWithDisplayedCredentials,
  task,
} from '../../support/feat001';

test('Empty workspace stays empty across refresh and sign-in', { tag: ['@FEAT-001', '@FAC-008'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a workspace with one remaining task', async () => {
    await seedWorkspace(page, 'state-one-task-before-empty');
    await expect(page.getByText(task('empty-last-task').title)).toBeVisible();
  });

  await test.step('When the user deletes the last task', async () => {
    await deleteTask(page, task('empty-last-task').title);
  });

  await test.step('Then Total, Pending, Completed, and Overdue are zero', async () => {
    await expectCounts(page, counts('counts-empty'));
  });

  await test.step('And the dashboard says there are no tasks yet', async () => {
    await expectNoTasksYet(page);
  });

  await test.step('And Add task is available', async () => {
    await expect(
      page
        .locator('.empty-state')
        .filter({ has: page.getByRole('heading', { name: 'No tasks yet' }) })
        .getByRole('button', { name: 'Add task' }),
    ).toBeVisible();
  });

  await test.step('When the user refreshes the browser', async () => {
    await page.reload();
  });

  await test.step('Then the workspace is still empty', async () => {
    await expectNoTasksYet(page);
    await expectCounts(page, counts('counts-empty'));
  });

  await test.step('When the user signs out and signs in again', async () => {
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await signInWithDisplayedCredentials(page);
  });

  await test.step('Then the workspace is still empty', async () => {
    await expectNoTasksYet(page);
  });

  await test.step('And the sample tasks are not created again', async () => {
    await expectTaskHidden(page, task('invoice'));
    await expectCounts(page, counts('counts-empty'));
  });
});

