const { IDBFactory } = require('fake-indexeddb');
const { createWorkspaceDb } = require('../src/browser/workspaceDb.js');

const createTask = (id, order = 0) => ({
  id,
  title: `Task ${id}`,
  description: `Description ${id}`,
  dueDate: '2026-03-10',
  priority: 'Medium',
  status: 'pending',
  revision: 1,
  order,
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

describe('transactional workspace IndexedDB storage', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-002
   * acceptance_criterion: AC-003
   * Verifies simultaneous first sign-ins seed exactly once, committed data is
   * recovered by a fresh database handle, and an emptied initialized workspace
   * is not seeded again.
   */
  test('seeds first sign-ins once and preserves an initialized empty workspace', async () => {
    const indexedDB = new IDBFactory();
    const stateChannel = createRecorder();
    const firstTab = createWorkspaceDb({ indexedDB, stateChannel });
    const secondTab = createWorkspaceDb({ indexedDB, stateChannel });
    const seedTasks = [createTask('invoice', 0), createTask('quote', 1)];

    const signInResults = await Promise.all([
      firstTab.commitSignIn(seedTasks),
      secondTab.commitSignIn(seedTasks),
    ]);

    expect(signInResults.every((result) => result.ok)).toBe(true);
    expect((await firstTab.readSnapshot()).tasks.map((task) => task.id)).toEqual([
      'invoice',
      'quote',
    ]);

    const createResult = await firstTab.mutate({
      type: 'create',
      expectedGeneration: 1,
      fields: {
        title: '  Newly committed  ',
        description: '',
        dueDate: '2026-03-11',
        priority: 'High',
      },
    });

    expect(createResult).toMatchObject({
      ok: true,
      outcome: 'committed',
    });

    await firstTab.close();
    const refreshedTab = createWorkspaceDb({ indexedDB, stateChannel });
    const refreshedSnapshot = await refreshedTab.readSnapshot();

    expect(refreshedSnapshot.tasks.map((task) => task.title)).toContain('Newly committed');

    await Promise.all(refreshedSnapshot.tasks.map((task) => (
      refreshedTab.mutate({
        type: 'delete',
        id: task.id,
        expectedGeneration: refreshedSnapshot.session.generation,
        expectedRevision: task.revision,
      })
    )));
    expect((await refreshedTab.readSnapshot()).tasks).toEqual([]);

    await refreshedTab.commitSignOut();
    await refreshedTab.commitSignIn(seedTasks);

    expect((await refreshedTab.readSnapshot()).tasks).toEqual([]);

    await secondTab.close();
    await refreshedTab.close();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-002
   * acceptance_criterion: AC-004
   * Verifies stale generation, stale revision, missing-record, and aborted
   * duplicate-key writes leave the committed snapshot unchanged and only a
   * successful mutation publishes workspace invalidation.
   */
  test('rejects stale, missing, and aborted mutations without invalidation', async () => {
    const indexedDB = new IDBFactory();
    const stateChannel = createRecorder();
    const crypto = { randomUUID: () => 'invoice' };
    const workspaceDb = createWorkspaceDb({ indexedDB, stateChannel, crypto });

    await workspaceDb.commitSignIn([createTask('invoice')]);
    stateChannel.events.splice(0);

    const staleGeneration = await workspaceDb.mutate({
      type: 'create',
      expectedGeneration: 0,
      fields: {
        title: 'Wrong generation',
        dueDate: '2026-03-10',
        priority: 'Low',
      },
    });
    const staleRevision = await workspaceDb.mutate({
      type: 'edit',
      id: 'invoice',
      expectedGeneration: 1,
      expectedRevision: 99,
      fields: {
        title: 'Wrong revision',
        dueDate: '2026-03-10',
        priority: 'Low',
      },
    });
    const missing = await workspaceDb.mutate({
      type: 'status',
      id: 'missing',
      expectedGeneration: 1,
      expectedRevision: 1,
    });
    const aborted = await workspaceDb.mutate({
      type: 'create',
      expectedGeneration: 1,
      fields: {
        title: 'Duplicate id abort',
        dueDate: '2026-03-10',
        priority: 'Low',
      },
    });

    expect(staleGeneration).toEqual({ ok: false, outcome: 'session_changed' });
    expect(staleRevision).toEqual({ ok: false, outcome: 'stale' });
    expect(missing).toEqual({ ok: false, outcome: 'missing' });
    expect(aborted).toMatchObject({ ok: false, outcome: 'storage' });
    expect(stateChannel.events).toEqual([]);

    const unchangedSnapshot = await workspaceDb.readSnapshot();
    expect(unchangedSnapshot.tasks).toEqual([createTask('invoice')]);

    const committed = await workspaceDb.mutate({
      type: 'status',
      id: 'invoice',
      expectedGeneration: 1,
      expectedRevision: 1,
    });

    expect(committed).toMatchObject({
      ok: true,
      outcome: 'committed',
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
   * task_id: TASK-003
   * acceptance_criterion: AC-006
   * Verifies committed edit and delete commands update the durable snapshot
   * while malformed command payloads are rejected without changing storage.
   */
  test('commits edit and delete commands while rejecting malformed commands', async () => {
    const indexedDB = new IDBFactory();
    const stateChannel = createRecorder();
    const workspaceDb = createWorkspaceDb({ indexedDB, stateChannel });

    await workspaceDb.commitSignIn([createTask('invoice')]);
    stateChannel.events.splice(0);

    await expect(workspaceDb.mutate({
      type: 'edit',
      id: 'invoice',
      expectedGeneration: 1,
      expectedRevision: 1,
      fields: {
        title: 'Edited invoice',
        description: 'Updated note',
        dueDate: '2026-03-11',
        priority: 'High',
        ignored: 'field',
      },
    })).resolves.toMatchObject({
      ok: true,
      outcome: 'committed',
      task: {
        id: 'invoice',
        title: 'Edited invoice',
        description: 'Updated note',
        dueDate: '2026-03-11',
        priority: 'High',
        revision: 2,
      },
    });

    await expect(workspaceDb.mutate({
      type: 'unknown',
      id: 'invoice',
      expectedGeneration: 1,
      expectedRevision: 2,
    })).resolves.toEqual({ ok: false, outcome: 'stale' });

    await expect(workspaceDb.mutate({
      type: 'delete',
      id: 'invoice',
      expectedGeneration: 1,
      expectedRevision: 2,
    })).resolves.toEqual({
      ok: true,
      outcome: 'committed',
      id: 'invoice',
    });

    expect((await workspaceDb.readSnapshot()).tasks).toEqual([]);
    expect(stateChannel.events).toEqual([
      { kind: 'workspace' },
      { kind: 'workspace' },
    ]);

    await workspaceDb.close();
    await workspaceDb.close();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-005
   * acceptance_criterion: AC-009
   * Verifies valid add/edit writes persist, invalid edit fields do not write,
   * edits retain task identity/status/order, delete cancel has no storage
   * command, and confirmed delete removes only the selected revision.
   */
  test('persists valid dialog mutations and rejects invalid or stale writes', async () => {
    const indexedDB = new IDBFactory();
    const stateChannel = createRecorder();
    const workspaceDb = createWorkspaceDb({
      indexedDB,
      stateChannel,
      crypto: { randomUUID: () => 'new-task' },
    });

    await workspaceDb.commitSignIn([createTask('invoice')]);
    stateChannel.events.splice(0);

    const beforeCreate = await workspaceDb.readSnapshot();
    const created = await workspaceDb.mutate({
      type: 'create',
      expectedGeneration: beforeCreate.session.generation,
      fields: {
        title: '  New pending task  ',
        description: '',
        dueDate: '2026-03-12',
        priority: 'High',
      },
    });

    expect(created).toMatchObject({
      ok: true,
      task: {
        id: 'new-task',
        title: 'New pending task',
        status: 'pending',
        revision: 1,
        order: -1,
      },
    });

    const invalidEdit = await workspaceDb.mutate({
      type: 'edit',
      id: 'new-task',
      expectedGeneration: beforeCreate.session.generation,
      expectedRevision: 1,
      fields: {
        title: '',
        dueDate: '2026-03-12',
        priority: 'High',
      },
    });

    expect(invalidEdit).toEqual({ ok: false, outcome: 'stale' });

    const edited = await workspaceDb.mutate({
      type: 'edit',
      id: 'new-task',
      expectedGeneration: beforeCreate.session.generation,
      expectedRevision: 1,
      fields: {
        title: 'Edited title',
        description: 'Edited note',
        dueDate: '2026-03-13',
        priority: 'Low',
      },
    });

    expect(edited).toMatchObject({
      ok: true,
      task: {
        id: 'new-task',
        title: 'Edited title',
        description: 'Edited note',
        status: 'pending',
        revision: 2,
        order: -1,
      },
    });

    const afterCancel = await workspaceDb.readSnapshot();
    expect(afterCancel.tasks.map((task) => task.id).sort()).toEqual(['invoice', 'new-task']);

    const staleDelete = await workspaceDb.mutate({
      type: 'delete',
      id: 'new-task',
      expectedGeneration: beforeCreate.session.generation,
      expectedRevision: 1,
    });
    expect(staleDelete).toEqual({ ok: false, outcome: 'stale' });

    const confirmedDelete = await workspaceDb.mutate({
      type: 'delete',
      id: 'new-task',
      expectedGeneration: beforeCreate.session.generation,
      expectedRevision: 2,
    });
    expect(confirmedDelete).toEqual({
      ok: true,
      outcome: 'committed',
      id: 'new-task',
    });
    expect((await workspaceDb.readSnapshot()).tasks.map((task) => task.id)).toEqual(['invoice']);

    await workspaceDb.close();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-005
   * acceptance_criterion: AC-010
   * Verifies stale edits cannot overwrite a newer revision, deleted tasks
   * cannot be recreated through edit recovery, and old-session drafts are
   * rejected by generation checks.
   */
  test('protects stale edit drafts, deleted tasks, and changed sessions', async () => {
    const indexedDB = new IDBFactory();
    const workspaceDb = createWorkspaceDb({ indexedDB, stateChannel: createRecorder() });

    await workspaceDb.commitSignIn([createTask('invoice')]);
    const openedSnapshot = await workspaceDb.readSnapshot();
    const openedTask = openedSnapshot.tasks[0];

    const otherTabEdit = await workspaceDb.mutate({
      type: 'edit',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: openedTask.revision,
      fields: {
        title: 'Other tab title',
        description: openedTask.description,
        dueDate: openedTask.dueDate,
        priority: 'High',
      },
    });
    expect(otherTabEdit).toMatchObject({ ok: true, task: { revision: 2 } });

    const staleDraftSave = await workspaceDb.mutate({
      type: 'edit',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: openedTask.revision,
      fields: {
        title: 'Stale draft title',
        dueDate: openedTask.dueDate,
        priority: 'Low',
      },
    });
    expect(staleDraftSave).toEqual({ ok: false, outcome: 'stale' });
    expect((await workspaceDb.readSnapshot()).tasks[0]).toMatchObject({
      title: 'Other tab title',
      priority: 'High',
      revision: 2,
    });

    const reloadedDraftSave = await workspaceDb.mutate({
      type: 'edit',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: 2,
      fields: {
        title: 'Reapplied draft title',
        dueDate: openedTask.dueDate,
        priority: 'Low',
      },
    });
    expect(reloadedDraftSave).toMatchObject({
      ok: true,
      task: {
        title: 'Reapplied draft title',
        revision: 3,
      },
    });

    await workspaceDb.mutate({
      type: 'delete',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: 3,
    });
    await expect(workspaceDb.mutate({
      type: 'edit',
      id: openedTask.id,
      expectedGeneration: openedSnapshot.session.generation,
      expectedRevision: 3,
      fields: {
        title: 'Restore attempt',
        dueDate: openedTask.dueDate,
        priority: 'Medium',
      },
    })).resolves.toEqual({ ok: false, outcome: 'missing' });

    await workspaceDb.commitSignOut();
    await workspaceDb.commitSignIn([]);
    await expect(workspaceDb.mutate({
      type: 'create',
      expectedGeneration: openedSnapshot.session.generation,
      fields: {
        title: 'Old draft after new session',
        dueDate: openedTask.dueDate,
        priority: 'Medium',
      },
    })).resolves.toEqual({ ok: false, outcome: 'session_changed' });

    await workspaceDb.close();
  });
});
