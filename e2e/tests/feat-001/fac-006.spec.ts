import { expect, test } from '@playwright/test';

import {
  addTask,
  clock,
  counts,
  deleteTask,
  editTask,
  expectCounts,
  expectTaskHidden,
  installFixedDate,
  seedWorkspace,
  task,
  taskCard,
} from '../../support/feat001';

test('Local date boundaries determine overdue counts', { tag: ['@FEAT-001', '@FAC-006'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in on the fixed local date', async () => {
    await seedWorkspace(page, 'state-boundary-signed-in');
  });

  await test.step('And the workspace has Pending tasks due yesterday, today, and tomorrow', async () => {
    await expect(taskCard(page, task('boundary-yesterday-pending').title)).toBeVisible();
    await expect(taskCard(page, task('boundary-today-pending').title)).toBeVisible();
    await expect(taskCard(page, task('boundary-tomorrow-pending').title)).toBeVisible();
  });

  await test.step('And the workspace has a Completed task due before today', async () => {
    await expect(taskCard(page, task('boundary-before-today-completed').title)).toContainText('Completed');
  });

  await test.step('Then only the Pending task due yesterday is overdue', async () => {
    await expect(taskCard(page, task('boundary-yesterday-pending').title)).toContainText('Overdue');
    await expect(taskCard(page, task('boundary-today-pending').title)).not.toContainText('Overdue');
    await expect(taskCard(page, task('boundary-tomorrow-pending').title)).not.toContainText('Overdue');
    await expect(taskCard(page, task('boundary-before-today-completed').title)).not.toContainText('Overdue');
  });

  await test.step('And Total equals Pending plus Completed', async () => {
    await expectCounts(page, counts('counts-boundary-start'));
  });

  await test.step('And Overdue is a subset of Pending', async () => {
    await expect(taskCard(page, task('boundary-yesterday-pending').title)).toContainText('Pending');
    await expectCounts(page, counts('counts-boundary-start'));
  });
});

test('Counts update after task changes and after the date rolls forward', { tag: ['@FEAT-001', '@FAC-006'] }, async ({ page }) => {
  await installFixedDate(page, clock('clock-fixed-2026-04-15').today);

  await test.step('Given the user is signed in to a date-boundary workspace', async () => {
    await seedWorkspace(page, 'state-boundary-signed-in');
    await expectCounts(page, counts('counts-boundary-start'));
  });

  await test.step('When the user adds a Pending task due tomorrow', async () => {
    await addTask(page, 'form-date-change-tomorrow');
  });

  await test.step('Then Total and Pending increase', async () => {
    await expectCounts(page, counts('counts-boundary-after-tomorrow-add'));
  });

  await test.step('And Overdue is unchanged', async () => {
    await expectCounts(page, counts('counts-boundary-after-tomorrow-add'));
  });

  await test.step('When the user changes that task to be due yesterday', async () => {
    await editTask(page, task('date-change-added-tomorrow').title, 'form-date-change-yesterday');
  });

  await test.step('Then Overdue increases', async () => {
    await expect(taskCard(page, task('date-change-edited-yesterday').title)).toContainText('Overdue');
    await expectCounts(page, counts('counts-boundary-after-yesterday-edit'));
  });

  await test.step('When the user deletes that task', async () => {
    await deleteTask(page, task('date-change-edited-yesterday').title);
  });

  await test.step('Then Total, Pending, and Overdue return to their earlier values', async () => {
    await expectTaskHidden(page, task('date-change-edited-yesterday'));
    await expectCounts(page, counts('counts-boundary-start'));
  });

  await test.step("When the browser reopens after the local date passes a Pending task's due date", async () => {
    await seedWorkspace(page, 'state-boundary-signed-in');
    await page.evaluate(async (rollForwardTask) => {
      const request = indexedDB.open('todo-demo', 1);
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(['tasks'], 'readwrite');
        transaction.objectStore('tasks').put(rollForwardTask);
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        transaction.onerror = () => reject(transaction.error);
      });
    }, task('roll-forward-pending'));
    await page.addInitScript((fixedDateKey) => {
      const RealDate = Date;
      const fixedTime = new RealDate(`${fixedDateKey}T12:00:00`).getTime();
      class FixedDate extends RealDate {
        constructor(...args: ConstructorParameters<DateConstructor>) {
          if (args.length === 0) {
            super(fixedTime);
            return;
          }
          super(...args);
        }
        static now() {
          return fixedTime;
        }
      }
      FixedDate.UTC = RealDate.UTC;
      FixedDate.parse = RealDate.parse;
      Object.defineProperty(globalThis, 'Date', { configurable: true, value: FixedDate });
    }, clock('clock-after-due-date-2026-04-17').today);
    await page.reload();
  });

  await test.step('Then that Pending task is marked overdue', async () => {
    await expect(taskCard(page, task('roll-forward-pending').title)).toContainText('Overdue');
  });

  await test.step('And the summary counts reflect the new local date', async () => {
    await expectCounts(page, {
      Total: 5,
      Pending: 4,
      Completed: 1,
      Overdue: 4,
    });
  });
});

