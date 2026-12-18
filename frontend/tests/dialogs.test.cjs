const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const DeleteDialog = require('../src/views/DeleteDialog.jsx').default;
const TaskDialog = require('../src/views/TaskDialog.jsx').default;

const createTask = (overrides = {}) => ({
  id: 'invoice',
  title: 'Follow up on invoice',
  description: 'Confirm the balance.',
  dueDate: '2026-03-10',
  priority: 'High',
  status: 'pending',
  revision: 2,
  order: 0,
  ...overrides,
});

describe('task mutation dialogs', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-005
   * acceptance_criterion: AC-009
   * Verifies add/edit dialogs render named fields with inline-error ARIA
   * targets and the delete confirmation names the selected task.
   */
  test('renders accessible add, edit, and delete dialog surfaces', () => {
    const task = createTask();
    const noop = jest.fn();
    const addMarkup = renderToStaticMarkup(React.createElement(TaskDialog, {
      mode: 'add',
      onCancel: noop,
      onCreateTask: noop,
      onEditTask: noop,
      onSuccess: noop,
      sessionGeneration: 1,
    }));
    const editMarkup = renderToStaticMarkup(React.createElement(TaskDialog, {
      latestTask: task,
      mode: 'edit',
      onCancel: noop,
      onCreateTask: noop,
      onEditTask: noop,
      onSuccess: noop,
      sessionGeneration: 1,
      task,
    }));
    const deleteMarkup = renderToStaticMarkup(React.createElement(DeleteDialog, {
      onCancel: noop,
      onConfirm: noop,
      onSuccess: noop,
      sessionGeneration: 1,
      task,
    }));

    expect(addMarkup).toContain('role="dialog"');
    expect(addMarkup).toContain('Add task');
    expect(addMarkup).toContain('Title');
    expect(addMarkup).toContain('Description');
    expect(addMarkup).toContain('type="date"');
    expect(addMarkup).toContain('Select priority');
    expect(addMarkup).toContain('aria-invalid="false"');
    expect(editMarkup).toContain('Edit task');
    expect(editMarkup).toContain('value="Follow up on invoice"');
    expect(editMarkup).toContain('Save changes');
    expect(deleteMarkup).toContain('Delete task?');
    expect(deleteMarkup).toContain('Follow up on invoice');
    expect(deleteMarkup).toContain('Delete task');
    expect(deleteMarkup).toContain('Cancel');
  });
});
