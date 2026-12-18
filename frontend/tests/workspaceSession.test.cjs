const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { IDBFactory } = require('fake-indexeddb');

const App = require('../src/App.jsx').default;
const {
  ROUTES,
  canonicalRouteForSession,
  normalizeHashRoute,
} = require('../src/browser/hashRoutes.js');
const { DEMO_CREDENTIALS } = require('../src/config/demo.js');
const { createSeedTasks } = require('../src/domain/tasks.js');
const { createWorkspaceDb } = require('../src/browser/workspaceDb.js');
const {
  SIGN_OUT_FAILURE,
  initialWorkspaceState,
  reduceWorkspace,
  validateLoginFields,
} = require('../src/application/useWorkspace.js');

describe('guarded workspace session shell', () => {
  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies the login shell displays the sample credentials and guidance,
   * rejects invalid credential pairs, and exposes canonical login/dashboard
   * hashes for signed-out and signed-in verification results.
   */
  test('keeps invalid credentials on login and canonicalizes guarded routes', () => {
    const markup = renderToStaticMarkup(React.createElement(App));

    expect(markup).toContain(DEMO_CREDENTIALS.email);
    expect(markup).toContain(DEMO_CREDENTIALS.password);
    expect(markup).toContain('Use sample data only.');
    expect(validateLoginFields({
      email: 'not-an-email',
      password: DEMO_CREDENTIALS.password,
    })).toMatchObject({
      ok: false,
      field: 'email',
    });
    expect(validateLoginFields({
      email: DEMO_CREDENTIALS.email,
      password: 'wrong-password',
    })).toMatchObject({
      ok: false,
      field: 'email',
      message: 'Use the displayed sample credentials.',
    });
    expect(validateLoginFields(DEMO_CREDENTIALS)).toMatchObject({ ok: true });
    expect(normalizeHashRoute('#/unknown')).toBeNull();
    expect(canonicalRouteForSession(false)).toBe(ROUTES.login);
    expect(canonicalRouteForSession(true)).toBe(ROUTES.dashboard);
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-003
   * acceptance_criterion: AC-006
   * Verifies a committed session is restored by a fresh storage handle,
   * sign-out commits a signed-out generation for verifying tabs, and a failed
   * sign-out state remains locked with the unconfirmed retry message.
   */
  test('restores committed sessions and locks failed sign-out attempts', async () => {
    const indexedDB = new IDBFactory();
    const firstTab = createWorkspaceDb({ indexedDB });
    const verifyingTab = createWorkspaceDb({ indexedDB });
    const seedTasks = createSeedTasks('2026-03-10');

    await expect(firstTab.commitSignIn(seedTasks)).resolves.toMatchObject({
      ok: true,
      session: {
        signedIn: true,
        generation: 1,
      },
    });
    await firstTab.close();

    const refreshedSnapshot = await verifyingTab.readSnapshot();
    expect(refreshedSnapshot.session).toMatchObject({
      signedIn: true,
      generation: 1,
    });
    expect(refreshedSnapshot.tasks).toHaveLength(seedTasks.length);

    const lockedState = reduceWorkspace({
      ...initialWorkspaceState,
      phase: 'dashboard',
      session: refreshedSnapshot.session,
      tasks: refreshedSnapshot.tasks,
    }, { type: 'signOutPending' });
    expect(lockedState).toMatchObject({
      phase: 'locked',
      locked: true,
      tasks: [],
      signOutPending: true,
    });
    expect(reduceWorkspace(lockedState, { type: 'signOutFailure' })).toMatchObject({
      phase: 'locked',
      locked: true,
      error: SIGN_OUT_FAILURE,
      signOutPending: false,
    });

    await expect(verifyingTab.commitSignOut()).resolves.toMatchObject({
      ok: true,
      session: {
        signedIn: false,
        generation: 2,
      },
    });

    const signedOutReader = createWorkspaceDb({ indexedDB });
    const signedOutSnapshot = await signedOutReader.readSnapshot();
    expect(signedOutSnapshot.session).toMatchObject({
      signedIn: false,
      generation: 2,
    });
    expect(signedOutSnapshot.tasks).toEqual([]);

    await verifyingTab.close();
    await signedOutReader.close();
  });
});
