import { useEffect, useId, useRef, useState } from 'react';

const focusableSelector = [
  'button:not([disabled])',
  '[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export default function DeleteDialog({
  onCancel,
  onConfirm,
  onSuccess,
  sessionGeneration,
  task,
}) {
  const titleId = useId();
  const messageId = useId();
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const baselineRef = useRef({
    ...task,
    generation: sessionGeneration,
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    cancelRef.current?.focus();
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

  const confirmDelete = async () => {
    if (pending || blocked) {
      return;
    }

    setPending(true);
    setError('');

    const result = await onConfirm(baselineRef.current);

    setPending(false);

    if (result.ok) {
      onSuccess(result);
      return;
    }

    if (result.outcome === 'stale' || result.outcome === 'missing') {
      setBlocked(true);
      setError('This confirmation is out of date. Cancel and confirm again from the current task list.');
      cancelRef.current?.focus();
      return;
    }

    if (result.outcome === 'storage') {
      setError('Storage could not delete this task. Try again.');
      cancelRef.current?.focus();
      return;
    }

    setBlocked(true);
    setError('The session changed before deletion. This confirmation was discarded.');
    cancelRef.current?.focus();
  };

  return (
    <div className="modal-backdrop">
      <section
        ref={dialogRef}
        aria-describedby={messageId}
        aria-labelledby={titleId}
        aria-modal="true"
        className="modal-dialog"
        role="dialog"
      >
        <div className="modal-dialog__header">
          <div>
            <h2 id={titleId}>Delete task?</h2>
            <p id={messageId}>
              Delete <strong>{task.title}</strong>? This removal can&apos;t be undone.
            </p>
          </div>
        </div>

        {error ? <p className="alert" role="alert">{error}</p> : null}

        <div className="modal-dialog__actions">
          <button
            ref={cancelRef}
            className="button button--ghost"
            disabled={pending}
            type="button"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="button button--danger"
            disabled={pending || blocked}
            type="button"
            onClick={confirmDelete}
          >
            {pending ? 'Deleting' : 'Delete task'}
          </button>
        </div>
      </section>
    </div>
  );
}
