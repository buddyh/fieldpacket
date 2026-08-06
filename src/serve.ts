import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export type ServeOptions = {
  root: string;
  port?: number;
  host?: string;
};

/**
 * Serve a library read-only over HTTP.
 *
 * Loopback by default and unauthenticated: it exposes every file under the
 * root. Never bind it to a public interface without an authenticating proxy.
 */
export function serveLibrary(options: ServeOptions): Server {
  const base = resolve(options.root);
  if (!existsSync(join(base, 'index.html'))) {
    throw new Error(`no library index at ${base}/index.html — run: fieldpacket index`);
  }
  // Resolve symlinks in the root once so containment compares real paths.
  const realBase = realpathSync(base);

  const server = createServer((req, res) => {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8', allow: 'GET, HEAD' });
      res.end('Method not allowed');
      return;
    }

    // A malformed target (bad percent-encoding, junk absolute form) must become
    // a 400, never an exception that escapes the handler and kills the process.
    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    } catch {
      res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return;
    }
    if (pathname.endsWith('/')) pathname += 'index.html';

    const filePath = normalize(join(realBase, pathname));
    if (filePath !== realBase && !filePath.startsWith(realBase + sep)) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let realFile: string;
    let body: Buffer | undefined;
    let contentLength: number;
    const isHead = method === 'HEAD';
    try {
      if (!statSync(filePath).isFile()) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      // Follow symlinks and re-check: a link inside the root must not escape it.
      realFile = realpathSync(filePath);
      if (realFile !== realBase && !realFile.startsWith(realBase + sep)) {
        res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }
      if (isHead) {
        contentLength = statSync(realFile).size;
      } else {
        body = readFileSync(realFile);
        contentLength = body.byteLength;
      }
    } catch {
      // missing, unreadable, symlink cycle, deleted mid-request
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    res.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(realFile).toLowerCase()] || 'application/octet-stream',
      'content-length': contentLength,
      'x-content-type-options': 'nosniff',
    });
    res.end(isHead ? undefined : body);
  });

  server.listen(options.port ?? 8110, options.host || '127.0.0.1');
  return server;
}
