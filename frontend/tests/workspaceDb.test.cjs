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
  });
});
