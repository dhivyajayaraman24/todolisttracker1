export const DEMO_CREDENTIALS = Object.freeze({
  email: 'demo@example.com',
  password: 'TaskDemo123!',
});

export const normalizeDemoEmail = (email) => String(email ?? '').trim();

export const isDemoCredentialMatch = ({ email, password } = {}) => (
  normalizeDemoEmail(email) === DEMO_CREDENTIALS.email
  && password === DEMO_CREDENTIALS.password
);
