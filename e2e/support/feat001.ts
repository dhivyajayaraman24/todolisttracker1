import fs from 'node:fs';
import path from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

type TaskRecord = {
  id: string;
  title: string;
  description?: string;
  dueDate: string;
  priority: string;
  status: 'pending' | 'completed';
  revision: number;
  order: number;
};

type WorkspaceState = {
  id: string;
  meta: {
    workspace: { key: string; initialized: boolean; nextOrder: number } | null;
    session: { key: string; signedIn: boolean; generation: number } | null;
  };
  task_ids: string[];
};

type SeedData = {
  credentials: Array<{ id: string; email: string; password: string }>;
  task_records: TaskRecord[];
  form_inputs: Array<Record<string, string | string[]>>;
  search_inputs: Array<{ id: string; query: string; filter: string }>;
  expected_counts: Array<Record<string, number | string>>;
  workspace_states: WorkspaceState[];
  clock_cases: Array<{ id: string; today: string; yesterday: string; tomorrow: string }>;
  storage_outcomes: Array<{ id: string; user_visible_message?: string }>;
};

const seedPath = path.resolve(process.cwd(), 'fixtures/feat-001-daily-task-tracking-demo.seed.json');

export function loadDailySeed(): SeedData {
  return JSON.parse(fs.readFileSync(seedPath, 'utf8')) as SeedData;
}

export const seed = loadDailySeed();

export const byId = <T extends { id: string }>(records: T[], id: string): T => {
  const record = records.find((item) => item.id === id);

  if (!record) {
    throw new Error(`Seed record ${id} was not found in ${seedPath}`);
  }

  return record;
};

export const task = (id: string) => byId(seed.task_records, id);
export const formInput = (id: string) => byId(seed.form_inputs, id);
export const counts = (id: string) => byId(seed.expected_counts, id);
export const credential = (id = 'credentials-displayed-demo-pair') => byId(seed.credentials, id);
export const searchInput = (id: string) => byId(seed.search_inputs, id);
export const clock = (id: string) => byId(seed.clock_cases, id);
export const storageOutcome = (id: string) => byId(seed.storage_outcomes, id);

export function canFillNativeDateInput(value: string): boolean {
  const match = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);

  return (
    date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
  );
}

export async function installFixedDate(page: Page, dateKey = '2026-04-15'): Promise<void> {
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
    FixedDate.prototype = RealDate.prototype;
    Object.defineProperty(globalThis, 'Date', {
      configurable: true,
      value: FixedDate,
    });
  }, dateKey);
}

export async function installStorageFailureControls(page: Page): Promise<void> {
  await page.addInitScript(() => {
    globalThis.__todoFailStorage = { read: false, write: false };

    const originalTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function transaction(storeNames, mode, options) {
      const failure = globalThis.__todoFailStorage;
      const isWrite = mode === 'readwrite';

      if ((isWrite && failure?.write) || (!isWrite && failure?.read)) {
        throw new DOMException('Forced IndexedDB failure for scenario.', 'InvalidStateError');
      }

      return originalTransaction.call(this, storeNames, mode, options);
    };
  });
}

export async function setStorageFailure(
  page: Page,
  mode: 'read' | 'write',
  enabled: boolean,
): Promise<void> {
  await page.evaluate(({ mode: failureMode, enabled: isEnabled }) => {
    globalThis.__todoFailStorage = globalThis.__todoFailStorage ?? { read: false, write: false };
    globalThis.__todoFailStorage[failureMode] = isEnabled;
  }, { mode, enabled });
}

export async function seedWorkspace(page: Page, stateId: string, route = '#/dashboard'): Promise<void> {
  const state = byId(seed.workspace_states, stateId);
  const tasks = state.task_ids.map((taskId) => task(taskId));

  await page.goto('/');
  await page.evaluate(async ({ meta, taskRecords }) => {
    const openRequest = indexedDB.open('todo-demo', 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      openRequest.onupgradeneeded = () => {
        const database = openRequest.result;
        if (!database.objectStoreNames.contains('tasks')) {
          database.createObjectStore('tasks', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('meta')) {
          database.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      openRequest.onerror = () => reject(openRequest.error);
      openRequest.onsuccess = () => resolve(openRequest.result);
    });

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(['tasks', 'meta'], 'readwrite');
      const taskStore = transaction.objectStore('tasks');
      const metaStore = transaction.objectStore('meta');

      taskStore.clear();
      metaStore.clear();

      if (meta.workspace) {
        metaStore.put(meta.workspace);
      }
      if (meta.session) {
        metaStore.put(meta.session);
      }
      for (const taskRecord of taskRecords) {
        taskStore.put(taskRecord);
      }

      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }, { meta: state.meta, taskRecords: tasks });

  await page.goto(route);
}

export async function openUninitialized(page: Page, route = '#/dashboard'): Promise<void> {
  await seedWorkspace(page, 'state-storage-uninitialized-signed-out', route);
}

export async function signInWithDisplayedCredentials(page: Page): Promise<void> {
  const demo = credential();
  await page.getByLabel('Email').fill(demo.email);
  await page.getByLabel('Password').fill(demo.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Task dashboard' })).toBeVisible();
}

export function taskCard(page: Page, title: string): Locator {
  return page.getByRole('listitem').filter({ hasText: title });
}

export function firstTaskCard(page: Page, title: string): Locator {
  return taskCard(page, title).first();
}

export async function expectTaskVisible(page: Page, record: Pick<TaskRecord, 'title'>): Promise<void> {
  await expect(taskCard(page, record.title)).toBeVisible();
}

export async function expectTaskHidden(page: Page, record: Pick<TaskRecord, 'title'>): Promise<void> {
  await expect(taskCard(page, record.title)).toHaveCount(0);
}

export async function expectTaskDetails(page: Page, record: TaskRecord | Record<string, string | string[]>): Promise<void> {
  const card = taskCard(page, String(record.title));
  await expect(card).toBeVisible();
  if (record.description) {
    await expect(card).toContainText(String(record.description));
  }
  await expect(card).toContainText(String(record.priority));
  await expect(card).toContainText('Pending');
}

export async function expectCounts(page: Page, expected: Record<string, number | string>): Promise<void> {
  for (const label of ['Total', 'Pending', 'Completed', 'Overdue']) {
    await expect(page.locator('.count-tile').filter({ hasText: label }).locator('strong'))
      .toHaveText(String(expected[label]));
  }
}

export async function fillTaskForm(page: Page, fields: Record<string, string | string[]>): Promise<void> {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill(String(fields.title ?? ''));
  await dialog.getByLabel('Description').fill(String(fields.description ?? ''));

  const dueDate = String(fields.dueDate ?? '');
  if (canFillNativeDateInput(dueDate)) {
    await dialog.getByLabel('Due date').fill(dueDate);
  } else {
    await dialog.getByLabel('Due date').fill('');
  }

  const priority = String(fields.priority ?? '');
  if (['Low', 'Medium', 'High'].includes(priority)) {
    await dialog.getByLabel('Priority').selectOption(priority);
  } else {
    await dialog.getByLabel('Priority').selectOption('');
  }
}

export async function addTask(page: Page, inputId: string): Promise<void> {
  const fields = formInput(inputId);
  await page.getByRole('button', { name: 'Add task' }).first().click();
  await fillTaskForm(page, fields);
  await page.getByRole('dialog').getByRole('button', { name: 'Add task' }).click();
}

export async function editTask(page: Page, currentTitle: string, inputId: string): Promise<void> {
  await taskCard(page, currentTitle).getByRole('button', { name: `Edit ${currentTitle}` }).click();
  await fillTaskForm(page, formInput(inputId));
  await page.getByRole('button', { name: 'Save changes' }).click();
}

export async function deleteTask(page: Page, title: string): Promise<void> {
  await taskCard(page, title).getByRole('button', { name: `Delete ${title}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete task' }).click();
}

export async function cancelDelete(page: Page, title: string): Promise<void> {
  await taskCard(page, title).getByRole('button', { name: `Delete ${title}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
}

export async function chooseStatus(page: Page, name: 'All' | 'Pending' | 'Completed'): Promise<void> {
  await page.getByRole('group', { name: 'Status' }).getByText(name, { exact: true }).click();
  await expect(page.getByRole('radio', { name })).toBeChecked();
}

export async function searchTitle(page: Page, query: string): Promise<void> {
  await page.getByLabel('Search by title').fill(query);
}

export async function expectSignedOut(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 2, name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Task dashboard' })).toHaveCount(0);
  await expect(page.getByRole('listitem')).toHaveCount(0);
}

export async function expectNoTasksYet(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'No tasks yet' })).toBeVisible();
  await expect(
    page
      .locator('.empty-state')
      .filter({ has: page.getByRole('heading', { name: 'No tasks yet' }) })
      .getByRole('button', { name: 'Add task' }),
  ).toBeVisible();
}

