import fs from 'node:fs';
import path from 'node:path';

type RouteRecord = {
  id: string;
  label: string;
  delivery: 'preview' | 'static';
  path: string;
};

type SeedData = {
  app_identity: string;
  routes: RouteRecord[];
  fac_route_map: Array<{
    fac_id: string;
    route_ids: string[];
  }>;
};

const seedPath = path.resolve(process.cwd(), 'fixtures/feat-000-foundation.seed.json');

export function loadFoundationSeed(): SeedData {
  return JSON.parse(fs.readFileSync(seedPath, 'utf8')) as SeedData;
}

export function routeFor(facId: string, routeId: string): RouteRecord {
  const seed = loadFoundationSeed();
  const facRoutes = seed.fac_route_map.find((entry) => entry.fac_id === facId)?.route_ids ?? [];
  if (!facRoutes.includes(routeId)) {
    throw new Error(`Route ${routeId} is not mapped to ${facId} in ${seedPath}`);
  }

  const route = seed.routes.find((entry) => entry.id === routeId);
  if (!route) {
    throw new Error(`Route ${routeId} was not found in ${seedPath}`);
  }

  return route;
}

export function appIdentity(): string {
  return loadFoundationSeed().app_identity;
}

export function staticUrl(routePath: string): string {
  return `http://127.0.0.1:4173${routePath}`;
}
