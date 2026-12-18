const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { IDBFactory } = require('fake-indexeddb');

const { createWorkspaceDb } = require('../src/browser/workspaceDb.js');
const { TASK_FILTERS, selectTaskCounts, selectVisibleTasks } = require('../src/domain/tasks.js');
const Dashboard = require('../src/views/Dashboard.jsx').default;

const createActions = () => ({
  refresh: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
  retrySignOut: jest.fn(),
  createTask: jest.fn(),
  editTask: jest.fn(),
  toggleTaskStatus: jest.fn().mockResolvedValue({ ok: true }),
  deleteTask: jest.fn(),
  setFilter: jest.fn(),
  clearNotice: jest.fn(),
});

const createTask = (overrides = {}) => ({
  id: 'invoice',
  title: 'Follow up on invoice',
  description: 'Confirm the balance.\nSend a note if it changed.',
  dueDate: '2026-03-10',
  priority: 'High',
  status: 'pending',
  revision: 1,
  order: 0,
  ...overrides,
});

const createWorkspace = (overrides = {}) => {
  const tasks = overrides.tasks ?? [
    createTask(),
    createTask({
      id: 'receipts',
      title: 'File receipts',
      description: '',
      dueDate: '2026-03-09',
      priority: 'Low',
      status: 'completed',
      order: 1,
    }),
  ];
  const filter = overrides.filter ?? {
    status: TASK_FILTERS.all,
    titleQuery: '',
  };
  const todayDateKey = overrides.todayDateKey ?? '2026-03-11';

  return {
    phase: 'dashboard',
    route: '#/dashboard',
    session: { signedIn: true, generation: 1 },
    tasks,
    visibleTasks: selectVisibleTasks(tasks, filter),
    counts: selectTaskCounts(tasks, todayDateKey),
    filter,
    todayDateKey,
    notice: '',
    error: '',
    signInPending: false,
    signOutPending: false,
    mutationPending: false,
    locked: false,
    actions: createActions(),
    ...overrides,
  };
};

const renderDashboard = (workspace) => renderToStaticMarkup(React.createElement(Dashboard, {
  headingRef: null,
  onAddTask: jest.fn(),
  onDeleteTask: jest.fn(),
  onEditTask: jest.fn(),
  workspace,
}));

describe('task dashboard view controls', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-004
   * acceptance_criterion: AC-007
   * Verifies saved task details, independent counts, status/search controls,
   * localized due dates, badges, and task-specific action names render.
   */
  test('renders saved task details, controls, and counts independent of the view', () => {
    const workspace = createWorkspace({
      filter: {
        status: TASK_FILTERS.pending,
        titleQuery: 'invoice',
      },
    });
    const markup = renderDashboard(workspace);

    expect(markup).toContain('Task dashboard');
    expect(markup).toContain('Total');
    expect(markup).toContain('<strong>2</strong>');
    expect(markup).toContain('Pending');
    expect(markup).toContain('Completed');
    expect(markup).toContain('Overdue');
    expect(markup).toContain('Search by title');
    expect(markup).toContain('value="invoice"');
    expect(markup).toContain('Showing 1 of 2 tasks');
    expect(markup).toContain('Follow up on invoice');
    expect(markup).toContain('Confirm the balance.');
    expect(markup).toContain('2026-03-10');
    expect(markup).toContain('High');
    expect(markup).toContain('Overdue');
    expect(markup).toContain('aria-label="Mark complete Follow up on invoice"');
    expect(markup).toContain('aria-label="Edit Follow up on invoice"');
    expect(markup).toContain('aria-label="Delete Follow up on invoice"');
    expect(markup).not.toContain('File receipts');
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-004
   * acceptance_criterion: AC-007
   * Verifies the zero-workspace, search no-results, and status no-results
   * states are distinct and expose the expected recovery controls or guidance.
   */
  test('renders distinct empty and no-results states', () => {
    expect(renderDashboard(createWorkspace({
      tasks: [],
      visibleTasks: [],
      counts: {
        Total: 0,
        Pending: 0,
        Completed: 0,
        Overdue: 0,
      },
    }))).toContain('No tasks yet');

    expect(renderDashboard(createWorkspace({
      filter: {
        status: TASK_FILTERS.all,
        titleQuery: 'missing',
      },
    }))).toContain('No task titles match this search');

    expect(renderDashboard(createWorkspace({
      filter: {
        status: TASK_FILTERS.completed,
        titleQuery: '',
      },
      tasks: [createTask()],
    }))).toContain('Switch status to All');
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-004
   * acceptance_criterion: AC-008
   * Verifies committed status mutations update the row revision, filtered
   * membership, and counts without marking today or completed past-due tasks overdue.
   */
  test('committed status changes update membership and date-sensitive counts', async () => {
    const indexedDB = new IDBFactory();
    const workspaceDb = createWorkspaceDb({
      indexedDB,
      stateChannel: { publish: jest.fn() },
    });
    const today = '2026-03-11';

    await workspaceDb.commitSignIn([
      createTask({ dueDate: '2026-03-10', status: 'pending' }),
      createTask({
        id: 'today',
        title: 'Today task',
        dueDate: today,
        status: 'pending',
        order: 1,
      }),
      createTask({
        id: 'done-past',
        title: 'Completed past task',
        dueDate: '2026-03-09',
        status: 'completed',
        order: 2,
      }),
    ]);

    const before = await workspaceDb.readSnapshot();
    expect(selectTaskCounts(before.tasks, today)).toEqual({
      Total: 3,
      Pending: 2,
      Completed: 1,
      Overdue: 1,
    });

    const committed = await workspaceDb.mutate({
      type: 'status',
      id: 'invoice',
      expectedGeneration: before.session.generation,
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

    const afterComplete = await workspaceDb.readSnapshot();
    expect(selectVisibleTasks(afterComplete.tasks, {
      status: TASK_FILTERS.pending,
      titleQuery: '',
    }).map((task) => task.id)).toEqual(['today']);
    expect(selectTaskCounts(afterComplete.tasks, today)).toEqual({
      Total: 3,
      Pending: 1,
      Completed: 2,
      Overdue: 0,
    });
    expect(selectTaskCounts(afterComplete.tasks, '2026-03-12')).toEqual({
      Total: 3,
      Pending: 1,
      Completed: 2,
      Overdue: 1,
    });

    const reopened = await workspaceDb.mutate({
      type: 'status',
      id: 'invoice',
      expectedGeneration: before.session.generation,
      expectedRevision: 2,
    });
    expect(reopened).toMatchObject({
      ok: true,
      task: {
        id: 'invoice',
        status: 'pending',
        revision: 3,
      },
    });

    const afterReopen = await workspaceDb.readSnapshot();
    expect(selectTaskCounts(afterReopen.tasks, today)).toMatchObject({
      Pending: 2,
      Completed: 1,
      Overdue: 1,
    });

    await workspaceDb.close();
  });
});
