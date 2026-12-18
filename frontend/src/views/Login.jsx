import { useEffect, useId, useRef, useState } from 'react';

import { DEMO_CREDENTIALS } from '../config/demo.js';
import { ChecklistIcon, ClockIcon } from './Icons.jsx';

const emptyForm = Object.freeze({
  email: '',
  password: '',
});

const createFeedback = (feedback) => {
  if (!feedback) {
    return null;
  }

  if (typeof feedback === 'string') {
    return { field: null, message: feedback };
  }

  return {
    field: feedback.field ?? null,
    message: feedback.message,
  };
};

export default function Login({ error, headingRef, onSubmit, pending }) {
  const emailId = useId();
  const passwordId = useId();
  const alertId = useId();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const [form, setForm] = useState(emptyForm);
  const [feedback, setFeedback] = useState(() => createFeedback(error));

  useEffect(() => {
    if (error) {
      setFeedback(createFeedback(error));
    }
  }, [error]);

  const updateField = (fieldName, value) => {
    setForm((currentForm) => ({
      ...currentForm,
      [fieldName]: value,
    }));
    setFeedback(null);
  };

  const focusField = (fieldName) => {
    if (fieldName === 'password') {
      passwordRef.current?.focus();
      return;
    }

    emailRef.current?.focus();
  };

  const submit = async (event) => {
    event.preventDefault();

    if (pending) {
      return;
    }

    const result = await onSubmit(form);

    if (result.ok) {
      setForm(emptyForm);
      setFeedback(null);
      return;
    }

    setFeedback(createFeedback(result));
    focusField(result.field);
  };

  const feedbackMessage = feedback?.message ?? '';
  const emailHasError = feedback?.field === 'email';
  const passwordHasError = feedback?.field === 'password';

  return (
    <section className="login-panel" aria-labelledby="login-heading">
      <div className="login-story">
        <p className="eyebrow">Daily task tracking demo</p>
        <h1 ref={headingRef} id="login-heading" tabIndex="-1">Know what&apos;s due.</h1>
        <div className="story-art" aria-hidden="true">
          <ChecklistIcon title="" />
          <span className="story-art__line" />
          <ClockIcon title="" />
        </div>
        <p className="story-caption">Browser workspace with local sample tasks.</p>
      </div>
      <form className="login-form" onSubmit={submit} noValidate>
        <div>
          <p className="eyebrow">To-Do List Tracker</p>
          <h2>Sign in</h2>
        </div>
        <div className="credential-card" aria-label="Sample credentials">
          <span>Sample credentials</span>
          <code>{DEMO_CREDENTIALS.email}</code>
          <code>{DEMO_CREDENTIALS.password}</code>
        </div>
        {feedbackMessage ? (
          <p className="alert" id={alertId} role="alert">
            {feedbackMessage}
          </p>
        ) : null}
        <label className="field" htmlFor={emailId}>
          <span>Email</span>
          <input
            ref={emailRef}
            id={emailId}
            type="email"
            autoComplete="username"
            value={form.email}
            onChange={(event) => updateField('email', event.target.value)}
            aria-describedby={emailHasError ? alertId : undefined}
            aria-invalid={emailHasError ? 'true' : 'false'}
          />
        </label>
        <label className="field" htmlFor={passwordId}>
          <span>Password</span>
          <input
            ref={passwordRef}
            id={passwordId}
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={(event) => updateField('password', event.target.value)}
            aria-describedby={passwordHasError ? alertId : undefined}
            aria-invalid={passwordHasError ? 'true' : 'false'}
          />
        </label>
        <button className="button button--primary button--full" disabled={pending} type="submit">
          {pending ? 'Signing in' : 'Sign in'}
        </button>
        <p className="form-note">
          Use sample data only. These credentials do not protect real business data.
        </p>
      </form>
    </section>
  );
}
