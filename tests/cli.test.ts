import { mkdtempSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import test from 'node:test';

import { houseBlock, loadHouse, stampPacket, TEMPLATE_DIR } from '../src/packet.ts';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(REPO, 'bin', 'fieldpacket');

/** The house skeleton with empty marker pairs, as the build pass writes it. */
const SKELETON = readFileSync(join(TEMPLATE_DIR, 'packet.html'), 'utf8');
/** A minimal packet that meets the contract: the stamped skeleton. */
const PACKET = stampPacket(SKELETON).html;

function run(root: string, ...args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8',
    env: { ...process.env, FIELDPACKET_ROOT: root },
  });
}

function library(): string {
  return join(mkdtempSync(join(tmpdir(), 'fieldpacket-cli-')), 'library');
}

function publish(root: string, slug: string, title = 'A Report', date = '2026-05-01', html = PACKET): void {
  mkdirSync(join(root, 'reports'), { recursive: true });
  mkdirSync(join(root, 'meta'), { recursive: true });
  writeFileSync(join(root, 'reports', `${slug}.html`), html);
  writeFileSync(
    join(root, 'meta', `${slug}.json`),
    JSON.stringify({ slug, title, subtitle: '', date, tags: ['research'], summary: 's', sources: 3, method: 'wf' }),
  );
}

test('root prints the resolved library root', () => {
  const root = library();
  const proc = run(root, 'root');
  assert.equal(proc.status, 0);
  assert.equal(proc.stdout.trim(), root);
});

test('help lists the commands', () => {
  const proc = run(library(), 'help');
  assert.equal(proc.status, 0);
  for (const cmd of ['init', 'index', 'serve', 'list', 'stamp', 'verify', 'pdf', 'doctor']) {
    assert.ok(proc.stdout.includes(cmd), `expected ${cmd}`);
  }
});

test('an unknown command exits 2', () => {
  const proc = run(library(), 'frobnicate');
  assert.equal(proc.status, 2);
  assert.match(proc.stderr, /unknown command/);
});

test('init creates the library skeleton', () => {
  const root = library();
  const proc = run(root, 'init');
  assert.equal(proc.status, 0, proc.stderr);
  assert.ok(readFileSync(join(root, 'index.html'), 'utf8').includes('No reports yet'));
});

test('index requires an initialized library', () => {
  const proc = run(library(), 'index');
  assert.notEqual(proc.status, 0);
  assert.match(proc.stderr, /fieldpacket init/);
});

test('index rebuilds after publishing', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha', 'Alpha Report');
  const proc = run(root, 'index');
  assert.equal(proc.status, 0, proc.stderr);
  assert.match(readFileSync(join(root, 'index.html'), 'utf8'), /Alpha Report/);
});

test('verify fails before the index is rebuilt', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha');
  const proc = run(root, 'verify', 'alpha');
  assert.equal(proc.status, 1);
  assert.match(proc.stdout, /not listed in index\.html/);
});

test('verify passes after the index is rebuilt', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha');
  run(root, 'index');
  const proc = run(root, 'verify', 'alpha');
  assert.equal(proc.status, 0, proc.stdout);
  assert.doesNotMatch(proc.stdout, /FAIL/);
});

test('verify checks the Field Book contract', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha');
  run(root, 'index');
  const proc = run(root, 'verify', 'alpha');
  assert.equal(proc.status, 0, proc.stdout);
  for (const line of ['house stylesheet inlined verbatim', 'house script inlined verbatim', 'body contract', 'self-contained']) {
    assert.ok(proc.stdout.includes(`ok   ${line}`), `expected ok ${line}`);
  }
});

test('verify fails a report that is not a Field Book packet', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha', 'A Report', '2026-05-01', '<!doctype html><html><body><p>plain</p></body></html>');
  run(root, 'index');
  const proc = run(root, 'verify', 'alpha');
  assert.equal(proc.status, 1);
  assert.match(proc.stdout, /FAIL no house stylesheet/);
  assert.match(proc.stdout, /FAIL body contract: missing/);
});

test('verify fails an unstamped report and names the fix', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha', 'A Report', '2026-05-01', SKELETON);
  run(root, 'index');
  const before = run(root, 'verify', 'alpha');
  assert.equal(before.status, 1);
  assert.match(before.stdout, /house stylesheet differs .* run: fieldpacket stamp alpha/);
  run(root, 'stamp', 'alpha');
  assert.equal(run(root, 'verify', 'alpha').status, 0);
});

test('verify fails a report that requests an external script', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha', 'A Report', '2026-05-01', PACKET.replace('</body>', '<script src="/assets/chat.js"></script></body>'));
  run(root, 'index');
  const proc = run(root, 'verify', 'alpha');
  assert.equal(proc.status, 1);
  assert.match(proc.stdout, /FAIL external requests besides Google Fonts: script src=\/assets\/chat\.js/);
});

test('stamp fills the empty marker pairs and is idempotent', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha', 'A Report', '2026-05-01', SKELETON);

  const stamp = run(root, 'stamp', 'alpha');
  assert.equal(stamp.status, 0, stamp.stderr);
  assert.match(stamp.stdout, /stamped\s+alpha\.html/);
  const html = readFileSync(join(root, 'reports', 'alpha.html'), 'utf8');
  const house = loadHouse();
  assert.equal(houseBlock(html, 'css'), house.css);
  assert.equal(houseBlock(html, 'js'), house.js);

  const again = run(root, 'stamp', 'alpha');
  assert.match(again.stdout, /current\s+alpha\.html/);
  assert.equal(readFileSync(join(root, 'reports', 'alpha.html'), 'utf8'), html);
});

test('stamp accepts a file path', () => {
  const root = library();
  mkdirSync(root, { recursive: true });
  const file = join(root, 'loose.html');
  writeFileSync(file, SKELETON);
  const proc = run(root, 'stamp', file);
  assert.equal(proc.status, 0, proc.stderr);
  assert.equal(readFileSync(file, 'utf8'), PACKET);
});

test('stamp fails a report with no marker pair', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'old', 'Old', '2026-05-01', '<!doctype html><html></html>');
  const proc = run(root, 'stamp', 'old');
  assert.equal(proc.status, 1);
  assert.match(proc.stdout, /FAIL\s+old\.html: no fieldpacket:house-css or fieldpacket:house-js marker pair/);
});

test('stamp with no slug restamps the library and skips older reports', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'new', 'New', '2026-05-01', SKELETON);
  publish(root, 'old', 'Old', '2026-05-01', '<!doctype html><html></html>');
  const proc = run(root, 'stamp');
  assert.equal(proc.status, 0, proc.stdout);
  assert.match(proc.stdout, /stamped\s+new\.html/);
  assert.match(proc.stdout, /skip\s+old\.html/);
  assert.equal(readFileSync(join(root, 'reports', 'old.html'), 'utf8'), '<!doctype html><html></html>');
});

test('stamp reports a missing report', () => {
  const root = library();
  run(root, 'init');
  const proc = run(root, 'stamp', 'nope');
  assert.notEqual(proc.status, 0);
  assert.match(proc.stderr, /report HTML not found/);
});

test('verify reports a missing report file', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha');
  unlinkSync(join(root, 'reports', 'alpha.html'));
  const proc = run(root, 'verify', 'alpha');
  assert.equal(proc.status, 1);
  assert.match(proc.stdout, /missing or empty reports\/alpha\.html/);
});

test('verify rejects an invalid sidecar', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha');
  writeFileSync(join(root, 'meta', 'alpha.json'), '{nope');
  const proc = run(root, 'verify', 'alpha');
  assert.equal(proc.status, 1);
  assert.match(proc.stdout, /not valid JSON/);
});

test('verify flags an orphaned sidecar', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'alpha');
  run(root, 'index');
  writeFileSync(join(root, 'meta', 'ghost.json'), JSON.stringify({ slug: 'ghost' }));
  const proc = run(root, 'verify');
  assert.equal(proc.status, 1);
  assert.match(proc.stdout, /meta\/ghost\.json has no reports\/ghost\.html/);
});

test('list shows reports newest first', () => {
  const root = library();
  run(root, 'init');
  publish(root, 'old', 'Old', '2026-01-01');
  publish(root, 'new', 'New', '2026-07-01');
  const proc = run(root, 'list');
  assert.equal(proc.status, 0, proc.stderr);
  const lines = proc.stdout.split('\n').filter((l) => l.trim());
  assert.match(lines[0] as string, /new/);
  assert.match(lines[1] as string, /old/);
  assert.match(proc.stdout, /2 report\(s\)/);
});

test('list handles an empty library', () => {
  const root = library();
  run(root, 'init');
  const proc = run(root, 'list');
  assert.equal(proc.status, 0);
  assert.match(proc.stdout, /no reports yet/);
});

test('pdf requires a target', () => {
  const proc = run(library(), 'pdf');
  assert.notEqual(proc.status, 0);
  assert.match(proc.stderr, /usage: fieldpacket pdf/);
});

test('pdf reports a missing report', () => {
  const root = library();
  run(root, 'init');
  const proc = run(root, 'pdf', 'nope');
  assert.notEqual(proc.status, 0);
  assert.match(proc.stderr, /report HTML not found/);
});

test('doctor reports the environment', () => {
  const proc = run(library(), 'doctor');
  assert.equal(proc.status, 0, proc.stderr);
  for (const label of ['library root:', 'node:', 'chrome:', 'puppeteer-core:']) {
    assert.ok(proc.stdout.includes(label), `expected ${label}`);
  }
});
