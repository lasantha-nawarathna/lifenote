import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = path.join(projectRoot, 'dist');
const port = Number(process.env.WEB_PORT || 3000);

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function proxyApi(request, response) {
  const proxy = http.request({
    hostname: '127.0.0.1',
    port: 3001,
    path: request.url,
    method: request.method,
    headers: request.headers,
  }, (apiResponse) => {
    response.writeHead(apiResponse.statusCode || 502, apiResponse.headers);
    apiResponse.pipe(response);
  });

  proxy.on('error', () => {
    response.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ error: 'Leafnote API is not available' }));
  });
  request.pipe(proxy);
}

function sendFile(response, filePath) {
  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Leafnote frontend is not built. Run: npm run build');
      return;
    }
    response.writeHead(200, {
      // Bundle filenames are not content-hashed, so a long max-age would keep
      // serving a stale build after every rebuild. Always revalidate.
      'Cache-Control': 'no-store, must-revalidate',
      'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
    });
    response.end(contents);
  });
}

const server = http.createServer((request, response) => {
  if (request.url?.startsWith('/api/')) {
    proxyApi(request, response);
    return;
  }

  const pathname = decodeURIComponent((request.url || '/').split('?')[0]);
  const requestedPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(distRoot, requestedPath);

  if (!filePath.startsWith(`${distRoot}${path.sep}`) && filePath !== path.join(distRoot, 'index.html')) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (!error && stats.isFile()) sendFile(response, filePath);
    else sendFile(response, path.join(distRoot, 'index.html'));
  });
});

server.listen(port, () => {
  console.log(`Leafnote web running on http://localhost:${port}`);
});
