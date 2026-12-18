import { useId, useRef } from 'react';

import {
  CheckCircleIcon,
  ChecklistIcon,
  ClockIcon,
  PlusIcon,
  SearchIcon,
  TimerIcon,
} from './Icons.jsx';
import TaskCard from './TaskCard.jsx';
import {
  TASK_FILTERS,
  TASK_STATUS,
  getLocalCalendarKey,
  parseLocalCalendarKey,
} from '../domain/tasks.js';

const noop = () => undefined;

const formatHeroDate = (dateKey = getLocalCalendarKey()) => {
  const parsedDate = (
    parseLocalCalendarKey(dateKey)
    ?? parseLocalCalendarKey(getLocalCalendarKey())
  );
  const date = new Date(0);
  date.setFullYear(parsedDate.year, parsedDate.month - 1, parsedDate.day);
  date.setHours(12, 0, 0, 0);

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
};

const summaryTiles = [
  { key: 'Total', label: 'Total', icon: ChecklistIcon },
  { key: 'Pending', label: 'Pending', icon: ClockIcon },
  { key: 'Completed', label: 'Completed', icon: CheckCircleIcon },
  { key: 'Overdue', label: 'Overdue', icon: TimerIcon },
];

export default function Dashboard({
  headingRef,
  onAddTask = noop,
  onDeleteTask = noop,
  onEditTask = noop,
  workspace,
}) {
  const searchId = useId();
  const statusGroupId = useId();
  const searchRef = useRef(null);
  const tasksHeadingRef = useRef(null);
  const {
    actions,
    counts,
    error,
    filter,
    mutationPending,
    notice,
    tasks,
    todayDateKey,
    visibleTasks,
  } = workspace;
  const displayTodayDateKey = todayDateKey ?? getLocalCalendarKey();
  const showingSummary = `Showing ${visibleTasks.length} of ${tasks.length} tasks`;
  const hasQuery = String(filter.titleQuery).trim() !== '';

  const focusAfterStatusCommit = (updatedTask) => {
    globalThis.setTimeout(() => {
      const statusAction = Array.from(document.querySelectorAll('[data-task-action="status"]'))
        .find((action) => {
          const row = action.closest('[data-task-row-id]');

          return (
            row?.dataset.taskRowId === updatedTask.id
            && row.dataset.taskRowRevision === String(updatedTask.revision)
          );
        });

      if (statusAction) {
        statusAction.focus();
        return;
      }

      tasksHeadingRef.current?.focus();
    }, 0);
  };

  const handleToggleStatus = async (task) => {
    const result = await actions.toggleTaskStatus(task);

    if (result.ok && result.task) {
      focusAfterStatusCommit(result.task);
    }

    return result;
  };

  const clearSearch = () => {
    actions.setFilter({ titleQuery: '' });
    globalThis.setTimeout(() => {
      searchRef.current?.focus();
    }, 0);
  };

  const renderEmptyState = () => {
    if (tasks.length === 0) {
      return (
        <div className="empty-state empty-state--panel">
          <h3>No tasks yet</h3>
          <p>Start the workspace with a first task.</p>
          <button className="button button--primary" type="button" onClick={onAddTask}>
            <PlusIcon title="" />
            Add task
          </button>
        </div>
      );
    }

    if (visibleTasks.length > 0) {
      return null;
    }

    const guidance = hasQuery
      ? 'No task titles match this search. Clear search to see the current status view.'
      : `There are no ${filter.status} tasks. Switch status to All to review every task.`;

    return (
      <div className="empty-state empty-state--panel">
        <h3>No matching tasks</h3>
        <p>{guidance}</p>
        {hasQuery ? (
          <button className="button button--ghost" type="button" onClick={clearSearch}>
            Clear search
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <section className="dashboard" aria-labelledby="dashboard-heading">
      <div className="dashboard-hero">
        <div className="dashboard-hero__content">
          <p className="eyebrow">{formatHeroDate(displayTodayDateKey)}</p>
          <h1 ref={headingRef} id="dashboard-heading" tabIndex="-1">Task dashboard</h1>
          <p>
            Review what needs attention, find a task by title, and start changes from the
            current verified browser workspace.
          </p>
          <button className="button button--hero" type="button" onClick={onAddTask}>
            <PlusIcon title="" />
            Add task
          </button>
        </div>
        <div className="dashboard-hero__motif" aria-hidden="true">
          <div className="motif-grid">
            <span />
            <span />
            <span />
            <span />
          </div>
          <ClockIcon title="" />
        </div>
      </div>

      <div className="count-grid" aria-label="Task counts">
        {summaryTiles.map(({ key, label, icon: TileIcon }) => (
          <div className={`count-tile count-tile--${key.toLowerCase()}`} key={key}>
            <span className="count-tile__icon"><TileIcon title="" /></span>
            <span>{label}</span>
            <strong>{counts[key]}</strong>
          </div>
        ))}
      </div>

      {notice ? <p className="notice" role="status">{notice}</p> : null}
      {error ? <p className="alert" role="alert">{error}</p> : null}

      <section className="panel tasks-panel" aria-labelledby="task-list-heading">
        <div className="task-list-header">
          <div>
            <h2 ref={tasksHeadingRef} id="task-list-heading" tabIndex="-1">Tasks</h2>
            <p>
              Overdue means a pending task due before {formatHeroDate(displayTodayDateKey)}.
              Completed and today&apos;s tasks are not overdue.
            </p>
          </div>
          <button className="button button--primary" type="button" onClick={onAddTask}>
            <PlusIcon title="" />
            Add task
          </button>
        </div>

        <div className="task-controls">
          <fieldset className="segmented-control" aria-labelledby={statusGroupId}>
            <legend id={statusGroupId}>Status</legend>
            {Object.values(TASK_FILTERS).map((status) => (
              <label
                className={
                  filter.status === status
                    ? 'segmented-control__option segmented-control__option--active'
                    : 'segmented-control__option'
                }
                key={status}
              >
                <input
                  checked={filter.status === status}
                  name="task-status-filter"
                  type="radio"
                  value={status}
                  onChange={() => actions.setFilter({ status })}
                />
                <span>{status === TASK_FILTERS.all ? 'All' : statusLabel(status)}</span>
              </label>
            ))}
          </fieldset>

          <div className="search-field">
            <label htmlFor={searchId}>Search by title</label>
            <div className="search-field__control">
              <SearchIcon title="" />
              <input
                id={searchId}
                ref={searchRef}
                value={filter.titleQuery}
                onChange={(event) => actions.setFilter({ titleQuery: event.target.value })}
              />
              <button
                className="button button--ghost"
                disabled={!hasQuery}
                type="button"
                onClick={clearSearch}
              >
                Clear search
              </button>
            </div>
          </div>
        </div>

        <p className="result-summary" role="status" aria-live="polite">
          {showingSummary}. Counts stay based on all saved tasks and use your local calendar.
        </p>

        {renderEmptyState()}

        <ul className="task-list">
          {visibleTasks.map((task) => (
            <TaskCard
              key={task.id}
              mutationPending={mutationPending}
              onDeleteTask={onDeleteTask}
              onEditTask={onEditTask}
              onToggleStatus={handleToggleStatus}
              task={task}
              todayDateKey={displayTodayDateKey}
            />
          ))}
        </ul>
      </section>

      <p className="storage-note">
        Changes stay in this browser while stored data is available.
      </p>
    </section>
  );
}

function statusLabel(status) {
  if (status === TASK_STATUS.completed) {
    return 'Completed';
  }

  return 'Pending';
}
