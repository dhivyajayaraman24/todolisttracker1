import { useEffect, useId, useRef, useState } from 'react';

import { useWorkspace } from './application/useWorkspace.js';
import { TASK_FILTERS, TASK_PRIORITIES } from './domain/tasks.js';
import Header from './views/Header.jsx';
import { PlusIcon } from './views/Icons.jsx';
import Login from './views/Login.jsx';
import './styles/tracker.css';

const createEmptyDraft = () => ({
  title: '',
  description: '',
  dueDate: '',
  priority: 'Medium',
});

function TaskForm({
  buttonLabel,
  initialDraft = createEmptyDraft(),
  onCancel,
  onSubmit,
  pending,
}) {
  const formId = useId();
  const [draft, setDraft] = useState(initialDraft);
  const [errors, setErrors] = useState({});

  const updateDraft = (fieldName, value) => {
    setDraft((currentDraft) => ({
      ...currentDraft,
      [fieldName]: value,
    }));
    setErrors((currentErrors) => ({
      ...currentErrors,
      [fieldName]: '',
    }));
  };

  const submitDraft = async (event) => {
    event.preventDefault();

    if (pending) {
      return;
    }

    const result = await onSubmit(draft);

    if (result.ok) {
      setDraft(createEmptyDraft());
      setErrors({});
      return;
    }

    if (result.outcome === 'validation') {
      setErrors(result.errors);
    }
  };

  const titleId = `${formId}-title`;
  const descriptionId = `${formId}-description`;
  const dueDateId = `${formId}-dueDate`;
  const priorityId = `${formId}-priority`;

  return (
    <form className="task-form" onSubmit={submitDraft} noValidate>
      <label className="field" htmlFor={titleId}>
        <span>Title</span>
        <input
          id={titleId}
          value={draft.title}
          onChange={(event) => updateDraft('title', event.target.value)}
          aria-invalid={errors.title ? 'true' : 'false'}
        />
        {errors.title ? <span className="field-error">{errors.title}</span> : null}
      </label>
      <label className="field" htmlFor={descriptionId}>
        <span>Description</span>
        <textarea
          id={descriptionId}
          value={draft.description}
          onChange={(event) => updateDraft('description', event.target.value)}
        />
      </label>
      <div className="task-form__row">
        <label className="field" htmlFor={dueDateId}>
          <span>Due date</span>
          <input
            id={dueDateId}
            type="date"
            value={draft.dueDate}
            onChange={(event) => updateDraft('dueDate', event.target.value)}
            aria-invalid={errors.dueDate ? 'true' : 'false'}
          />
          {errors.dueDate ? <span className="field-error">{errors.dueDate}</span> : null}
        </label>
        <label className="field" htmlFor={priorityId}>
          <span>Priority</span>
          <select
            id={priorityId}
            value={draft.priority}
            onChange={(event) => updateDraft('priority', event.target.value)}
            aria-invalid={errors.priority ? 'true' : 'false'}
          >
            {TASK_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>{priority}</option>
            ))}
          </select>
          {errors.priority ? <span className="field-error">{errors.priority}</span> : null}
        </label>
      </div>
      <div className="form-actions">
        {onCancel ? (
          <button className="button button--ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <button className="button button--primary" disabled={pending} type="submit">
          {buttonLabel}
        </button>
      </div>
    </form>
  );
}

function TaskItem({ onDelete, onEdit, onToggleStatus, pending, task }) {
  const [isEditing, setIsEditing] = useState(false);
  const initialDraft = {
    title: task.title,
    description: task.description ?? '',
    dueDate: task.dueDate,
    priority: task.priority,
  };

  const submitEdit = async (draft) => {
    const result = await onEdit(task, draft);

    if (result.ok) {
      setIsEditing(false);
    }

    return result;
  };

  return (
    <li className="task-item">
      {isEditing ? (
        <TaskForm
          buttonLabel="Update task"
          initialDraft={initialDraft}
          onCancel={() => setIsEditing(false)}
          onSubmit={submitEdit}
          pending={pending}
        />
      ) : (
        <>
          <div className="task-item__main">
            <span className={`priority priority--${task.priority.toLowerCase()}`}>
              {task.priority}
            </span>
            <h3>{task.title}</h3>
            {task.description ? <p>{task.description}</p> : null}
            <dl className="task-meta">
              <div>
                <dt>Due</dt>
                <dd>{task.dueDate}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{task.status === 'completed' ? 'Completed' : 'Pending'}</dd>
              </div>
            </dl>
          </div>
          <div className="task-item__actions">
            <button
              className="button button--ghost"
              disabled={pending}
              type="button"
              onClick={() => onToggleStatus(task)}
            >
              {task.status === 'completed' ? 'Mark Pending' : 'Complete'}
            </button>
            <button
              className="button button--ghost"
              disabled={pending}
              type="button"
              onClick={() => setIsEditing(true)}
            >
              Edit
            </button>
            <button
              className="button button--danger"
              disabled={pending}
              type="button"
              onClick={() => onDelete(task)}
            >
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  );
}

function Dashboard({ headingRef, workspace }) {
  const {
    actions,
    counts,
    error,
    filter,
    mutationPending,
    notice,
    tasks,
    visibleTasks,
  } = workspace;

  return (
    <section className="dashboard" aria-labelledby="dashboard-heading">
      <div className="dashboard__intro">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 ref={headingRef} id="dashboard-heading" tabIndex="-1">Task workspace</h1>
        </div>
        <button className="button button--ghost" type="button" onClick={actions.refresh}>
          Refresh
        </button>
      </div>

      <div className="count-grid" aria-label="Task counts">
        {Object.entries(counts).map(([label, value]) => (
          <div className="count-tile" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {notice ? <p className="notice" role="status">{notice}</p> : null}
      {error ? <p className="alert" role="alert">{error}</p> : null}

      <div className="workspace-grid">
        <section className="panel" aria-labelledby="new-task-heading">
          <h2 id="new-task-heading">
            <PlusIcon title="" />
            New task
          </h2>
          <TaskForm
            buttonLabel="Save task"
            onSubmit={actions.createTask}
            pending={mutationPending}
          />
        </section>

        <section className="panel" aria-labelledby="task-list-heading">
          <div className="task-list-header">
            <h2 id="task-list-heading">Tasks</h2>
            <div className="filters" aria-label="Task filters">
              {Object.values(TASK_FILTERS).map((status) => (
                <button
                  className={filter.status === status ? 'filter filter--active' : 'filter'}
                  key={status}
                  type="button"
                  onClick={() => actions.setFilter({ status })}
                >
                  {status === TASK_FILTERS.all ? 'All' : status}
                </button>
              ))}
            </div>
          </div>
          <label className="field" htmlFor="task-search">
            <span>Search titles</span>
            <input
              id="task-search"
              value={filter.titleQuery}
              onChange={(event) => actions.setFilter({ titleQuery: event.target.value })}
            />
          </label>
          {tasks.length === 0 ? (
            <p className="empty-state">No committed tasks yet.</p>
          ) : null}
          {tasks.length > 0 && visibleTasks.length === 0 ? (
            <p className="empty-state">No tasks match the current filter.</p>
          ) : null}
          <ul className="task-list">
            {visibleTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                pending={mutationPending}
                onDelete={actions.deleteTask}
                onEdit={actions.editTask}
                onToggleStatus={actions.toggleTaskStatus}
              />
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}

function CheckingState({ headingRef }) {
  return (
    <section className="state-panel" aria-labelledby="checking-heading" aria-live="polite">
      <h1 ref={headingRef} id="checking-heading" tabIndex="-1">Checking workspace access</h1>
      <p>Verifying the latest local session before showing task data.</p>
    </section>
  );
}

function StorageErrorState({ headingRef, onRetry, message }) {
  return (
    <section className="state-panel" aria-labelledby="storage-heading">
      <h1 ref={headingRef} id="storage-heading" tabIndex="-1">Storage needs attention</h1>
      <p className="alert" role="alert">{message}</p>
      <button className="button button--primary" type="button" onClick={onRetry}>
        Retry
      </button>
    </section>
  );
}

function LockedState({ headingRef, onRetry, pending, message }) {
  return (
    <section className="state-panel" aria-labelledby="locked-heading">
      <h1 ref={headingRef} id="locked-heading" tabIndex="-1">Workspace locked</h1>
      <p>
        This tab stopped accepting task actions while sign-out is being confirmed.
      </p>
      {message ? <p className="alert" role="alert">{message}</p> : null}
      <button className="button button--primary" disabled={pending} type="button" onClick={onRetry}>
        {pending ? 'Retrying Sign Out' : 'Retry Sign Out'}
      </button>
    </section>
  );
}

export default function App() {
  const workspace = useWorkspace();
  const [isDark, setIsDark] = useState(false);
  const mainRef = useRef(null);
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [workspace.phase]);

  const skipToMain = (event) => {
    event.preventDefault();
    mainRef.current?.focus();
  };

  const renderContent = () => {
    if (workspace.phase === 'dashboard') {
      return <Dashboard headingRef={headingRef} workspace={workspace} />;
    }

    if (workspace.phase === 'storageError') {
      return (
        <StorageErrorState
          headingRef={headingRef}
          message={workspace.error}
          onRetry={workspace.actions.refresh}
        />
      );
    }

    if (workspace.phase === 'locked') {
      return (
        <LockedState
          headingRef={headingRef}
          message={workspace.error}
          onRetry={workspace.actions.retrySignOut}
          pending={workspace.signOutPending}
        />
      );
    }

    if (workspace.phase === 'login') {
      return (
        <Login
          error={workspace.error}
          headingRef={headingRef}
          onSubmit={workspace.actions.signIn}
          pending={workspace.signInPending}
        />
      );
    }

    return <CheckingState headingRef={headingRef} />;
  };

  return (
    <div className="app-shell" data-theme={isDark ? 'dark' : 'light'}>
      <Header
        isDashboard={workspace.phase === 'dashboard'}
        isDark={isDark}
        onSignOut={workspace.actions.signOut}
        onSkip={skipToMain}
        onToggleTheme={() => setIsDark((currentValue) => !currentValue)}
        signOutPending={workspace.signOutPending}
      />
      <main ref={mainRef} className="app-main" id="main-content" tabIndex="-1">
        {renderContent()}
      </main>
    </div>
  );
}
