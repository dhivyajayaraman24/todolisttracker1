import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index], process.argv[index + 1]);
}

const port = Number(args.get('--port') ?? 4173);
const root = path.resolve(process.cwd(), args.get('--root') ?? 'dist');
const basePath = normalizeBase(args.get('--base') ?? '/');

const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
]);

const server = createServer((request, response) => {
  const requestUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? '127.0.0.1'}`);
  const pathname = decodeURIComponent(requestUrl.pathname);

  if (!pathname.startsWith(basePath)) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  const relativePath = pathname.slice(basePath.length);
  const filePath = resolveStaticFile(relativePath);

  if (!filePath) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  response.writeHead(200, {
    'Content-Type': contentTypes.get(path.extname(filePath)) ?? 'application/octet-stream',
  });
  createReadStream(filePath).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving ${root} at http://127.0.0.1:${port}${basePath}`);
});

function normalizeBase(base) {
  const withLeadingSlash = base.startsWith('/') ? base : `/${base}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
}

function resolveStaticFile(relativePath) {
  const candidate = relativePath && !relativePath.endsWith('/')
    ? path.resolve(root, relativePath)
    : path.resolve(root, 'index.html');

  if (!candidate.startsWith(root) || !existsSync(candidate)) {
    return null;
  }

  const stats = statSync(candidate);
  if (stats.isDirectory()) {
    const indexFile = path.join(candidate, 'index.html');
    return existsSync(indexFile) ? indexFile : null;
  }

  return stats.isFile() ? candidate : null;
}
