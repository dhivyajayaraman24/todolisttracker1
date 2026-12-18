import { TASK_STATUS, mutableTaskFieldNames, validateTaskFields } from '../domain/tasks.js';
import { defaultStateChannel } from './stateChannel.js';

const DATABASE_NAME = 'todo-demo';
const DATABASE_VERSION = 1;
const TASKS_STORE = 'tasks';
const META_STORE = 'meta';
const WORKSPACE_KEY = 'workspace';
const SESSION_KEY = 'session';

const STORAGE_OUTCOME = 'storage';
const SUCCESS_OUTCOME = 'committed';
const SESSION_CHANGED_OUTCOME = 'session_changed';
const MISSING_OUTCOME = 'missing';
const STALE_OUTCOME = 'stale';

const signedOutSession = (generation = 0) => ({
  key: SESSION_KEY,
  signedIn: false,
  generation,
});

const normalizeSession = (session) => {
  if (session && typeof session.generation === 'number') {
    return {
      key: SESSION_KEY,
      signedIn: session.signedIn === true,
      generation: Math.max(0, Math.floor(session.generation)),
    };
  }

  return signedOutSession();
};

export class StorageError extends Error {
  constructor(reason, cause = undefined) {
    super(`Workspace storage ${reason}.`);
    this.name = 'StorageError';
    this.reason = reason;
    this.cause = cause;
  }
}

const createStorageResult = (reason, cause) => ({
  ok: false,
  outcome: STORAGE_OUTCOME,
  error: new StorageError(reason, cause),
});

const isStorageError = (error) => error instanceof StorageError;

const requestToPromise = (request, reason = 'failed') => (
  new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(new StorageError(reason, request.error));
    };
  })
);

const transactionDone = (transaction) => (
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onabort = () => {
      reject(new StorageError('aborted', transaction.error));
    };
    transaction.onerror = () => {
      reject(new StorageError('aborted', transaction.error));
    };
  })
);

const watchTransaction = (transaction) => {
  const donePromise = transactionDone(transaction);
  donePromise.catch(() => {});

  return donePromise;
};

const openDatabase = (indexedDB, onInvalidated = () => {}) => (
  new Promise((resolve, reject) => {
    if (!indexedDB || typeof indexedDB.open !== 'function') {
      reject(new StorageError('unusable'));
      return;
    }

    let settled = false;
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(TASKS_STORE)) {
        database.createObjectStore(TASKS_STORE, { keyPath: 'id' });
      }

      if (!database.objectStoreNames.contains(META_STORE)) {
        database.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };

    request.onblocked = () => {
      if (!settled) {
        settled = true;
        reject(new StorageError('blocked'));
      }
    };

    request.onerror = () => {
      if (!settled) {
        settled = true;
        reject(new StorageError('denied', request.error));
      }
    };

    request.onsuccess = () => {
      const database = request.result;

      if (settled) {
        database.close();
        return;
      }

      database.onversionchange = () => {
        onInvalidated();
        database.close();
      };

      settled = true;
      resolve(database);
    };
  })
);

const verifyDatabase = (database) => {
  if (
    !database
    || !database.objectStoreNames.contains(TASKS_STORE)
    || !database.objectStoreNames.contains(META_STORE)
  ) {
    throw new StorageError('unusable');
  }
};

const sortTasks = (tasks) => (
  [...tasks].sort((left, right) => {
    if (left.order !== right.order) {
      return left.order - right.order;
    }

    return left.id.localeCompare(right.id);
  })
);

const cloneTask = (task) => ({
  id: task.id,
  title: task.title,
  description: task.description,
  dueDate: task.dueDate,
  priority: task.priority,
  status: task.status,
  revision: task.revision,
  order: task.order,
});

const normalizeFields = (fields) => {
  const validated = validateTaskFields(fields);

  if (!validated.ok) {
    return null;
  }

  return validated.fields;
};

const pickMutableFields = (fields) => (
  mutableTaskFieldNames.reduce((pickedFields, fieldName) => {
    if (Object.hasOwn(fields, fieldName)) {
      return {
        ...pickedFields,
        [fieldName]: fields[fieldName],
      };
    }

    return pickedFields;
  }, {})
);

const createStableId = (crypto = globalThis.crypto) => {
  if (crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return [
    'task',
    Date.now().toString(36),
    Math.random().toString(36).slice(2, 12),
  ].join('-');
};

const toStorageFailure = (error) => {
  if (isStorageError(error)) {
    return {
      ok: false,
      outcome: STORAGE_OUTCOME,
      error,
    };
  }

  return createStorageResult('failed', error);
};

export const createWorkspaceDb = ({
  indexedDB = globalThis.indexedDB,
  stateChannel = defaultStateChannel,
  crypto = globalThis.crypto,
} = {}) => {
  let databasePromise = null;

  const getDatabase = async () => {
    if (databasePromise === null) {
      databasePromise = openDatabase(indexedDB, () => {
        databasePromise = null;
      });
    }

    try {
      const database = await databasePromise;
      verifyDatabase(database);

      return database;
    } catch (error) {
      databasePromise = null;
      throw error;
    }
  };

  const createTransaction = async (storeNames, mode) => {
    const database = await getDatabase();

    try {
      return database.transaction(storeNames, mode);
    } catch (error) {
      databasePromise = null;
      throw new StorageError('unusable', error);
    }
  };

  const publish = (kind) => {
    try {
      stateChannel.publish({ kind });
    } catch {
      // A committed transaction remains authoritative even if broadcast fails.
    }
  };

  const readSnapshot = async () => {
    const transaction = await createTransaction([META_STORE, TASKS_STORE], 'readonly');
    const metaStore = transaction.objectStore(META_STORE);
    const taskStore = transaction.objectStore(TASKS_STORE);

    const sessionPromise = requestToPromise(metaStore.get(SESSION_KEY));
    const tasksPromise = requestToPromise(taskStore.getAll());
    const donePromise = watchTransaction(transaction);

    const [storedSession, storedTasks] = await Promise.all([sessionPromise, tasksPromise]);
    await donePromise;

    const session = normalizeSession(storedSession);

    return {
      session,
      tasks: session.signedIn ? sortTasks(storedTasks.map(cloneTask)) : [],
    };
  };

  const commitSignIn = async (seedTasks = []) => {
    try {
      const transaction = await createTransaction([META_STORE, TASKS_STORE], 'readwrite');
      const metaStore = transaction.objectStore(META_STORE);
      const taskStore = transaction.objectStore(TASKS_STORE);
      const donePromise = watchTransaction(transaction);

      const workspace = await requestToPromise(metaStore.get(WORKSPACE_KEY));
      const session = normalizeSession(await requestToPromise(metaStore.get(SESSION_KEY)));
      const shouldSeed = !workspace || workspace.initialized !== true;
      const nextGeneration = session.signedIn ? session.generation : session.generation + 1;

      if (shouldSeed) {
        await Promise.all(seedTasks.map((task) => requestToPromise(taskStore.add(cloneTask(task)))));
        await requestToPromise(metaStore.put({
          key: WORKSPACE_KEY,
          initialized: true,
          nextOrder: -1,
        }));
      }

      await requestToPromise(metaStore.put({
        key: SESSION_KEY,
        signedIn: true,
        generation: nextGeneration,
      }));
      await donePromise;

      if (shouldSeed) {
        publish('both');
      } else if (!session.signedIn) {
        publish('session');
      }

      return {
        ok: true,
        outcome: SUCCESS_OUTCOME,
        session: {
          key: SESSION_KEY,
          signedIn: true,
          generation: nextGeneration,
        },
      };
    } catch (error) {
      return toStorageFailure(error);
    }
  };

  const commitSignOut = async () => {
    try {
      const transaction = await createTransaction([META_STORE], 'readwrite');
      const metaStore = transaction.objectStore(META_STORE);
      const donePromise = watchTransaction(transaction);
      const session = normalizeSession(await requestToPromise(metaStore.get(SESSION_KEY)));
      const nextGeneration = session.signedIn ? session.generation + 1 : session.generation;

      await requestToPromise(metaStore.put({
        key: SESSION_KEY,
        signedIn: false,
        generation: nextGeneration,
      }));
      await donePromise;

      if (session.signedIn) {
        publish('session');
      }

      return {
        ok: true,
        outcome: SUCCESS_OUTCOME,
        session: signedOutSession(nextGeneration),
      };
    } catch (error) {
      return toStorageFailure(error);
    }
  };

  const rejectChangedSession = (session, expectedGeneration) => (
    !session.signedIn || session.generation !== expectedGeneration
  );

  const mutate = async (command) => {
    try {
      const transaction = await createTransaction([META_STORE, TASKS_STORE], 'readwrite');
      const metaStore = transaction.objectStore(META_STORE);
      const taskStore = transaction.objectStore(TASKS_STORE);
      const donePromise = watchTransaction(transaction);
      const session = normalizeSession(await requestToPromise(metaStore.get(SESSION_KEY)));

      if (rejectChangedSession(session, command.expectedGeneration)) {
        await donePromise;
        return { ok: false, outcome: SESSION_CHANGED_OUTCOME };
      }

      const workspace = await requestToPromise(metaStore.get(WORKSPACE_KEY));
      const nextOrder = Number.isInteger(workspace?.nextOrder) ? workspace.nextOrder : -1;

      if (command.type === 'create') {
        const fields = normalizeFields(command.fields);

        if (fields === null) {
          await donePromise;
          return { ok: false, outcome: STALE_OUTCOME };
        }

        const task = {
          id: createStableId(crypto),
          ...fields,
          status: TASK_STATUS.pending,
          revision: 1,
          order: nextOrder,
        };

        await requestToPromise(taskStore.add(task));
        await requestToPromise(metaStore.put({
          key: WORKSPACE_KEY,
          initialized: true,
          nextOrder: nextOrder - 1,
        }));
        await donePromise;
        publish('workspace');

        return {
          ok: true,
          outcome: SUCCESS_OUTCOME,
          task: cloneTask(task),
        };
      }

      const currentTask = await requestToPromise(taskStore.get(command.id));

      if (!currentTask) {
        await donePromise;
        return { ok: false, outcome: MISSING_OUTCOME };
      }

      if (currentTask.revision !== command.expectedRevision) {
        await donePromise;
        return { ok: false, outcome: STALE_OUTCOME };
      }

      if (command.type === 'delete') {
        await requestToPromise(taskStore.delete(command.id));
        await donePromise;
        publish('workspace');

        return {
          ok: true,
          outcome: SUCCESS_OUTCOME,
          id: command.id,
        };
      }

      if (command.type === 'status') {
        const updatedTask = {
          ...currentTask,
          status: currentTask.status === TASK_STATUS.completed
            ? TASK_STATUS.pending
            : TASK_STATUS.completed,
          revision: currentTask.revision + 1,
        };

        await requestToPromise(taskStore.put(updatedTask));
        await donePromise;
        publish('workspace');

        return {
          ok: true,
          outcome: SUCCESS_OUTCOME,
          task: cloneTask(updatedTask),
        };
      }

      if (command.type === 'edit') {
        const fields = normalizeFields(pickMutableFields(command.fields ?? {}));

        if (fields === null) {
          await donePromise;
          return { ok: false, outcome: STALE_OUTCOME };
        }

        const updatedTask = {
          ...currentTask,
          ...fields,
          id: currentTask.id,
          status: currentTask.status,
          revision: currentTask.revision + 1,
          order: currentTask.order,
        };

        await requestToPromise(taskStore.put(updatedTask));
        await donePromise;
        publish('workspace');

        return {
          ok: true,
          outcome: SUCCESS_OUTCOME,
          task: cloneTask(updatedTask),
        };
      }

      await donePromise;
      return { ok: false, outcome: STALE_OUTCOME };
    } catch (error) {
      return toStorageFailure(error);
    }
  };

  const close = async () => {
    if (databasePromise === null) {
      return;
    }

    try {
      const database = await databasePromise;
      database.close();
    } catch {
      // Opening may already have failed; resetting the handle is enough.
    } finally {
      databasePromise = null;
    }
  };

  return {
    readSnapshot,
    commitSignIn,
    commitSignOut,
    mutate,
    close,
  };
};

export const defaultWorkspaceDb = createWorkspaceDb();
export const readSnapshot = defaultWorkspaceDb.readSnapshot;
export const commitSignIn = defaultWorkspaceDb.commitSignIn;
export const commitSignOut = defaultWorkspaceDb.commitSignOut;
export const mutate = defaultWorkspaceDb.mutate;
export const closeWorkspaceDb = defaultWorkspaceDb.close;
