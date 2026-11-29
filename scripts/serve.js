/** Tiny static server for local use: `npm start`. Binds to localhost only. */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
  'Cache-Control': 'no-cache'
};

/**
 * Map a request path to a file under `root`, or null if it is unsafe.
 * Rejects path traversal, NUL bytes, bad encodings and dotfiles (.git, .env).
 */
export function resolvePath(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(urlPath).split('?')[0].split('#')[0]);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  if (decoded.split(/[\\/]+/).some((part) => part.startsWith('.'))) return null;
  const clean = normalize(decoded === '/' ? '/index.html' : decoded).replace(/\\/g, '/');
  const full = resolve(root, `.${clean.startsWith('/') ? clean : `/${clean}`}`);
  return full === root || full.startsWith(root + sep) ? full : null;
}

export function createServer(root) {
  return http.createServer(async (request, response) => {
    const send = (status, body, type = 'text/plain; charset=utf-8') => {
      response.writeHead(status, { ...HEADERS, 'Content-Type': type });
      response.end(body);
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') return send(405, 'Method not allowed');
    const file = resolvePath(root, request.url ?? '/');
    if (!file) return send(403, 'Forbidden');
    try {
      const body = await readFile(file);
      return send(200, request.method === 'HEAD' ? '' : body, MIME[extname(file)] || 'application/octet-stream');
    } catch {
      return send(404, 'Not found');
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8000;
  createServer(resolve('.')).listen(port, '127.0.0.1', () => {
    console.log(`Airkind running at http://localhost:${port}`);
  });
}
