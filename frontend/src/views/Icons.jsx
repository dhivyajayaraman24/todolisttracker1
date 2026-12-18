export function ChecklistIcon({ className = '', title = 'Checklist' }) {
  return (
    <svg
      aria-hidden={title === ''}
      className={className}
      fill="none"
      focusable="false"
      role="img"
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
    >
      {title !== '' ? <title>{title}</title> : null}
      <rect x="9" y="6" width="30" height="36" rx="4" stroke="currentColor" strokeWidth="3" />
      <path d="M18 17l3 3 6-7" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
      <path d="M18 30l3 3 7-8" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
      <path d="M30 20h4M31 32h3" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
    </svg>
  );
}

export function ClockIcon({ className = '', title = 'Clock' }) {
  return (
    <svg
      aria-hidden={title === ''}
      className={className}
      fill="none"
      focusable="false"
      role="img"
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
    >
      {title !== '' ? <title>{title}</title> : null}
      <circle cx="24" cy="24" r="17" stroke="currentColor" strokeWidth="3" />
      <path d="M24 14v11l8 5" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
    </svg>
  );
}

export function MoonIcon({ className = '', title = 'Use dark theme' }) {
  return (
    <svg
      aria-hidden={title === ''}
      className={className}
      fill="none"
      focusable="false"
      role="img"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      {title !== '' ? <title>{title}</title> : null}
      <path
        d="M20 14.3A7.7 7.7 0 0 1 9.7 4a8.4 8.4 0 1 0 10.3 10.3Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export function SunIcon({ className = '', title = 'Use light theme' }) {
  return (
    <svg
      aria-hidden={title === ''}
      className={className}
      fill="none"
      focusable="false"
      role="img"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      {title !== '' ? <title>{title}</title> : null}
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2v2M12 20v2M4 12H2M22 12h-2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export function PlusIcon({ className = '', title = 'Add task' }) {
  return (
    <svg
      aria-hidden={title === ''}
      className={className}
      fill="none"
      focusable="false"
      role="img"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      {title !== '' ? <title>{title}</title> : null}
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}
