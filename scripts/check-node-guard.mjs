#!/usr/bin/env node
// Verify the CLI launcher refuses old Node with a clear message rather than a
// cryptic loader stack trace. Node < 24 cannot parse the TypeScript sources at
// all, so this guard is the only thing standing between an old-Node user and a
// confusing error.
//
// The launcher's version check runs before it imports anything, so patching the
// detected major to 18 exercises the guard without needing an old Node.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LAUNCHER = 'bin/fieldpacket';
const NEEDLE = "Number(process.versions.node.split('.')[0])";

const source = readFileSync(LAUNCHER, 'utf8');
if (!source.includes(NEEDLE)) {
  console.error(`FAIL: ${LAUNCHER} no longer contains the expected version check.`);
  process.exit(1);
}

const patchedPath = join(tmpdir(), 'fieldpacket-guard-check.mjs');
writeFileSync(patchedPath, source.replace(NEEDLE, '18'));

try {
  execFileSync(process.execPath, [patchedPath], { stdio: 'pipe' });
  console.error('FAIL: launcher did not refuse an unsupported Node version.');
  process.exit(1);
} catch (error) {
  const stderr = String(error.stderr ?? '');
  if (!stderr.includes('requires Node.js 24+')) {
    console.error(`FAIL: unexpected error from the launcher:\n${stderr}`);
    process.exit(1);
  }
  console.log('ok   launcher refuses Node < 24 with a clear message');
} finally {
  rmSync(patchedPath, { force: true });
}
