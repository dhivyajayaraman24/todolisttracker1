import { beforeEach, describe, expect, test } from '@jest/globals';
import { IDBFactory } from 'fake-indexeddb';

import { createWorkspaceDb } from './workspaceDb.js';

const createTask = (id, overrides = {}) => ({
  id,
  title: `Task ${id}`,
  description: `Description ${id}`,
  dueDate: '2026-05-10',
  priority: 'Medium',
  status: 'pending',
  revision: 1,
  order: 0,
  ...overrides,
});

const createRecorder = () => {
  const events = [];

  return {
    events,
    publish(event) {
      events.push(event);
    },
  };
};

const createFailingOpenIndexedDB = (delegate, reason) => {
  let shouldFail = true;

  return {
    open(name, version) {
      if (!shouldFail) {
        return delegate.open(name, version);
      }

      shouldFail = false;
      const request = {
        error: new Error(reason),
        result: undefined,
        onblocked: null,
        onerror: null,
        onsuccess: null,
        onupgradeneeded: null,
      };

      globalThis.setTimeout(() => {
        request.onerror?.();
      }, 0);

      return request;
    },
  };
};

const createBlockedIndexedDB = () => ({
  open() {
    const request = {
      error: null,
      result: undefined,
      onblocked: null,
      onerror: null,
      onsuccess: null,
      onupgradeneeded: null,
    };

    globalThis.setTimeout(() => {
      request.onblocked?.();
    }, 0);

    return request;
  },
});

describe('TASK-006 workspace IndexedDB transactional contracts', () => {
  let indexedDB;

  beforeEach(() => {
    indexedDB = new IDBFactory();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies concurrent initialization seeds once, committed writes survive
   * fresh snapshots and re-sign-in, and initialized empty workspaces stay empty.
   */
  test('initializes concurrently and retains committed snapshots across sessions', async () => {
    const firstTab = createWorkspaceDb({ indexedDB, stateChannel: createRecorder() });
    const secondTab = createWorkspaceDb({ indexedDB, stateChannel: createRecorder() });
    const seedTasks = [
      createTask('invoice', { order: 0 }),
      createTask('stock', { order: 1 }),
    ];

    await Promise.all([
      firstTab.commitSignIn(seedTasks),
      secondTab.commitSignIn(seedTasks),
    ]);

    expect((await firstTab.readSnapshot()).tasks.map((task) => task.id)).toEqual([
      'invoice',
      'stock',
    ]);

    const created = await firstTab.mutate({
      type: 'create',
      expectedGeneration: 1,
      fields: {
        title: '  Fresh task  ',
        dueDate: '2026-05-11',
        priority: 'High',
      },
    });

    expect(created).toMatchObject({
      ok: true,
      task: {
        title: 'Fresh task',
        revision: 1,
        order: -1,
      },
    });

    await firstTab.close();
    const freshHandle = createWorkspaceDb({ indexedDB, stateChannel: createRecorder() });
    expect((await freshHandle.readSnapshot()).tasks.map((task) => task.title)).toEqual([
      'Fresh task',
      'Task invoice',
      'Task stock',
    ]);

    const snapshot = await freshHandle.readSnapshot();
    await Promise.all(snapshot.tasks.map((task) => freshHandle.mutate({
      type: 'delete',
      id: task.id,
      expectedGeneration: snapshot.session.generation,
      expectedRevision: task.revision,
    })));

    await freshHandle.commitSignOut();
    await freshHandle.commitSignIn(seedTasks);

    expect((await freshHandle.readSnapshot()).tasks).toEqual([]);

    await secondTab.close();
    await freshHandle.close();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies commit completion vs abort, generation rejection, revision
   * rejection, and that aborted writes send no invalidation notices.
   */
  test('separates successful commits from aborted and stale commands', async () => {
    const stateChannel = createRecorder();
    const workspaceDb = createWorkspaceDb({
      indexedDB,
      stateChannel,
      crypto: { randomUUID: () => 'invoice' },
    });

    await workspaceDb.commitSignIn([createTask('invoice')]);
    stateChannel.events.splice(0);

    const staleGeneration = await workspaceDb.mutate({
      type: 'status',
      id: 'invoice',
      expectedGeneration: 0,
      expectedRevision: 1,
    });
    const staleRevision = await workspaceDb.mutate({
      type: 'edit',
      id: 'invoice',
      expectedGeneration: 1,
      expectedRevision: 99,
      fields: {
        title: 'Wrong revision',
        dueDate: '2026-05-12',
        priority: 'Low',
      },
    });
    const abortedDuplicate = await workspaceDb.mutate({
      type: 'create',
      expectedGeneration: 1,
      fields: {
        title: 'Duplicate invoice id',
        dueDate: '2026-05-12',
        priority: 'High',
      },
    });

    expect(staleGeneration).toEqual({ ok: false, outcome: 'session_changed' });
    expect(staleRevision).toEqual({ ok: false, outcome: 'stale' });
    expect(abortedDuplicate).toMatchObject({ ok: false, outcome: 'storage' });
    expect(stateChannel.events).toEqual([]);
    expect((await workspaceDb.readSnapshot()).tasks).toEqual([createTask('invoice')]);

    const committed = await workspaceDb.mutate({
      type: 'status',
      id: 'invoice',
      expectedGeneration: 1,
      expectedRevision: 1,
    });

    expect(committed).toMatchObject({
      ok: true,
      task: {
        id: 'invoice',
        status: 'completed',
        revision: 2,
      },
    });
    expect(stateChannel.events).toEqual([{ kind: 'workspace' }]);

    await workspaceDb.close();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies racing edit, status, and delete commands reject stale revisions
   * and never resurrect a deleted task.
   */
  test('rejects racing edit status and delete commands without resurrection', async () => {
    const workspaceDb = createWorkspaceDb({ indexedDB, stateChannel: createRecorder() });

    await workspaceDb.commitSignIn([createTask('invoice')]);
    const openedSnapshot = await workspaceDb.readSnapshot();
    const openedTask = openedSnapshot.tasks[0];

    const edit = await workspaceDb.mutate({
      type: 'edit',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: openedTask.revision,
      fields: {
        title: 'Edited invoice',
        dueDate: openedTask.dueDate,
        priority: 'High',
      },
    });
    const staleStatus = await workspaceDb.mutate({
      type: 'status',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: openedTask.revision,
    });
    const deleted = await workspaceDb.mutate({
      type: 'delete',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: edit.task.revision,
    });
    const staleEditAfterDelete = await workspaceDb.mutate({
      type: 'edit',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: edit.task.revision,
      fields: {
        title: 'Resurrected invoice',
        dueDate: openedTask.dueDate,
        priority: 'Low',
      },
    });

    expect(edit).toMatchObject({ ok: true, task: { revision: 2 } });
    expect(staleStatus).toEqual({ ok: false, outcome: 'stale' });
    expect(deleted).toEqual({
      ok: true,
      outcome: 'committed',
      id: 'invoice',
    });
    expect(staleEditAfterDelete).toEqual({ ok: false, outcome: 'missing' });
    expect((await workspaceDb.readSnapshot()).tasks).toEqual([]);

    await workspaceDb.close();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies blocked storage is reported and a failed sign-out can be retried
   * successfully without corrupting the durable session.
   */
  test('reports blocked storage and allows sign-out retry after an open failure', async () => {
    const blockedDb = createWorkspaceDb({
      indexedDB: createBlockedIndexedDB(),
      stateChannel: createRecorder(),
    });
    const blockedResult = await blockedDb.readSnapshot().catch((error) => error);

    expect(blockedResult).toMatchObject({
      name: 'StorageError',
      reason: 'blocked',
    });

    const setupDb = createWorkspaceDb({ indexedDB, stateChannel: createRecorder() });
    await setupDb.commitSignIn([createTask('invoice')]);
    await setupDb.close();

    const flakyDb = createWorkspaceDb({
      indexedDB: createFailingOpenIndexedDB(indexedDB, 'first sign-out open failed'),
      stateChannel: createRecorder(),
    });

    await expect(flakyDb.commitSignOut()).resolves.toMatchObject({
      ok: false,
      outcome: 'storage',
    });
    await expect(flakyDb.commitSignOut()).resolves.toMatchObject({
      ok: true,
      session: {
        signedIn: false,
        generation: 2,
      },
    });

    expect(await flakyDb.readSnapshot()).toMatchObject({
      session: {
        signedIn: false,
        generation: 2,
      },
      tasks: [],
    });

    await flakyDb.close();
  });
});
