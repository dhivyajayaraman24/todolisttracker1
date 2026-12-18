import { expect, test } from '@playwright/test';

import {
  addTask,
  clock,
  deleteTask,
  expectSignedOut,
  expectTaskHidden,
  expectTaskVisible,
  fillTaskForm,
  firstTaskCard,
  formInput,
  installFixedDate,
  seedWorkspace,
  signInWithDisplayedCredentials,
  task,
  taskCard,
} from '../../support/feat001';

test('Committed task changes and sign-out are shared across two tabs', { tag: ['@FEAT-001', '@FAC-009'] }, async ({ page, context }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  let second = page;
  await test.step('Given the same signed-in workspace is open in two tabs', async () => {
    await seedWorkspace(page, 'state-two-tab-signed-in');
    second = await context.newPage();
    await installFixedDate(second, clock('clock-fixed-2026-04-15').today);
    await second.goto('#/dashboard');
    await expectTaskVisible(second, task('two-tab-shared-task'));
  });

  await test.step('When the user adds a task in the first tab', async () => {
    await addTask(page, 'form-two-tab-add');
  });

  await test.step('Then the task appears in the second tab', async () => {
    await expectTaskVisible(second, task('two-tab-shared-task'));
  });

  await test.step('When the user completes the task in the second tab', async () => {
    await firstTaskCard(second, task('two-tab-shared-task').title).getByRole('button', { name: `Mark complete ${task('two-tab-shared-task').title}` }).click();
  });

  await test.step('Then the task is Completed in the first tab', async () => {
    await expect(firstTaskCard(page, task('two-tab-shared-task').title)).toContainText('Completed');
  });

  await test.step('When the user signs out in the first tab', async () => {
    await page.getByRole('button', { name: 'Sign Out' }).click();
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

test('A stale edit reloads the latest task and keeps the draft available', { tag: ['@FEAT-001', '@FAC-009'] }, async ({ page, context }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  const original = task('stale-edit-original');
  let second = page;

  await test.step('Given the same task is open for editing in two tabs', async () => {
    await seedWorkspace(page, 'state-stale-edit-signed-in');
    second = await context.newPage();
    await installFixedDate(second, clock('clock-fixed-2026-04-15').today);
    await second.goto('#/dashboard');
    await taskCard(page, original.title).getByRole('button', { name: `Edit ${original.title}` }).click();
    await taskCard(second, original.title).getByRole('button', { name: `Edit ${original.title}` }).click();
  });

  await test.step('When the user saves a change to the task in the first tab', async () => {
    await fillTaskForm(page, formInput('form-stale-first-save'));
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  await test.step('And the user tries to save a different change from the second tab', async () => {
    await fillTaskForm(second, formInput('form-stale-second-draft'));
    await second.getByRole('button', { name: 'Save changes' }).click();
  });

  await test.step('Then the second tab explains that the task changed elsewhere', async () => {
    await expect(second.getByRole('alert')).toContainText('changed elsewhere');
  });

  await test.step('And the latest saved task is reloaded', async () => {
    await second.getByRole('button', { name: 'Reload latest' }).click();
    await expect(second.getByRole('dialog').getByLabel('Title')).toHaveValue(String(formInput('form-stale-first-save').title));
  });

  await test.step("And the user's draft remains available to apply again", async () => {
    await expect(second.getByText(String(formInput('form-stale-second-draft').title))).toBeVisible();
  });

  await test.step('When the user reapplies the draft over the latest task', async () => {
    await second.getByRole('button', { name: 'Reapply draft' }).click();
    await second.getByRole('button', { name: 'Save changes' }).click();
  });

  await test.step('Then the task saves with the reapplied details', async () => {
    await expectTaskVisible(second, task('stale-edit-reapplied-draft'));
  });
});

test('An edit for a task deleted in another tab cannot recreate it', { tag: ['@FEAT-001', '@FAC-009'] }, async ({ page, context }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  const target = task('deleted-elsewhere-edit-target');
  let second = page;

  await test.step('Given the same task is open for editing in two tabs', async () => {
    await seedWorkspace(page, 'state-deleted-elsewhere-signed-in');
    second = await context.newPage();
    await installFixedDate(second, clock('clock-fixed-2026-04-15').today);
    await second.goto('#/dashboard');
    await taskCard(second, target.title).getByRole('button', { name: `Edit ${target.title}` }).click();
  });

  await test.step('When the user deletes the task in the first tab', async () => {
    await deleteTask(page, target.title);
  });

  await test.step('And the user tries to save edits for that task in the second tab', async () => {
    await fillTaskForm(second, formInput('form-deleted-elsewhere-edit'));
    await second.getByRole('button', { name: 'Save changes' }).click();
  });

  await test.step('Then the second tab explains that the task is no longer available', async () => {
    await expect(second.getByRole('alert')).toContainText('deleted elsewhere');
  });

  await test.step('And the task is not recreated', async () => {
    await expectTaskHidden(page, target);
    await second.getByRole('button', { name: 'Cancel' }).click();
    await expectTaskHidden(second, target);
  });

  await test.step('And the dashboard shows the latest task list', async () => {
    await expectTaskHidden(second, target);
  });
});

test('A new sign-in generation discards earlier drafts', { tag: ['@FEAT-001', '@FAC-009'] }, async ({ page, context }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  let second = page;

  await test.step('Given a signed-in user has an unsaved task draft', async () => {
    await seedWorkspace(page, 'state-two-tab-signed-in');
    second = await context.newPage();
    await installFixedDate(second, clock('clock-fixed-2026-04-15').today);
    await second.goto('#/dashboard');
    await page.getByRole('button', { name: 'Add task' }).first().click();
    await fillTaskForm(page, formInput('form-two-tab-add'));
  });

  await test.step('When another tab signs out and signs in again', async () => {
    await second.getByRole('button', { name: 'Sign Out' }).click();
    await signInWithDisplayedCredentials(second);
  });

  await test.step('Then the earlier draft is discarded', async () => {
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('And the dashboard shows the current signed-in workspace', async () => {
    await expectTaskVisible(page, task('two-tab-shared-task'));
  });
});

