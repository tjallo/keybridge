import { createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { securityHeaders } from './security.js';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
};

export function serveStatic(
  request: IncomingMessage,
  response: ServerResponse,
  root = 'dist',
  publicOrigin = 'http://localhost:3000',
): void {
  const method = request.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    securityHeaders(response, '/');
    response.writeHead(405, {
      Allow: 'GET, HEAD',
      'Content-Type': 'text/plain; charset=utf-8',
    });
    response.end('Method not allowed');
    return;
  }

  const path = requestPath(request);
  if (path === null) {
    securityHeaders(response, '/');
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Bad request');
    return;
  }

  securityHeaders(response, path);
  if (path === '/health') {
    response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(method === 'HEAD' ? undefined : 'ok');
    return;
  }

  // Generated rather than shipped as files, because both need this instance's own address.
  if (path === '/robots.txt') {
    sendText(
      method,
      response,
      'text/plain; charset=utf-8',
      `User-agent: *\nDisallow:\n\nSitemap: ${publicOrigin}/sitemap.xml\n`,
    );
    return;
  }
  if (path === '/sitemap.xml') {
    sendText(
      method,
      response,
      'application/xml',
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${publicOrigin}/</loc></url></urlset>`,
    );
    return;
  }

  const file = resolveFile(root, path);
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }

  // Link previews and most crawlers need absolute URLs in the served HTML.
  if (file === join(root, 'index.html')) {
    const html = readFileSync(file, 'utf8').replaceAll('__PUBLIC_ORIGIN__', publicOrigin);
    sendText(method, response, 'text/html; charset=utf-8', html);
    return;
  }

  const size = statSync(file).size;
  response.writeHead(200, {
    'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
    'Content-Length': size,
  });

  if (method === 'HEAD') {
    response.end();
    return;
  }

  const stream = createReadStream(file);
  stream.on('error', () => {
    if (!response.headersSent) {
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    response.end();
  });
  stream.pipe(response);
}

function sendText(method: string, response: ServerResponse, type: string, body: string): void {
  response.writeHead(200, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) });
  response.end(method === 'HEAD' ? undefined : body);
}

function requestPath(request: IncomingMessage): string | null {
  try {
    return decodeURIComponent(new URL(request.url ?? '/', 'http://internal').pathname);
  } catch {
    return null;
  }
}

function resolveFile(root: string, path: string): string | null {
  const requested = normalize(path).replace(/^(\.\.(\/|\\|$))+/, '');
  const candidate = join(root, requested === '/' ? 'index.html' : requested);
  if (isFile(candidate)) {
    return candidate;
  }

  if (extname(path) !== '') {
    return null;
  }

  const application = join(root, 'index.html');
  return isFile(application) ? application : null;
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}
