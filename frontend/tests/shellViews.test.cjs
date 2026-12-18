const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

jest.mock('../src/application/useWorkspace.js', () => ({
  useWorkspace: jest.fn(),
}));

const App = require('../src/App.jsx').default;
const { useWorkspace } = require('../src/application/useWorkspace.js');
const Login = require('../src/views/Login.jsx').default;
const { TASK_FILTERS } = require('../src/domain/tasks.js');

const createActions = () => ({
  refresh: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
  retrySignOut: jest.fn(),
  createTask: jest.fn(),
  editTask: jest.fn(),
  toggleTaskStatus: jest.fn(),
  deleteTask: jest.fn(),
  setFilter: jest.fn(),
  clearNotice: jest.fn(),
});

const createWorkspace = (overrides = {}) => ({
  phase: 'checking',
  route: '#/login',
  session: { signedIn: false, generation: 0 },
  tasks: [],
  visibleTasks: [],
  counts: {
    Total: 0,
    Pending: 0,
    Completed: 0,
    Overdue: 0,
  },
  filter: {
    status: TASK_FILTERS.all,
    titleQuery: '',
  },
  notice: '',
  error: '',
  signInPending: false,
  signOutPending: false,
  mutationPending: false,
  locked: false,
  actions: createActions(),
  ...overrides,
});

describe('guarded shell view rendering', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies guarded non-dashboard states render login, checking, and storage
   * recovery views without exposing task actions.
   */
  test('renders login, checking, and storage recovery states', () => {
    useWorkspace.mockReturnValue(createWorkspace({ phase: 'checking' }));
    expect(renderToStaticMarkup(React.createElement(App))).toContain('Checking workspace access');

    useWorkspace.mockReturnValue(createWorkspace({
      phase: 'storageError',
      error: 'Task storage could not be read. Check browser storage access and retry.',
    }));
    const storageMarkup = renderToStaticMarkup(React.createElement(App));
    expect(storageMarkup).toContain('Storage needs attention');
    expect(storageMarkup).toContain('Retry');

    useWorkspace.mockReturnValue(createWorkspace({
      phase: 'login',
      error: { field: 'email', message: 'Enter the sample email address.' },
    }));
    const loginMarkup = renderToStaticMarkup(React.createElement(App));
    expect(loginMarkup).toContain('Sign in');
    expect(loginMarkup).toContain('Enter the sample email address.');
    expect(loginMarkup).not.toContain('Sign Out');
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies the verified dashboard renders navigation, task counts, filters,
   * and committed task rows only after workspace state is authorized.
   */
  test('renders a verified dashboard with task actions and filters', () => {
    useWorkspace.mockReturnValue(createWorkspace({
      phase: 'dashboard',
      session: { signedIn: true, generation: 2 },
      tasks: [
        {
          id: 'invoice',
          title: 'Follow up on invoice',
          description: 'Confirm the balance.',
          dueDate: '2026-03-10',
          priority: 'High',
          status: 'pending',
          revision: 1,
          order: 0,
        },
        {
          id: 'receipts',
          title: 'File receipts',
          description: '',
          dueDate: '2026-03-09',
          priority: 'Low',
          status: 'completed',
          revision: 1,
          order: 1,
        },
      ],
      visibleTasks: [
        {
          id: 'invoice',
          title: 'Follow up on invoice',
          description: 'Confirm the balance.',
          dueDate: '2026-03-10',
          priority: 'High',
          status: 'pending',
          revision: 1,
          order: 0,
        },
      ],
      counts: {
        Total: 2,
        Pending: 1,
        Completed: 1,
        Overdue: 0,
      },
      notice: 'Task saved.',
      filter: {
        status: TASK_FILTERS.pending,
        titleQuery: 'invoice',
      },
    }));

    const markup = renderToStaticMarkup(React.createElement(App));

    expect(markup).toContain('Task dashboard');
    expect(markup).toContain('Sign Out');
    expect(markup).toContain('Task saved.');
    expect(markup).toContain('Follow up on invoice');
    expect(markup).toContain('Mark complete');
    expect(markup).toContain('Add task');
    expect(markup).not.toContain('Checking workspace access');
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-006
   * Verifies failed sign-out remains locked and exposes the retry affordance
   * without implying cross-tab sign-out success.
   */
  test('renders locked sign-out retry states', () => {
    useWorkspace.mockReturnValue(createWorkspace({
      phase: 'locked',
      locked: true,
      signOutPending: false,
      error: 'Shared sign-out could not be confirmed.',
    }));
    const failedMarkup = renderToStaticMarkup(React.createElement(App));
    expect(failedMarkup).toContain('Workspace locked');
    expect(failedMarkup).toContain('Shared sign-out could not be confirmed.');
    expect(failedMarkup).toContain('Retry Sign Out');

    useWorkspace.mockReturnValue(createWorkspace({
      phase: 'locked',
      locked: true,
      signOutPending: true,
    }));
    expect(renderToStaticMarkup(React.createElement(App))).toContain('Retrying Sign Out');
  });
});

describe('login feedback accessibility', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies login validation feedback marks only the field associated with
   * the current validation error.
   */
  test('marks only the relevant invalid login field', () => {
    const passwordMarkup = renderToStaticMarkup(React.createElement(Login, {
      error: { field: 'password', message: 'Enter the sample password.' },
      headingRef: null,
      onSubmit: jest.fn(),
      pending: false,
    }));
    expect(passwordMarkup).toContain('Enter the sample password.');
    expect(passwordMarkup).toContain('type="email"');
    expect(passwordMarkup).toContain('type="password"');
    expect(passwordMarkup).toContain('aria-invalid="true"');
    expect(passwordMarkup).toContain('aria-invalid="false"');

    const emailMarkup = renderToStaticMarkup(React.createElement(Login, {
      error: { field: 'email', message: 'Enter a valid email address.' },
      headingRef: null,
      onSubmit: jest.fn(),
      pending: true,
    }));
    expect(emailMarkup).toContain('Enter a valid email address.');
    expect(emailMarkup).toContain('Signing in');
  });
});
