const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const {
  ROUTES,
  canonicalRouteForSession,
  getHashRoute,
  normalizeHashRoute,
  pushHashRoute,
  replaceHashRoute,
  subscribeToHashRoute,
} = require('../src/browser/hashRoutes.js');
const {
  STORAGE_MESSAGE,
  initialWorkspaceState,
  reduceWorkspace,
  useWorkspace,
  validateLoginFields,
} = require('../src/application/useWorkspace.js');
const { TASK_FILTERS } = require('../src/domain/tasks.js');

const createBrowserWindow = (hash = '') => {
  const listeners = new Map();
  const browserWindow = {
    location: {
      pathname: '/demo/',
      search: '?preview=1',
      hash,
    },
    history: {
      replaceState: jest.fn((state, title, url) => {
        browserWindow.location.hash = url.slice(url.indexOf('#'));
      }),
    },
    addEventListener: jest.fn((eventType, listener) => {
      listeners.set(eventType, listener);
    }),
    removeEventListener: jest.fn((eventType) => {
      listeners.delete(eventType);
    }),
    listeners,
  };

  return browserWindow;
};

const createTask = (id = 'invoice') => ({
  id,
  title: `Task ${id}`,
  description: '',
  dueDate: '2026-03-10',
  priority: 'Medium',
  status: 'pending',
  revision: 1,
  order: 0,
});

describe('workspace controller transitions', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies workspace state transitions keep signed-out users on login and
   * only expose committed dashboard data after a verified session snapshot.
   */
  test('reduces verification, login, filtering, and storage states', () => {
    const signedInSnapshot = {
      session: { signedIn: true, generation: 4 },
      tasks: [createTask()],
    };
    const dashboardState = reduceWorkspace(initialWorkspaceState, {
      type: 'readSuccess',
      snapshot: signedInSnapshot,
    });

    expect(dashboardState).toMatchObject({
      phase: 'dashboard',
      route: ROUTES.dashboard,
      tasks: signedInSnapshot.tasks,
      locked: false,
    });
    expect(reduceWorkspace(dashboardState, {
      type: 'setFilter',
      filter: { status: TASK_FILTERS.pending, titleQuery: 'invoice' },
    }).filter).toEqual({
      status: TASK_FILTERS.pending,
      titleQuery: 'invoice',
    });
    expect(reduceWorkspace({
      ...dashboardState,
      notice: 'Saved',
      error: 'Old error',
    }, { type: 'clearNotice' })).toMatchObject({
      notice: '',
      error: '',
    });
    expect(reduceWorkspace(dashboardState, { type: 'checking', clearTasks: true })).toMatchObject({
      phase: 'checking',
      tasks: [],
    });
    expect(reduceWorkspace(dashboardState, { type: 'mutationPending' })).toMatchObject({
      mutationPending: true,
      notice: '',
      error: '',
    });
    expect(reduceWorkspace(dashboardState, {
      type: 'mutationFinished',
      notice: 'Task updated.',
    })).toMatchObject({
      mutationPending: false,
      notice: 'Task updated.',
    });
    expect(reduceWorkspace(initialWorkspaceState, { type: 'readFailure' })).toMatchObject({
      phase: 'storageError',
      route: ROUTES.login,
      tasks: [],
      error: STORAGE_MESSAGE,
    });
    expect(reduceWorkspace(initialWorkspaceState, {
      type: 'signInRejected',
      message: 'Use the displayed sample credentials.',
    })).toMatchObject({
      signInPending: false,
      error: 'Use the displayed sample credentials.',
    });
    expect(reduceWorkspace(dashboardState, {
      type: 'readSuccess',
      snapshot: { session: { signedIn: false, generation: 5 }, tasks: [createTask()] },
    })).toMatchObject({
      phase: 'login',
      tasks: [],
      filter: initialWorkspaceState.filter,
    });
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-006
   * Verifies sign-in, sign-out, and task commands tag storage operations with
   * the current verified session and report storage failures without optimism.
   */
  test('exercises controller actions against storage outcomes', async () => {
    let capturedWorkspace;
    const browserWindow = createBrowserWindow(ROUTES.login);
    const stateChannel = {
      subscribe: jest.fn(() => jest.fn()),
      publish: jest.fn(),
    };
    const workspaceDb = {
      readSnapshot: jest.fn()
        .mockResolvedValueOnce({
          session: { signedIn: true, generation: 1 },
          tasks: [createTask()],
        })
        .mockResolvedValueOnce({
          session: { signedIn: false, generation: 2 },
          tasks: [],
        }),
      commitSignIn: jest.fn().mockResolvedValue({
        ok: true,
        session: { signedIn: true, generation: 1 },
      }),
      commitSignOut: jest.fn().mockResolvedValueOnce({
        ok: true,
        session: { signedIn: false, generation: 2 },
      }),
      mutate: jest.fn(),
    };

    function CaptureWorkspace() {
      capturedWorkspace = useWorkspace({
        browserWindow,
        stateChannel,
        workspaceDb,
        today: () => '2026-03-10',
      });

      return React.createElement('span', null, capturedWorkspace.phase);
    }

    renderToStaticMarkup(React.createElement(CaptureWorkspace));

    await expect(capturedWorkspace.actions.signIn({
      email: 'bad-email',
      password: 'TaskDemo123!',
    })).resolves.toMatchObject({
      ok: false,
      field: 'email',
    });
    await expect(capturedWorkspace.actions.signIn({
      email: 'demo@example.com',
      password: 'TaskDemo123!',
    })).resolves.toEqual({ ok: true });
    expect(workspaceDb.commitSignIn).toHaveBeenCalled();
    expect(browserWindow.location.hash).toBe(ROUTES.dashboard);
    expect(workspaceDb.readSnapshot).toHaveBeenCalledTimes(1);

    await expect(capturedWorkspace.actions.signOut()).resolves.toEqual({ ok: true });
    expect(workspaceDb.commitSignOut).toHaveBeenCalledTimes(1);
    expect(browserWindow.location.hash).toBe(ROUTES.login);

    await expect(capturedWorkspace.actions.createTask({
      title: '',
      dueDate: '2026-03-10',
      priority: 'Medium',
    })).resolves.toMatchObject({
      ok: false,
      outcome: 'validation',
    });
    await expect(capturedWorkspace.actions.createTask({
      title: 'New task',
      dueDate: '2026-03-10',
      priority: 'Medium',
    })).resolves.toEqual({
      ok: false,
      outcome: 'session_changed',
    });
    await expect(capturedWorkspace.actions.editTask(createTask(), {
      title: '',
      dueDate: '2026-03-10',
      priority: 'Medium',
    })).resolves.toMatchObject({
      ok: false,
      outcome: 'validation',
    });
    await expect(capturedWorkspace.actions.editTask(createTask(), {
      title: 'Edited task',
      dueDate: '2026-03-10',
      priority: 'Medium',
    })).resolves.toEqual({
      ok: false,
      outcome: 'session_changed',
    });
    await expect(capturedWorkspace.actions.toggleTaskStatus(createTask())).resolves.toEqual({
      ok: false,
      outcome: 'session_changed',
    });
    await expect(capturedWorkspace.actions.deleteTask(createTask())).resolves.toEqual({
      ok: false,
      outcome: 'session_changed',
    });
    capturedWorkspace.actions.setFilter({ titleQuery: 'receipt' });
    capturedWorkspace.actions.clearNotice();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-006
   * Verifies storage failures during sign-in and sign-out are surfaced without
   * reporting a committed session transition.
   */
  test('reports sign-in and sign-out storage failures', async () => {
    let capturedWorkspace;
    const browserWindow = createBrowserWindow(ROUTES.login);
    const stateChannel = {
      subscribe: jest.fn(() => jest.fn()),
      publish: jest.fn(),
    };
    const workspaceDb = {
      readSnapshot: jest.fn(),
      commitSignIn: jest.fn().mockResolvedValue({ ok: false, outcome: 'storage' }),
      commitSignOut: jest.fn().mockResolvedValue({ ok: false, outcome: 'storage' }),
      mutate: jest.fn(),
    };

    function CaptureWorkspace() {
      capturedWorkspace = useWorkspace({
        browserWindow,
        stateChannel,
        workspaceDb,
        today: () => '2026-03-10',
      });

      return React.createElement('span', null, capturedWorkspace.phase);
    }

    renderToStaticMarkup(React.createElement(CaptureWorkspace));

    await expect(capturedWorkspace.actions.signIn({
      email: 'demo@example.com',
      password: 'TaskDemo123!',
    })).resolves.toMatchObject({
      ok: false,
      field: 'email',
      message: STORAGE_MESSAGE,
    });
    await expect(capturedWorkspace.actions.signOut()).resolves.toMatchObject({
      ok: false,
      message: 'Shared sign-out could not be confirmed.',
    });
    await expect(capturedWorkspace.actions.refresh()).resolves.toBeUndefined();
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies guarded hash routes normalize unknown routes and update browser
   * history without requiring network navigation.
   */
  test('normalizes and subscribes to guarded hash routes', () => {
    const browserWindow = createBrowserWindow('#/unknown');
    const subscriber = jest.fn();

    expect(normalizeHashRoute(ROUTES.login)).toBe(ROUTES.login);
    expect(normalizeHashRoute(ROUTES.dashboard)).toBe(ROUTES.dashboard);
    expect(normalizeHashRoute('#/unknown')).toBeNull();
    expect(getHashRoute()).toBe(ROUTES.login);
    expect(getHashRoute(browserWindow)).toBe(ROUTES.login);
    expect(canonicalRouteForSession(false)).toBe(ROUTES.login);
    expect(canonicalRouteForSession(true)).toBe(ROUTES.dashboard);

    replaceHashRoute(ROUTES.dashboard, browserWindow);
    expect(browserWindow.history.replaceState).toHaveBeenCalledWith(
      null,
      '',
      `/demo/?preview=1${ROUTES.dashboard}`,
    );

    pushHashRoute(ROUTES.login, browserWindow);
    expect(browserWindow.location.hash).toBe(ROUTES.login);

    const unsubscribe = subscribeToHashRoute(subscriber, browserWindow);
    expect(browserWindow.addEventListener).toHaveBeenCalledWith('hashchange', subscriber);
    unsubscribe();
    expect(browserWindow.removeEventListener).toHaveBeenCalledWith('hashchange', subscriber);
    expect(subscribeToHashRoute(null, null)).toEqual(expect.any(Function));
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies credential validation distinguishes malformed email, missing
   * password, incorrect pair, and the valid displayed sample credentials.
   */
  test('validates login field outcomes for focused feedback', () => {
    expect(validateLoginFields({ email: '', password: '' })).toMatchObject({
      ok: false,
      field: 'email',
    });
    expect(validateLoginFields({ email: 'demo@example.com', password: '' })).toMatchObject({
      ok: false,
      field: 'password',
    });
    expect(validateLoginFields({ email: 'demo@example.com', password: 'wrong' })).toMatchObject({
      ok: false,
      field: 'email',
    });
    expect(validateLoginFields({
      email: ' demo@example.com ',
      password: 'TaskDemo123!',
    })).toMatchObject({
      ok: true,
      credentials: {
        email: 'demo@example.com',
        password: 'TaskDemo123!',
      },
    });
  });
});
