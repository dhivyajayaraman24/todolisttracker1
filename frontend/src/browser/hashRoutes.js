export const ROUTES = Object.freeze({
  login: '#/login',
  dashboard: '#/dashboard',
});

export const normalizeHashRoute = (hash) => {
  if (hash === ROUTES.login || hash === ROUTES.dashboard) {
    return hash;
  }

  return null;
};

export const getHashRoute = (browserWindow = globalThis.window) => {
  if (!browserWindow || !browserWindow.location) {
    return ROUTES.login;
  }

  return normalizeHashRoute(browserWindow.location.hash) ?? ROUTES.login;
};

export const replaceHashRoute = (route, browserWindow = globalThis.window) => {
  if (!browserWindow || !browserWindow.location) {
    return;
  }

  const nextRoute = normalizeHashRoute(route) ?? ROUTES.login;
  const currentPath = `${browserWindow.location.pathname}${browserWindow.location.search}`;

  if (browserWindow.location.hash === nextRoute) {
    return;
  }

  if (browserWindow.history && typeof browserWindow.history.replaceState === 'function') {
    browserWindow.history.replaceState(null, '', `${currentPath}${nextRoute}`);
    return;
  }

  browserWindow.location.hash = nextRoute;
};

export const pushHashRoute = (route, browserWindow = globalThis.window) => {
  if (!browserWindow || !browserWindow.location) {
    return;
  }

  const nextRoute = normalizeHashRoute(route) ?? ROUTES.login;

  if (browserWindow.location.hash !== nextRoute) {
    browserWindow.location.hash = nextRoute;
  }
};

export const canonicalRouteForSession = (signedIn) => (
  signedIn ? ROUTES.dashboard : ROUTES.login
);

export const subscribeToHashRoute = (
  subscriber,
  browserWindow = globalThis.window,
) => {
  if (
    !browserWindow
    || typeof browserWindow.addEventListener !== 'function'
    || typeof subscriber !== 'function'
  ) {
    return () => {};
  }

  browserWindow.addEventListener('hashchange', subscriber);

  return () => {
    browserWindow.removeEventListener('hashchange', subscriber);
  };
};
