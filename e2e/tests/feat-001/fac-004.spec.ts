import { expect, test } from '@playwright/test';

import { clock, counts, expectCounts, installFixedDate, seedWorkspace, task, taskCard } from '../../support/feat001';

test('Complete and reopen an overdue Pending task', { tag: ['@FEAT-001', '@FAC-004'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  const target = task('complete-reopen-overdue');

  await test.step('Given the user is signed in to a workspace with a Pending task due yesterday', async () => {
    await seedWorkspace(page, 'state-overdue-single-signed-in');
    await expect(taskCard(page, target.title)).toContainText('Overdue');
    await expectCounts(page, counts('counts-before-complete-overdue'));
  });

  await test.step('When the user marks the overdue task complete', async () => {
    await taskCard(page, target.title).getByRole('button', { name: `Mark complete ${target.title}` }).click();
  });

  await test.step('Then the task moves to Completed', async () => {
    await expect(taskCard(page, target.title)).toContainText('Completed');
  });

  await test.step('And Pending decreases by one', async () => {
    await expectCounts(page, counts('counts-after-complete-overdue'));
  });

  await test.step('And Completed increases by one', async () => {
    await expectCounts(page, counts('counts-after-complete-overdue'));
  });

  await test.step('And Overdue decreases by one', async () => {
    await expectCounts(page, counts('counts-after-complete-overdue'));
  });

  await test.step('And Total is unchanged', async () => {
    await expectCounts(page, counts('counts-after-complete-overdue'));
  });

  await test.step('When the user reopens the same task', async () => {
    await taskCard(page, target.title).getByRole('button', { name: `Reopen ${target.title}` }).click();
  });

  await test.step('Then the task returns to Pending', async () => {
    await expect(taskCard(page, target.title)).toContainText('Pending');
  });

  await test.step('And the task is overdue again', async () => {
    await expect(taskCard(page, target.title)).toContainText('Overdue');
  });

  await test.step('And Pending, Completed, and Overdue return to their earlier counts', async () => {
    await expectCounts(page, counts('counts-before-complete-overdue'));
  });

  await test.step('And Total is still unchanged', async () => {
    await expectCounts(page, counts('counts-before-complete-overdue'));
  });
});

