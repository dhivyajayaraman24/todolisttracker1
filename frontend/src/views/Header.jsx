import { ChecklistIcon, MoonIcon, SunIcon } from './Icons.jsx';

export default function Header({
  isDashboard,
  isDark,
  onSkip,
  onSignOut,
  onToggleTheme,
  signOutPending,
}) {
  const themeLabel = isDark ? 'Use light theme' : 'Use dark theme';

  return (
    <header className="app-header">
      <a className="skip-link" href="#main-content" onClick={onSkip}>
        Skip to main content
      </a>
      <div className="app-header__inner">
        <div className="brand" aria-label="To-Do List Tracker">
          <span className="brand__tile">
            <ChecklistIcon title="" />
          </span>
          <span className="brand__name">To-Do List Tracker</span>
        </div>
        <nav className="top-nav" aria-label="Primary">
          {isDashboard ? (
            <span className="top-nav__link top-nav__link--active" aria-current="page">
              Dashboard
            </span>
          ) : null}
        </nav>
        <div className="header-actions">
          <button
            className="icon-button"
            type="button"
            onClick={onToggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
          >
            {isDark ? <SunIcon title="" /> : <MoonIcon title="" />}
            <span className="icon-button__label">{themeLabel}</span>
          </button>
          {isDashboard ? (
            <button
              className="button button--ghost"
              disabled={signOutPending}
              type="button"
              onClick={onSignOut}
            >
              {signOutPending ? 'Signing Out' : 'Sign Out'}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
