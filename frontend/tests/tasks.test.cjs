const {
  createSeedTasks,
  addLocalCalendarDays,
  isTaskOverdue,
  selectTaskCounts,
  selectVisibleTasks,
  validateTaskFields,
} = require('../src/domain/tasks.js');

const {
  DEMO_CREDENTIALS,
  isDemoCredentialMatch,
} = require('../src/config/demo.js');

describe('demo task domain rules', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-001
   * acceptance_criterion: AC-001
   * Verifies first-run seed counts, pending dates, revision, and order.
   */
  test('creates the five first-run seed tasks with expected counts', () => {
    const today = '2026-03-10';
    const tasks = createSeedTasks(today);
    const counts = selectTaskCounts(tasks, today);

    expect(tasks.map((task) => task.id)).toEqual([
      'invoice',
      'stock',
      'quote',
      'window',
      'receipts',
    ]);
    expect(tasks.map((task) => task.revision)).toEqual([1, 1, 1, 1, 1]);
    expect(tasks.map((task) => task.order)).toEqual([0, 1, 2, 3, 4]);
    expect(counts).toEqual({
      Total: 5,
      Pending: 4,
      Completed: 1,
      Overdue: 2,
    });
    expect(tasks.find((task) => task.id === 'quote')).toMatchObject({
      dueDate: today,
      status: 'pending',
    });
    expect(tasks.find((task) => task.id === 'window')).toMatchObject({
      dueDate: '2026-03-13',
      status: 'pending',
    });
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-001
   * acceptance_criterion: AC-002
   * Verifies local date offsets and overdue logic distinguish adjacent dates
   * and completed past tasks.
   */
  test('distinguishes yesterday, today, tomorrow, and completed past dates', () => {
    const today = '2024-03-01';
    const tasks = [
      {
        id: 'yesterday',
        title: 'Yesterday',
        dueDate: addLocalCalendarDays(today, -1),
        status: 'pending',
        order: 3,
      },
      {
        id: 'today',
        title: 'Today',
        dueDate: today,
        status: 'pending',
        order: 2,
      },
      {
        id: 'tomorrow',
        title: 'Tomorrow',
        dueDate: addLocalCalendarDays(today, 1),
        status: 'pending',
        order: 1,
      },
      {
        id: 'done-past',
        title: 'Done past',
        dueDate: addLocalCalendarDays(today, -2),
        status: 'completed',
        order: 0,
      },
    ];

    expect(tasks.map((task) => [task.id, isTaskOverdue(task, today)])).toEqual([
      ['yesterday', true],
      ['today', false],
      ['tomorrow', false],
      ['done-past', false],
    ]);
    expect(selectTaskCounts(tasks, today)).toEqual({
      Total: 4,
      Pending: 3,
      Completed: 1,
      Overdue: 1,
    });
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-001
   * acceptance_criterion: AC-002
   * Verifies validation rejects impossible dates, blank titles, and bad
   * priorities while accepting omitted descriptions.
   */
  test('validates task fields without UTC parsing or silent date rollover', () => {
    expect(validateTaskFields({
      title: '   ',
      dueDate: '2024-02-30',
      priority: 'Urgent',
    })).toEqual({
      ok: false,
      errors: {
        title: 'Enter a task title.',
        dueDate: 'Enter a valid date in YYYY-MM-DD format.',
        priority: 'Choose Low, Medium, or High.',
      },
    });
    expect(validateTaskFields({
      title: '  Check quote  ',
      description: '   ',
      dueDate: '2024-02-29',
      priority: 'High',
    })).toEqual({
      ok: true,
      fields: {
        title: 'Check quote',
        dueDate: '2024-02-29',
        priority: 'High',
      },
    });
    expect(validateTaskFields({
      title: 'Leap failure',
      dueDate: '2023-02-29',
      priority: 'Low',
    }).errors).toEqual({
      dueDate: 'Enter a valid date in YYYY-MM-DD format.',
    });
    expect(validateTaskFields({
      title: 'Missing padding',
      dueDate: '2024-2-09',
      priority: 'Low',
    }).errors).toEqual({
      dueDate: 'Enter a valid date in YYYY-MM-DD format.',
    });
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-001
   * acceptance_criterion: AC-002
   * Verifies visible-list selection sorts by order and filters by status and
   * trimmed lowercase title substring only.
   */
  test('filters visible tasks only by status and title query', () => {
    const tasks = [
      {
        id: 'first',
        title: 'Alpha receipt',
        description: 'Hidden match',
        status: 'pending',
        order: 2,
      },
      {
        id: 'second',
        title: 'Beta quote',
        description: 'Alpha is only here',
        status: 'pending',
        order: 0,
      },
      {
        id: 'third',
        title: 'Completed alpha',
        description: '',
        status: 'completed',
        order: 1,
      },
    ];

    expect(selectVisibleTasks(tasks, {
      status: 'pending',
      titleQuery: '  ALPHA ',
    }).map((task) => task.id)).toEqual(['first']);
    expect(selectVisibleTasks(tasks, {
      status: 'pending',
      titleQuery: 'only here',
    })).toEqual([]);
    expect(selectVisibleTasks(tasks).map((task) => task.id)).toEqual([
      'second',
      'third',
      'first',
    ]);
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-001
   * acceptance_criterion: AC-002
   * Verifies the public demo credential values are compared locally with a
   * trimmed email and exact password.
   */
  test('matches the displayed demo credentials without normalizing passwords', () => {
    expect(DEMO_CREDENTIALS).toEqual({
      email: 'demo@example.com',
      password: 'TaskDemo123!',
    });
    expect(isDemoCredentialMatch({
      email: '  demo@example.com  ',
      password: 'TaskDemo123!',
    })).toBe(true);
    expect(isDemoCredentialMatch({
      email: 'demo@example.com',
      password: ' TaskDemo123! ',
    })).toBe(false);
  });
});
