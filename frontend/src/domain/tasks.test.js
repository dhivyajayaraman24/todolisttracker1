import { describe, expect, test } from '@jest/globals';

import {
  TASK_FILTERS,
  TASK_STATUS,
  addLocalCalendarDays,
  createSeedTasks,
  isTaskOverdue,
  selectTaskCounts,
  selectVisibleTasks,
  validateTaskFields,
} from './tasks.js';

const createTask = ({
  id,
  title = id,
  dueDate = '2026-05-10',
  status = TASK_STATUS.pending,
  order = 0,
}) => ({
  id,
  title,
  description: '',
  dueDate,
  priority: 'Medium',
  status,
  revision: 1,
  order,
});

describe('TASK-006 domain task rules', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies required fields, optional descriptions, impossible dates, and
   * leap-day validation remain pure domain behavior.
   */
  test('validates required fields, optional descriptions, and calendar dates', () => {
    expect(validateTaskFields({
      title: '  Year-end stock count  ',
      description: '   ',
      dueDate: '2028-02-29',
      priority: 'High',
    })).toEqual({
      ok: true,
      fields: {
        title: 'Year-end stock count',
        dueDate: '2028-02-29',
        priority: 'High',
      },
    });

    expect(validateTaskFields({
      title: '',
      description: 'optional text',
      dueDate: '2027-02-29',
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
      title: 'Impossible month',
      dueDate: '2026-13-01',
      priority: 'Low',
    })).toEqual({
      ok: false,
      errors: {
        dueDate: 'Enter a valid date in YYYY-MM-DD format.',
      },
    });
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies fixed seed offsets across relative dates, including the exact
   * overdue invoice and stock tasks on the seed date.
   */
  test('creates fixed relative seed dates with the expected overdue set', () => {
    const seedDate = '2026-05-10';
    const tasks = createSeedTasks(seedDate);
    const overdueIds = tasks
      .filter((task) => isTaskOverdue(task, seedDate))
      .map((task) => task.id);

    expect(tasks.map((task) => [task.id, task.dueDate, task.status])).toEqual([
      ['invoice', '2026-05-08', TASK_STATUS.pending],
      ['stock', '2026-05-09', TASK_STATUS.pending],
      ['quote', '2026-05-10', TASK_STATUS.pending],
      ['window', '2026-05-13', TASK_STATUS.pending],
      ['receipts', '2026-05-06', TASK_STATUS.completed],
    ]);
    expect(overdueIds).toEqual(['invoice', 'stock']);
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies title-only mixed-case searching intersects with status filters
   * and keeps display order stable.
   */
  test('filters by mixed-case title query intersected with status only', () => {
    const tasks = [
      createTask({
        id: 'description-only',
        title: 'Supplier call',
        status: TASK_STATUS.pending,
        order: 0,
      }),
      {
        ...createTask({
          id: 'title-pending',
          title: 'Invoice Review',
          status: TASK_STATUS.pending,
          order: -2,
        }),
        description: 'No query match here',
      },
      createTask({
        id: 'title-completed',
        title: 'invoice archived',
        status: TASK_STATUS.completed,
        order: -1,
      }),
    ];

    expect(selectVisibleTasks(tasks, {
      status: TASK_STATUS.pending,
      titleQuery: '  iNvOiCe ',
    }).map((task) => task.id)).toEqual(['title-pending']);
    expect(selectVisibleTasks(tasks, {
      status: TASK_FILTERS.all,
      titleQuery: 'query match',
    })).toEqual([]);
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies count invariants for yesterday, today, tomorrow, completed past
   * dates, and local day rollover without mutating stored tasks.
   */
  test('derives counts across adjacent days without requiring stored writes', () => {
    const today = '2026-05-10';
    const tasks = [
      createTask({ id: 'yesterday', dueDate: addLocalCalendarDays(today, -1) }),
      createTask({ id: 'today', dueDate: today }),
      createTask({ id: 'tomorrow', dueDate: addLocalCalendarDays(today, 1) }),
      createTask({
        id: 'completed-past',
        dueDate: addLocalCalendarDays(today, -4),
        status: TASK_STATUS.completed,
      }),
    ];
    const serializedBefore = JSON.stringify(tasks);

    expect(selectTaskCounts(tasks, today)).toEqual({
      Total: 4,
      Pending: 3,
      Completed: 1,
      Overdue: 1,
    });
    expect(selectTaskCounts(tasks, addLocalCalendarDays(today, 1))).toEqual({
      Total: 4,
      Pending: 3,
      Completed: 1,
      Overdue: 2,
    });
    expect(JSON.stringify(tasks)).toBe(serializedBefore);
  });
});
