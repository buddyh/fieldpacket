import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import assert from 'node:assert/strict';
import test from 'node:test';
import { serveLibrary } from '../src/serve.ts';

function library(): string {
  const root = mkdtempSync(join(tmpdir(), 'fieldpacket-serve-'));
  mkdirSync(join(root, 'reports'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>Library</title>');
  writeFileSync(join(root, 'reports', 'alpha.html'), '<!doctype html><h1>Alpha</h1>');
  return root;
}

async function withServer(root: string, fn: (baseUrl: string, port: number) => Promise<void>) {
  const server = serveLibrary({ root, port: 0 });
  await new Promise((resolve) => server.on('listening', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`, port);
  } finally {
    server.close();
  }
}

test('refuses a root with no built library', () => {
  const empty = mkdtempSync(join(tmpdir(), 'fieldpacket-serve-empty-'));
  assert.throws(() => serveLibrary({ root: empty }), /fieldpacket index/);
});

test('serves the library and its reports', async () => {
  await withServer(library(), async (baseUrl) => {
    const index = await fetch(`${baseUrl}/`);
    assert.equal(index.status, 200);
    assert.equal(index.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(index.headers.get('x-content-type-options'), 'nosniff');
    assert.match(await index.text(), /Library/);

    const report = await fetch(`${baseUrl}/reports/alpha.html`);
    assert.equal(report.status, 200);
    assert.match(await report.text(), /Alpha/);

    assert.equal((await fetch(`${baseUrl}/reports/nope.html`)).status, 404);
  });
});

test('answers HEAD without a body but with the real length', async () => {
  await withServer(library(), async (baseUrl) => {
    const body = await (await fetch(`${baseUrl}/`)).text();
    const head = await fetch(`${baseUrl}/`, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
    assert.equal(head.headers.get('content-length'), String(body.length));
  });
});

test('allows only GET and HEAD', async () => {
  await withServer(library(), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/`, { method: 'DELETE' });
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'GET, HEAD');
  });
});

test('blocks path traversal', async () => {
  await withServer(library(), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/..%2f..%2f..%2fetc%2fpasswd`);
    assert.ok([403, 404].includes(res.status), `got ${res.status}`);
  });
});

test('refuses a symlink that escapes the root', async () => {
  const root = library();
  const secret = join(root, '..', `secret-${Date.now()}.txt`);
  writeFileSync(secret, 'TOP SECRET');
  symlinkSync(secret, join(root, 'leak.txt'));
  await withServer(root, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/leak.txt`);
    assert.equal(res.status, 403);
    assert.doesNotMatch(await res.text(), /TOP SECRET/);
  });
});

test('answers 404 for a broken symlink without crashing', async () => {
  const root = library();
  symlinkSync(join(root, 'does-not-exist'), join(root, 'dangling.html'));
  await withServer(root, async (baseUrl) => {
    assert.equal((await fetch(`${baseUrl}/dangling.html`)).status, 404);
    assert.equal((await fetch(`${baseUrl}/`)).status, 200);
  });
});

test('survives malformed request targets', async () => {
  await withServer(library(), async (baseUrl, port) => {
    assert.equal((await fetch(`${baseUrl}/%ZZ`)).status, 400);
    assert.equal((await fetch(`${baseUrl}/`)).status, 200);

    // A malformed absolute-form target must not take the process down.
    const status = await new Promise<string>((resolve, reject) => {
      const sock = connect(port, '127.0.0.1', () => sock.write('GET http://[ HTTP/1.1\r\nHost: x\r\n\r\n'));
      let buf = '';
      sock.on('data', (chunk) => {
        buf += chunk.toString();
      });
      sock.on('end', () => resolve(buf.split('\r\n')[0] ?? ''));
      sock.on('error', reject);
      sock.setTimeout(2000, () => {
        sock.destroy();
        resolve(buf.split('\r\n')[0] ?? 'timeout');
      });
    });
    assert.match(status, /400/);
    assert.equal((await fetch(`${baseUrl}/`)).status, 200);
  });
});
