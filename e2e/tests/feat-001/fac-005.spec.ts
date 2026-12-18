import { expect, test } from '@playwright/test';

import {
  chooseStatus,
  clock,
  counts,
  expectCounts,
  expectTaskHidden,
  expectTaskVisible,
  installFixedDate,
  searchInput,
  searchTitle,
  seedWorkspace,
  task,
} from '../../support/feat001';

test('Status filters and title search stay scoped to the selected view', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a workspace with Pending and Completed tasks', async () => {
    await seedWorkspace(page, 'state-search-signed-in');
  });

  await test.step('When the user views All tasks', async () => {
    await chooseStatus(page, 'All');
  });

  await test.step('Then Pending and Completed tasks are shown together', async () => {
    await expectTaskVisible(page, task('search-pending-title-match'));
    await expectTaskVisible(page, task('search-wrong-status-title-match'));
  });

  await test.step('When the user views Pending tasks', async () => {
    await chooseStatus(page, 'Pending');
  });

  await test.step('Then only Pending tasks are shown', async () => {
    await expectTaskVisible(page, task('search-pending-title-match'));
    await expectTaskHidden(page, task('search-wrong-status-title-match'));
  });

  await test.step('When the user views Completed tasks', async () => {
    await chooseStatus(page, 'Completed');
  });

  await test.step('Then only Completed tasks are shown', async () => {
    await expectTaskVisible(page, task('search-wrong-status-title-match'));
    await expectTaskHidden(page, task('search-pending-title-match'));
  });

  await test.step('When the user searches with mixed-case title text while viewing Pending tasks', async () => {
    await chooseStatus(page, 'Pending');
    await searchTitle(page, searchInput('search-mixed-case-quote').query);
  });

  await test.step('Then only Pending tasks with matching title text are shown', async () => {
    await expectTaskVisible(page, task('search-pending-title-match'));
  });

  await test.step('And a Pending task with the search text only in the description is not shown', async () => {
    await expectTaskHidden(page, task('search-description-only-decoy'));
  });

  await test.step('And a Completed task with a matching title is not shown', async () => {
    await expectTaskHidden(page, task('search-wrong-status-title-match'));
  });

  await test.step('And the Total, Pending, Completed, and Overdue counts still describe the whole workspace', async () => {
    await expectCounts(page, counts('counts-search-workspace'));
  });
});

test('No-result search and clearing search preserve workspace counts', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a workspace with Pending and Completed tasks', async () => {
    await seedWorkspace(page, 'state-search-signed-in');
  });

  await test.step('And the user is viewing Pending tasks', async () => {
    await chooseStatus(page, 'Pending');
  });

  await test.step('When the user searches for title text that matches no Pending task', async () => {
    await searchTitle(page, searchInput('search-no-results').query);
  });

  await test.step('Then the dashboard shows no-results feedback', async () => {
    await expect(page.getByRole('heading', { name: 'No matching tasks' })).toBeVisible();
  });

  await test.step('And the Total, Pending, Completed, and Overdue counts are unchanged', async () => {
    await expectCounts(page, counts('counts-search-workspace'));
  });

  await test.step('When the user clears the search', async () => {
    await page.getByRole('button', { name: 'Clear search' }).click();
  });

  await test.step('Then the Pending task list is restored', async () => {
    await expectTaskVisible(page, task('search-pending-title-match'));
    await expectTaskVisible(page, task('search-description-only-decoy'));
  });

  await test.step('And the Total, Pending, Completed, and Overdue counts are still unchanged', async () => {
    await expectCounts(page, counts('counts-search-workspace'));
  });
});

