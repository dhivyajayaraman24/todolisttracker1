import { useEffect, useReducer, useRef, useState } from 'react';

import { isDemoCredentialMatch, normalizeDemoEmail } from '../config/demo.js';
import {
  TASK_FILTERS,
  createSeedTasks,
  getLocalCalendarKey,
  selectTaskCounts,
  selectVisibleTasks,
  validateTaskFields,
} from '../domain/tasks.js';
import { defaultStateChannel } from '../browser/stateChannel.js';
import {
  ROUTES,
  canonicalRouteForSession,
  getHashRoute,
  normalizeHashRoute,
  pushHashRoute,
  replaceHashRoute,
  subscribeToHashRoute,
} from '../browser/hashRoutes.js';
import { defaultWorkspaceDb } from '../browser/workspaceDb.js';

export const STORAGE_MESSAGE = 'Task storage could not be read. Check browser storage access and retry.';
export const SIGN_OUT_FAILURE = 'Shared sign-out could not be confirmed.';

export const initialWorkspaceState = {
  phase: 'checking',
  route: ROUTES.login,
  session: { signedIn: false, generation: 0 },
  tasks: [],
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
};

export const validateLoginFields = ({ email, password } = {}) => {
  const normalizedEmail = normalizeDemoEmail(email);
  const suppliedPassword = String(password ?? '');

  if (normalizedEmail === '') {
    return { ok: false, field: 'email', message: 'Enter the sample email address.' };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { ok: false, field: 'email', message: 'Enter a valid email address.' };
  }

  if (suppliedPassword === '') {
    return { ok: false, field: 'password', message: 'Enter the sample password.' };
  }

  if (!isDemoCredentialMatch({ email: normalizedEmail, password: suppliedPassword })) {
    return { ok: false, field: 'email', message: 'Use the displayed sample credentials.' };
  }

  return {
    ok: true,
    credentials: {
      email: normalizedEmail,
      password: suppliedPassword,
    },
  };
};

const shouldResetLocalState = (previousSession, nextSession) => (
  previousSession.generation !== nextSession.generation
  || previousSession.signedIn !== nextSession.signedIn
);

export const reduceWorkspace = (state, action) => {
  if (action.type === 'checking') {
    return {
      ...state,
      phase: action.clearTasks ? 'checking' : state.phase,
      error: '',
      tasks: action.clearTasks ? [] : state.tasks,
    };
  }

  if (action.type === 'readSuccess') {
    const signedIn = action.snapshot.session.signedIn === true;
    const resetLocalState = shouldResetLocalState(state.session, action.snapshot.session);

    return {
      ...state,
      phase: signedIn ? 'dashboard' : 'login',
      route: canonicalRouteForSession(signedIn),
      session: action.snapshot.session,
      tasks: signedIn ? action.snapshot.tasks : [],
      filter: resetLocalState ? initialWorkspaceState.filter : state.filter,
      notice: resetLocalState ? '' : state.notice,
      error: '',
      signInPending: false,
      signOutPending: false,
      mutationPending: false,
      locked: false,
    };
  }

  if (action.type === 'readFailure') {
    return {
      ...state,
      phase: 'storageError',
      route: ROUTES.login,
      tasks: [],
      error: STORAGE_MESSAGE,
      signInPending: false,
      signOutPending: false,
      mutationPending: false,
    };
  }

  if (action.type === 'signInPending') {
    return {
      ...state,
      signInPending: true,
      error: '',
      notice: '',
    };
  }

  if (action.type === 'signInRejected') {
    return {
      ...state,
      signInPending: false,
      error: action.message,
    };
  }

  if (action.type === 'signOutPending') {
    return {
      ...state,
      phase: 'locked',
      tasks: [],
      filter: initialWorkspaceState.filter,
      notice: '',
      error: '',
      signOutPending: true,
      mutationPending: false,
      locked: true,
    };
  }

  if (action.type === 'signOutFailure') {
    return {
      ...state,
      phase: 'locked',
      tasks: [],
      error: SIGN_OUT_FAILURE,
      signOutPending: false,
      mutationPending: false,
      locked: true,
    };
  }

  if (action.type === 'mutationPending') {
    return {
      ...state,
      mutationPending: true,
      notice: '',
      error: '',
    };
  }

  if (action.type === 'mutationFinished') {
    return {
      ...state,
      mutationPending: false,
      notice: action.notice ?? '',
      error: action.error ?? '',
    };
  }

  if (action.type === 'setFilter') {
    return {
      ...state,
      filter: {
        ...state.filter,
        ...action.filter,
      },
    };
  }

  if (action.type === 'clearNotice') {
    return {
      ...state,
      notice: '',
      error: '',
    };
  }

  return state;
};

const mutationMessage = (outcome) => {
  if (outcome === 'session_changed') {
    return 'Your session changed. The workspace was refreshed before applying that action.';
  }

  if (outcome === 'missing') {
    return 'That task is no longer available. The workspace was refreshed.';
  }

  if (outcome === 'stale') {
    return 'That task changed in another tab. Review the latest version and try again.';
  }

  return STORAGE_MESSAGE;
};

export const createWorkspaceSelectors = (state, todayDateKey = getLocalCalendarKey()) => ({
  counts: selectTaskCounts(state.tasks, todayDateKey),
  visibleTasks: selectVisibleTasks(state.tasks, state.filter),
});

export function useWorkspace({
  browserWindow = globalThis.window,
  stateChannel = defaultStateChannel,
  workspaceDb = defaultWorkspaceDb,
  today = getLocalCalendarKey,
} = {}) {
  const hasBrowserWindow = (
    browserWindow
    && browserWindow.location
    && typeof browserWindow.addEventListener === 'function'
  );
  const [state, dispatch] = useReducer(reduceWorkspace, {
    ...initialWorkspaceState,
    phase: hasBrowserWindow ? initialWorkspaceState.phase : 'login',
    route: getHashRoute(browserWindow),
  });
  const [todayDateKey, setTodayDateKey] = useState(() => today());
  const readTokenRef = useRef(0);
  const stateRef = useRef(state);

  stateRef.current = state;

  const readLatest = async ({ clearTasks = false, ignoreLock = false } = {}) => {
    if (stateRef.current.locked && !ignoreLock) {
      return;
    }

    setTodayDateKey(today());

    const token = readTokenRef.current + 1;
    readTokenRef.current = token;
    dispatch({ type: 'checking', clearTasks });

    const requestedRoute = normalizeHashRoute(browserWindow?.location?.hash);

    try {
      const snapshot = await workspaceDb.readSnapshot();

      if (readTokenRef.current !== token || (stateRef.current.locked && !ignoreLock)) {
        return;
      }

      const signedIn = snapshot.session.signedIn === true;
      const canonicalRoute = canonicalRouteForSession(signedIn);

      if (requestedRoute !== canonicalRoute) {
        replaceHashRoute(canonicalRoute, browserWindow);
      }

      dispatch({ type: 'readSuccess', snapshot });
    } catch {
      if (readTokenRef.current !== token || (stateRef.current.locked && !ignoreLock)) {
        return;
      }

      replaceHashRoute(ROUTES.login, browserWindow);
      dispatch({ type: 'readFailure' });
    }
  };

  useEffect(() => {
    readLatest({ clearTasks: true });

    const unsubscribeChannel = stateChannel.subscribe((event) => {
      if (event.kind === 'workspace' || event.kind === 'session' || event.kind === 'both') {
        readLatest({ clearTasks: event.kind !== 'workspace' });
      }
    });
    const unsubscribeHash = subscribeToHashRoute(() => {
      readLatest({ clearTasks: true });
    }, browserWindow);
    const handlePageHide = () => {
      readTokenRef.current += 1;
      dispatch({ type: 'checking', clearTasks: true });
    };

    browserWindow?.addEventListener?.('pagehide', handlePageHide);

    return () => {
      unsubscribeChannel();
      unsubscribeHash();
      browserWindow?.removeEventListener?.('pagehide', handlePageHide);
    };
  }, [browserWindow, stateChannel, workspaceDb]);

  useEffect(() => {
    const updateToday = () => {
      setTodayDateKey((currentDateKey) => {
        const nextDateKey = today();

        return nextDateKey === currentDateKey ? currentDateKey : nextDateKey;
      });
    };
    const handleVisibilityChange = () => {
      if (browserWindow?.document?.visibilityState !== 'hidden') {
        updateToday();
      }
    };

    const intervalId = browserWindow?.setInterval
      ? browserWindow.setInterval(updateToday, 30000)
      : null;

    browserWindow?.addEventListener?.('focus', updateToday);
    browserWindow?.document?.addEventListener?.('visibilitychange', handleVisibilityChange);

    return () => {
      if (intervalId !== null) {
        browserWindow.clearInterval(intervalId);
      }

      browserWindow?.removeEventListener?.('focus', updateToday);
      browserWindow?.document?.removeEventListener?.('visibilitychange', handleVisibilityChange);
    };
  }, [browserWindow, today]);

  const signIn = async (fields) => {
    const validation = validateLoginFields(fields);

    if (!validation.ok) {
      dispatch({ type: 'signInRejected', message: validation.message });
      return validation;
    }

    dispatch({ type: 'signInPending' });

    const result = await workspaceDb.commitSignIn(createSeedTasks(today()));

    if (!result.ok) {
      dispatch({ type: 'signInRejected', message: STORAGE_MESSAGE });
      return { ok: false, field: 'email', message: STORAGE_MESSAGE };
    }

    pushHashRoute(ROUTES.dashboard, browserWindow);
    await readLatest({ clearTasks: true, ignoreLock: true });

    return { ok: true };
  };

  const signOut = async () => {
    readTokenRef.current += 1;
    dispatch({ type: 'signOutPending' });

    const result = await workspaceDb.commitSignOut();

    if (!result.ok) {
      dispatch({ type: 'signOutFailure' });
      return { ok: false, message: SIGN_OUT_FAILURE };
    }

    replaceHashRoute(ROUTES.login, browserWindow);
    await readLatest({ clearTasks: true, ignoreLock: true });

    return { ok: true };
  };

  const mutate = async (command, successNotice) => {
    const currentState = stateRef.current;

    if (
      currentState.phase !== 'dashboard'
      || currentState.locked
      || !currentState.session.signedIn
      || currentState.mutationPending
    ) {
      return { ok: false, outcome: 'session_changed' };
    }

    dispatch({ type: 'mutationPending' });

    const result = await workspaceDb.mutate({
      ...command,
      expectedGeneration: command.expectedGeneration ?? currentState.session.generation,
    });

    if (!result.ok) {
      dispatch({
        type: 'mutationFinished',
        error: mutationMessage(result.outcome),
      });
      await readLatest({ clearTasks: result.outcome === 'session_changed' });
      return result;
    }

    await readLatest();
    dispatch({
      type: 'mutationFinished',
      notice: successNotice,
    });

    return result;
  };

  const createTask = async (fields, expectedGeneration = undefined) => {
    const validation = validateTaskFields(fields);

    if (!validation.ok) {
      return { ok: false, outcome: 'validation', errors: validation.errors };
    }

    return mutate({
      type: 'create',
      expectedGeneration,
      fields: validation.fields,
    }, 'Task saved.');
  };

  const editTask = async (task, fields) => {
    const validation = validateTaskFields(fields);

    if (!validation.ok) {
      return { ok: false, outcome: 'validation', errors: validation.errors };
    }

    return mutate({
      type: 'edit',
      id: task.id,
      expectedGeneration: task.generation,
      expectedRevision: task.revision,
      fields: validation.fields,
    }, 'Task updated.');
  };

  const toggleTaskStatus = (task) => mutate({
    type: 'status',
    id: task.id,
    expectedRevision: task.revision,
  }, 'Task status updated.');

  const deleteTask = (task) => mutate({
    type: 'delete',
    id: task.id,
    expectedGeneration: task.generation,
    expectedRevision: task.revision,
  }, 'Task deleted.');

  const selectors = createWorkspaceSelectors(state, todayDateKey);

  return {
    ...state,
    ...selectors,
    todayDateKey,
    route: state.route,
    actions: {
      refresh: () => readLatest({ clearTasks: true, ignoreLock: stateRef.current.locked }),
      signIn,
      signOut,
      retrySignOut: signOut,
      createTask,
      editTask,
      toggleTaskStatus,
      deleteTask,
      setFilter: (filter) => dispatch({ type: 'setFilter', filter }),
      clearNotice: () => dispatch({ type: 'clearNotice' }),
    },
  };
}
