import { expect, test } from '@playwright/test';

import {
  addTask,
  canFillNativeDateInput,
  clock,
  counts,
  expectCounts,
  expectTaskDetails,
  formInput,
  installFixedDate,
  seedWorkspace,
  taskCard,
} from '../../support/feat001';

test('Add valid Pending tasks with and without descriptions', { tag: ['@FEAT-001', '@FAC-002'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a seeded workspace', async () => {
    await seedWorkspace(page, 'state-seeded-signed-in');
    await expectCounts(page, counts('counts-seeded-fixed-date'));
  });

  await test.step('When the user adds a task with a title, description, due date, and priority', async () => {
    await addTask(page, 'form-add-with-description');
  });

  await test.step('Then the new task appears as Pending with the saved title, description, due date, and priority', async () => {
    await expectTaskDetails(page, formInput('form-add-with-description'));
  });

  await test.step('And the workspace counts include the added task', async () => {
    await expectCounts(page, counts('counts-after-one-add'));
  });

  await test.step('When the user adds another task without a description', async () => {
    await addTask(page, 'form-add-without-description');
  });

  await test.step('Then the second new task appears as Pending with its saved title, due date, and priority', async () => {
    await expectTaskDetails(page, formInput('form-add-without-description'));
  });

  await test.step('And the second new task has no description text', async () => {
    await expect(taskCard(page, String(formInput('form-add-without-description').title))).not.toContainText('Confirm stall size');
    await expectCounts(page, counts('counts-after-two-adds'));
  });
});

test('Add task validation identifies required corrections without saving', { tag: ['@FEAT-001', '@FAC-002'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a seeded workspace', async () => {
    await seedWorkspace(page, 'state-seeded-signed-in');
  });

  for (const [inputId, fieldName, stepText] of [
    ['form-blank-title', 'Title', 'When the user submits an add task form with a blank title'],
    ['form-missing-date', 'Due date', 'When the user submits an add task form with a missing date'],
    ['form-invalid-date', 'Due date', 'When the user submits an add task form with an invalid date'],
    ['form-missing-priority', 'Priority', 'When the user submits an add task form with a missing priority'],
    ['form-invalid-priority', 'Priority', 'When the user submits an add task form with an invalid priority'],
  ] as const) {
    await test.step(stepText, async () => {
      await page.getByRole('button', { name: 'Add task' }).first().click();
      const fields = formInput(inputId);
      await page.getByRole('dialog').getByLabel('Title').fill(String(fields.title ?? ''));
      await page.getByRole('dialog').getByLabel('Description').fill(String(fields.description ?? ''));
      const dueDate = String(fields.dueDate ?? '');
      await page.getByRole('dialog').getByLabel('Due date').fill(
        canFillNativeDateInput(dueDate) ? dueDate : '',
      );
      if (['Low', 'Medium', 'High'].includes(String(fields.priority ?? ''))) {
        await page.getByRole('dialog').getByLabel('Priority').selectOption(String(fields.priority));
      } else {
        await page.getByRole('dialog').getByLabel('Priority').selectOption('');
      }
      await page.getByRole('dialog').getByRole('button', { name: 'Add task' }).click();
    });

    await test.step(`Then the ${fieldName === 'Title' ? 'title' : fieldName === 'Due date' ? 'due date' : 'priority'} field is identified for correction`, async () => {
      await expect(page.getByRole('dialog').getByLabel(fieldName)).toHaveAttribute('aria-invalid', 'true');
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    });

    await test.step('And no task is added', async () => {
      await expectCounts(page, counts('counts-seeded-fixed-date'));
    });
  }
});

