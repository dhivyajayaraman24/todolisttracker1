import { useEffect, useRef, useState } from 'react';

import { useWorkspace } from './application/useWorkspace.js';
import Dashboard from './views/Dashboard.jsx';
import Header from './views/Header.jsx';
import Login from './views/Login.jsx';
import './styles/tracker.css';

const ignoreTaskDialogRequest = () => undefined;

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
      return (
        <Dashboard
          headingRef={headingRef}
          onAddTask={ignoreTaskDialogRequest}
          onDeleteTask={workspace.actions.deleteTask}
          onEditTask={ignoreTaskDialogRequest}
          workspace={workspace}
        />
      );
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
