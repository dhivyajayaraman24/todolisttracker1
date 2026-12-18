import { useEffect, useId, useRef, useState } from 'react';

import { TASK_PRIORITIES } from '../domain/tasks.js';

const priorityChoices = ['', ...TASK_PRIORITIES];

const cloneTaskFields = (task = {}) => ({
  title: task.title ?? '',
  description: task.description ?? '',
  dueDate: task.dueDate ?? '',
  priority: task.priority ?? '',
});

const createEmptyFields = () => ({
  title: '',
  description: '',
  dueDate: '',
  priority: '',
});

const focusableSelector = [
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export default function TaskDialog({
  latestTask = null,
  mode,
  onCancel,
  onCreateTask,
  onEditTask,
  onSuccess,
  sessionGeneration,
  task = null,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dueDateId = useId();
  const priorityId = useId();
  const alertId = useId();
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const dueDateRef = useRef(null);
  const priorityRef = useRef(null);
  const baselineRef = useRef({
    generation: sessionGeneration,
    task: task ? { ...task } : null,
  });
  const [fields, setFields] = useState(() => (
    mode === 'edit' ? cloneTaskFields(task) : createEmptyFields()
  ));
  const [errors, setErrors] = useState({});
  const [formMessage, setFormMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(null);
  const [savedDraft, setSavedDraft] = useState(null);

  const isEdit = mode === 'edit';
  const dialogTitle = isEdit ? 'Edit task' : 'Add task';
  const submitLabel = isEdit ? 'Save changes' : 'Add task';

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !pending) {
        event.preventDefault();
        onCancel();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const focusableElements = Array.from(dialog.querySelectorAll(focusableSelector));

      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
        return;
      }

      if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    dialog.addEventListener('keydown', handleKeyDown);

    return () => {
      dialog.removeEventListener('keydown', handleKeyDown);
    };
  }, [onCancel, pending]);

  const setFieldValue = (fieldName, value) => {
    const nextFields = {
      ...fields,
      [fieldName]: value,
    };

    setFields(nextFields);
    setErrors((currentErrors) => {
      if (!Object.hasOwn(currentErrors, fieldName)) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[fieldName];

      return nextErrors;
    });

    if (blocked === 'stale' || blocked === 'needsReload') {
      setSavedDraft(nextFields);
    }

    if (blocked === 'stale') {
      setBlocked('needsReload');
    }
  };

  const focusFirstInvalidField = (fieldErrors) => {
    if (fieldErrors.title) {
      titleRef.current?.focus();
      return;
    }

    if (fieldErrors.dueDate) {
      dueDateRef.current?.focus();
      return;
    }

    if (fieldErrors.priority) {
      priorityRef.current?.focus();
    }
  };

  const applyResultFailure = (result) => {
    if (result.outcome === 'validation') {
      setErrors(result.errors ?? {});
      setFormMessage('Fix the highlighted fields before saving.');
      focusFirstInvalidField(result.errors ?? {});
      return;
    }

    if (result.outcome === 'stale' && isEdit) {
      setSavedDraft(fields);
      setBlocked('stale');
      setFormMessage('The saved task changed elsewhere. Reload the latest task before saving again.');
      return;
    }

    if (result.outcome === 'missing' && isEdit) {
      setSavedDraft(fields);
      setBlocked('missing');
      setFormMessage('This task was deleted elsewhere. The draft is shown for review only.');
      return;
    }

    if (result.outcome === 'storage') {
      setFormMessage('Storage could not save this draft. Try again when browser storage is available.');
      return;
    }

    setFormMessage('The session changed before saving. This draft was discarded.');
  };

  const submitForm = async (event) => {
    event.preventDefault();

    if (pending || blocked === 'stale' || blocked === 'needsReload' || blocked === 'missing') {
      return;
    }

    setPending(true);
    setErrors({});
    setFormMessage('');

    const baseline = baselineRef.current;
    const result = isEdit
      ? await onEditTask({
        ...baseline.task,
        generation: baseline.generation,
      }, fields)
      : await onCreateTask(fields, baseline.generation);

    setPending(false);

    if (result.ok) {
      onSuccess(result);
      return;
    }

    applyResultFailure(result);
  };

  const reloadLatest = () => {
    if (!latestTask) {
      setBlocked('missing');
      setFormMessage('This task is no longer in the current saved list and cannot be reloaded.');
      return;
    }

    baselineRef.current = {
      generation: sessionGeneration,
      task: { ...latestTask },
    };
    setSavedDraft(fields);
    setFields(cloneTaskFields(latestTask));
    setErrors({});
    setBlocked(null);
    setFormMessage('Latest saved values loaded. Your unsaved draft remains available below.');
    titleRef.current?.focus();
  };

  const reapplyDraft = () => {
    if (!savedDraft) {
      return;
    }

    setFields(savedDraft);
    setErrors({});
    setBlocked(null);
    setFormMessage('Draft values reapplied. Review them, then save against the reloaded version.');
    titleRef.current?.focus();
  };

  const titleErrorId = errors.title ? `${titleId}-error` : undefined;
  const dueDateErrorId = errors.dueDate ? `${dueDateId}-error` : undefined;
  const priorityErrorId = errors.priority ? `${priorityId}-error` : undefined;
  const description = isEdit
    ? 'Changes keep this task status and list position.'
    : 'New tasks are saved as pending and appear first in All tasks.';

  return (
    <div className="modal-backdrop">
      <section
        ref={dialogRef}
        aria-describedby={alertId}
        aria-labelledby={titleId}
        aria-modal="true"
        className="modal-dialog"
        role="dialog"
      >
        <form className="task-form" onSubmit={submitForm}>
          <div className="modal-dialog__header">
            <div>
              <h2 id={titleId}>{dialogTitle}</h2>
              <p>{description}</p>
            </div>
          </div>

          {formMessage ? (
            <p
              className={blocked || Object.keys(errors).length > 0 ? 'alert' : 'notice'}
              id={alertId}
              role={blocked || Object.keys(errors).length > 0 ? 'alert' : 'status'}
            >
              {formMessage}
            </p>
          ) : (
            <span className="sr-only" id={alertId}>Task form ready.</span>
          )}

          <label className="field" htmlFor={`${titleId}-field`}>
            Title
            <input
              ref={titleRef}
              aria-describedby={titleErrorId}
              aria-invalid={errors.title ? 'true' : 'false'}
              id={`${titleId}-field`}
              value={fields.title}
              onChange={(event) => setFieldValue('title', event.target.value)}
            />
            {errors.title ? (
              <span className="field-error" id={titleErrorId}>{errors.title}</span>
            ) : null}
          </label>

          <label className="field" htmlFor={descriptionId}>
            Description
            <textarea
              id={descriptionId}
              value={fields.description}
              onChange={(event) => setFieldValue('description', event.target.value)}
            />
          </label>

          <div className="task-form__row">
            <label className="field" htmlFor={dueDateId}>
              Due date
              <input
                ref={dueDateRef}
                aria-describedby={dueDateErrorId}
                aria-invalid={errors.dueDate ? 'true' : 'false'}
                id={dueDateId}
                type="date"
                value={fields.dueDate}
                onChange={(event) => setFieldValue('dueDate', event.target.value)}
              />
              {errors.dueDate ? (
                <span className="field-error" id={dueDateErrorId}>{errors.dueDate}</span>
              ) : null}
            </label>

            <label className="field" htmlFor={priorityId}>
              Priority
              <select
                ref={priorityRef}
                aria-describedby={priorityErrorId}
                aria-invalid={errors.priority ? 'true' : 'false'}
                id={priorityId}
                value={fields.priority}
                onChange={(event) => setFieldValue('priority', event.target.value)}
              >
                {priorityChoices.map((priority) => (
                  <option key={priority || 'blank'} value={priority}>
                    {priority || 'Select priority'}
                  </option>
                ))}
              </select>
              {errors.priority ? (
                <span className="field-error" id={priorityErrorId}>{errors.priority}</span>
              ) : null}
            </label>
          </div>

          {blocked === 'stale' || blocked === 'needsReload' ? (
            <div className="draft-recovery">
              <p>Reload latest before saving. Your current draft stays available for review.</p>
              <button
                className="button button--ghost"
                type="button"
                onClick={reloadLatest}
              >
                Reload latest
              </button>
            </div>
          ) : null}

          {savedDraft && blocked !== 'missing' ? (
            <div className="draft-recovery">
              <dl>
                <div>
                  <dt>Draft title</dt>
                  <dd>{savedDraft.title || 'Untitled draft'}</dd>
                </div>
              </dl>
              <button
                className="button button--ghost"
                type="button"
                onClick={reapplyDraft}
              >
                Reapply draft
              </button>
            </div>
          ) : null}

          <div className="modal-dialog__actions">
            <button className="button button--ghost" disabled={pending} type="button" onClick={onCancel}>
              Cancel
            </button>
            <button
              className="button button--primary"
              disabled={pending || blocked === 'stale' || blocked === 'needsReload' || blocked === 'missing'}
              type="submit"
            >
              {pending ? 'Saving' : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
