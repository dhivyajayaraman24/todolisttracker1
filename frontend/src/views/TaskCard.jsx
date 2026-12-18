import {
  CalendarIcon,
  CheckCircleIcon,
  PencilIcon,
  RefreshIcon,
  TrashIcon,
} from './Icons.jsx';
import {
  TASK_STATUS,
  compareLocalCalendarKeys,
  isTaskOverdue,
  parseLocalCalendarKey,
} from '../domain/tasks.js';

const formatDateParts = (dateKey) => {
  const parsedDate = parseLocalCalendarKey(dateKey);

  if (parsedDate === null) {
    return {
      dateTime: dateKey,
      label: dateKey,
    };
  }

  const date = new Date(0);
  date.setFullYear(parsedDate.year, parsedDate.month - 1, parsedDate.day);
  date.setHours(12, 0, 0, 0);

  return {
    dateTime: dateKey,
    label: new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date),
  };
};

const getDueTone = (task, todayDateKey) => {
  if (task.status === TASK_STATUS.completed) {
    return null;
  }

  if (isTaskOverdue(task, todayDateKey)) {
    return {
      className: 'status-badge status-badge--overdue',
      label: 'Overdue',
    };
  }

  if (compareLocalCalendarKeys(task.dueDate, todayDateKey) === 0) {
    return {
      className: 'status-badge status-badge--today',
      label: 'Due today',
    };
  }

  return null;
};

export default function TaskCard({
  mutationPending,
  onDeleteTask,
  onEditTask,
  onToggleStatus,
  task,
  todayDateKey,
}) {
  const dueDate = formatDateParts(task.dueDate);
  const dueTone = getDueTone(task, todayDateKey);
  const statusLabel = task.status === TASK_STATUS.completed ? 'Completed' : 'Pending';
  const toggleLabel = task.status === TASK_STATUS.completed ? 'Reopen' : 'Mark complete';

  const handleToggleStatus = async (event) => {
    const result = await onToggleStatus(task);

    if (!result.ok) {
      event.currentTarget.focus();
    }
  };

  return (
    <li
      className="task-card"
      data-task-row-id={task.id}
      data-task-row-revision={task.revision}
    >
      <div className="task-card__content">
        <div className="task-card__header">
          <span className={`priority-badge priority-badge--${task.priority.toLowerCase()}`}>
            {task.priority}
          </span>
          <span
            className={
              task.status === TASK_STATUS.completed
                ? 'status-badge status-badge--completed'
                : 'status-badge status-badge--pending'
            }
          >
            {statusLabel}
          </span>
          {dueTone ? <span className={dueTone.className}>{dueTone.label}</span> : null}
        </div>
        <h3>{task.title}</h3>
        {task.description ? <p className="task-card__description">{task.description}</p> : null}
        <div className="task-card__date">
          <CalendarIcon title="" />
          <span>Due</span>
          <time dateTime={dueDate.dateTime}>{dueDate.label}</time>
        </div>
      </div>
      <div className="task-card__actions">
        <button
          className="button button--ghost"
          data-task-action="status"
          disabled={mutationPending}
          type="button"
          onClick={handleToggleStatus}
          aria-label={`${toggleLabel} ${task.title}`}
        >
          {task.status === TASK_STATUS.completed ? <RefreshIcon title="" /> : <CheckCircleIcon title="" />}
          {toggleLabel}
        </button>
        <button
          className="icon-button icon-button--framed"
          data-task-action="edit"
          disabled={mutationPending}
          type="button"
          onClick={() => onEditTask(task)}
          aria-label={`Edit ${task.title}`}
          title={`Edit ${task.title}`}
        >
          <PencilIcon title="" />
        </button>
        <button
          className="icon-button icon-button--danger"
          data-task-action="delete"
          disabled={mutationPending}
          type="button"
          onClick={() => onDeleteTask(task)}
          aria-label={`Delete ${task.title}`}
          title={`Delete ${task.title}`}
        >
          <TrashIcon title="" />
        </button>
      </div>
    </li>
  );
}
