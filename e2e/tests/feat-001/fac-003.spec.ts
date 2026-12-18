import { expect, test } from '@playwright/test';

import {
  cancelDelete,
  chooseStatus,
  clock,
  counts,
  deleteTask,
  editTask,
  expectCounts,
  expectTaskDetails,
  expectTaskHidden,
  formInput,
  installFixedDate,
  searchTitle,
  seedWorkspace,
  task,
  taskCard,
} from '../../support/feat001';

test('Edit a task, reject invalid edits, and cancel deletion', { tag: ['@FEAT-001', '@FAC-003'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  const original = task('edit-target-original');

  await test.step('Given the user is signed in to a workspace with a Pending task due today', async () => {
    await seedWorkspace(page, 'state-edit-delete-signed-in');
    await expect(taskCard(page, original.title)).toContainText('Due today');
  });

  await test.step('When the user edits that task', async () => {
    await taskCard(page, original.title).getByRole('button', { name: `Edit ${original.title}` }).click();
  });

  await test.step("Then the edit form opens with that task's current details", async () => {
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Edit task' })).toBeVisible();
    await expect(dialog.getByLabel('Title')).toHaveValue(original.title);
    await expect(dialog.getByLabel('Description')).toHaveValue(original.description);
    await expect(dialog.getByLabel('Due date')).toHaveValue(original.dueDate);
    await expect(dialog.getByLabel('Priority')).toHaveValue(original.priority);
  });

  await test.step('When the user saves valid replacement details', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await editTask(page, original.title, 'form-valid-edit');
  });

  await test.step('Then the same task shows the replacement title, description, due date, and priority', async () => {
    await expectTaskDetails(page, formInput('form-valid-edit'));
  });

  await test.step('And the task remains Pending', async () => {
    await expect(taskCard(page, String(formInput('form-valid-edit').title))).toContainText('Pending');
  });

  await test.step('When the user tries to save an edit with invalid fields', async () => {
    await taskCard(page, String(formInput('form-valid-edit').title)).getByRole('button', { name: `Edit ${formInput('form-valid-edit').title}` }).click();
    await page.getByRole('dialog').getByLabel('Title').fill('');
    await page.getByRole('dialog').getByLabel('Due date').fill('');
    await page.getByRole('dialog').getByLabel('Priority').selectOption('');
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  await test.step('Then the affected fields are identified for correction', async () => {
    await expect(page.getByRole('dialog').getByLabel('Title')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('dialog').getByLabel('Due date')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('dialog').getByLabel('Priority')).toHaveAttribute('aria-invalid', 'true');
  });

  await test.step('And the saved task details remain unchanged', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expectTaskDetails(page, formInput('form-valid-edit'));
  });

  await test.step('When the user starts deleting the task and cancels', async () => {
    await cancelDelete(page, String(formInput('form-valid-edit').title));
  });

  await test.step('Then the task remains in the dashboard', async () => {
    await expectTaskDetails(page, formInput('form-valid-edit'));
  });

  await test.step('And the workspace counts are unchanged', async () => {
    await expectCounts(page, counts('counts-edit-delete-start'));
  });
});

test('Confirmed deletion removes a task from the list, search, and counts', { tag: ['@FEAT-001', '@FAC-003'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);
  const target = task('delete-target');

  await test.step('Given the user is signed in to a workspace with a searchable Pending task', async () => {
    await seedWorkspace(page, 'state-edit-delete-signed-in');
    await expectTaskDetails(page, target);
  });

  await test.step('And the task is visible in matching search results', async () => {
    await chooseStatus(page, 'Pending');
    await searchTitle(page, 'archive');
    await expectTaskDetails(page, target);
  });

  await test.step('When the user confirms deletion of that task', async () => {
    await deleteTask(page, target.title);
  });

  await test.step('Then the task is removed from the dashboard', async () => {
    await searchTitle(page, '');
    await expectTaskHidden(page, target);
  });

  await test.step('And the task is removed from matching search results', async () => {
    await searchTitle(page, 'archive');
    await expectTaskHidden(page, target);
  });

  await test.step('And the Total, Pending, Completed, and Overdue counts reflect the deletion', async () => {
    await expectCounts(page, counts('counts-after-delete-target'));
  });
});

