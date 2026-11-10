import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Workflow scripts are executed by the Workflow runtime, not by Node directly:
 * they use top-level `return` and top-level `await`, so they are neither ESM
 * nor CommonJS and `node --check` cannot validate them. Compile them the way
 * the runtime does — as an async function body with the runtime globals
 * injected — which checks syntax and lets us exercise the contract.
 */
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<unknown>;

type Harness = {
  run: (args: unknown) => Promise<any>;
  logs: string[];
  phases: string[];
  prompts: { prompt: string; opts: Record<string, unknown> }[];
};

function load(name: string): Harness {
  const source = readFileSync(join(REPO, 'workflows', name), 'utf8').replace(/^export const meta/m, 'const meta');
  const logs: string[] = [];
  const phases: string[] = [];
  const prompts: { prompt: string; opts: Record<string, unknown> }[] = [];
  const body = new AsyncFunction('args', 'log', 'phase', 'agent', source);
  return {
    logs,
    phases,
    prompts,
    run: (args: unknown) =>
      body(
        args,
        (m: string) => logs.push(m),
        (p: string) => phases.push(p),
        async (prompt: string, opts: Record<string, unknown> = {}) => {
          prompts.push({ prompt, opts });
          return `stub:${opts.label ?? ''}`;
        },
      ) as Promise<any>,
  };
}

for (const name of ['publish-report.js', 'report-to-pdf.js']) {
  test(`${name} declares workflow metadata`, () => {
    const source = readFileSync(join(REPO, 'workflows', name), 'utf8');
    assert.match(source, /^export const meta = \{/m, 'must start with an exported meta literal');
    assert.match(source, /name: '[a-z-]+'/, 'meta.name must be a kebab-case literal');
    assert.match(source, /description:/);
    assert.match(source, /phases: \[/);
  });

  test(`${name} compiles as a workflow body`, () => {
    assert.doesNotThrow(() => load(name));
  });
}

test('publish-report refuses to run without a source markdown path', async () => {
  const wf = load('publish-report.js');
  const result = await wf.run({});
  assert.deepEqual(result, { error: 'missing args.srcMd' });
  assert.ok(wf.logs.some((l) => l.includes('requires args.srcMd')));
  assert.equal(wf.prompts.length, 0, 'must not spawn agents without a source');
});

test('publish-report runs build, polish, and publish against the library paths', async () => {
  const wf = load('publish-report.js');
  const result = await wf.run({
    srcMd: '/tmp/report.md',
    slug: 'Carbon Steel Pans!',
    title: 'Carbon Steel Pans',
    root: '/tmp/library',
    fieldpacketDir: '/tmp/fieldpacket',
  });

  assert.equal(result.slug, 'carbon-steel-pans', 'slug is normalized');
  assert.equal(result.html, '/tmp/library/reports/carbon-steel-pans.html');
  assert.equal(result.meta, '/tmp/library/meta/carbon-steel-pans.json');
  assert.deepEqual(wf.phases, ['Build', 'Polish', 'Publish']);
  assert.equal(wf.prompts.length, 3);

  const [build, polish, publish] = wf.prompts;
  // The build pass writes body markup to the house template, not a bespoke design.
  assert.match(build!.prompt, /\/tmp\/fieldpacket\/templates\/packet\.html/);
  assert.match(build!.prompt, /\/tmp\/fieldpacket\/templates\/packet\.css/);
  assert.match(build!.prompt, /\/tmp\/fieldpacket\/docs\/visual-standard\.md/);
  assert.match(build!.prompt, /cp \/tmp\/fieldpacket\/templates\/packet\.html \/tmp\/library\/reports\/carbon-steel-pans\.html/);
  // The house files are stamped by the CLI, verbatim, never typed.
  assert.match(build!.prompt, /FIELDPACKET_ROOT=\/tmp\/library \/tmp\/fieldpacket\/bin\/fieldpacket stamp carbon-steel-pans/);
  assert.match(build!.prompt, /VERBATIM/);
  assert.match(build!.prompt, /fieldpacket:house-css/);
  assert.match(build!.prompt, /fieldpacket:house-js/);
  // Citations follow the audit trail; content is never bent to fit.
  assert.match(build!.prompt, /NEVER edit, add or remove a link, a source or a sentence to force a match/);
  assert.match(build!.prompt, /Keep the report's own source counts/);
  assert.match(build!.prompt, /EXACTLY ONE span\.verdict-stamp/);
  assert.match(build!.prompt, /data-label/);
  assert.match(build!.prompt, /preserve 100% of the report's substance/i);
  assert.match(build!.prompt, /\/tmp\/report\.md/);
  // The meta sidecar contract is unchanged.
  assert.match(build!.prompt, /"slug":"carbon-steel-pans","title":"Carbon Steel Pans","subtitle":"","date":/);
  assert.match(build!.prompt, /"method":"publish-report workflow"/);
  // Polish is adversarial, edits in place, and restamps.
  assert.match(polish!.prompt, /adversarially critique and FIX IT IN PLACE/);
  assert.match(polish!.prompt, /360\/414\/768px/);
  assert.match(polish!.prompt, /fieldpacket stamp carbon-steel-pans/);
  assert.match(polish!.prompt, /Never edit between the fieldpacket:house-css or fieldpacket:house-js markers/);
  // Publish rebuilds the index and verifies through the CLI.
  assert.match(publish!.prompt, /fieldpacket index/);
  assert.match(publish!.prompt, /fieldpacket verify carbon-steel-pans/);
  assert.doesNotMatch(publish!.prompt, /python3/);
});

test('publish-report carries no trace of the retired look or of a hosting site', async () => {
  const wf = load('publish-report.js');
  await wf.run({ srcMd: '/tmp/report.md', slug: 'x' });
  for (const { prompt } of wf.prompts) {
    for (const marker of ['Bricolage', 'Newsreader', 'Space Mono', 'brass', 'kraft', 'perforat', 'job ticket', 'Job Ticket', 'barn star', 'fieldpacket.dev']) {
      assert.ok(!prompt.includes(marker), `prompt must not mention ${marker}`);
    }
  }
});

test('report-to-pdf refuses to run without a slug', async () => {
  const wf = load('report-to-pdf.js');
  const result = await wf.run({});
  assert.deepEqual(result, { error: 'missing args.slug' });
  assert.equal(wf.prompts.length, 0);
});

test('report-to-pdf renders through the CLI with the requested width', async () => {
  const wf = load('report-to-pdf.js');
  const result = await wf.run({ slug: 'carbon-steel-pans', width: 1200, root: '/tmp/library' });
  assert.equal(result.slug, 'carbon-steel-pans');
  assert.equal(wf.prompts.length, 1);
  assert.match(wf.prompts[0]!.prompt, /fieldpacket pdf "carbon-steel-pans" 1200/);
  assert.match(wf.prompts[0]!.prompt, /FIELDPACKET_ROOT=\/tmp\/library/);
});

test('no workflow references personal infrastructure', () => {
  for (const name of ['publish-report.js', 'report-to-pdf.js']) {
    const source = readFileSync(join(REPO, 'workflows', name), 'utf8');
    for (const marker of ['/Users/', 'reports.lab', 'api.lab', 'orchy', 'ntfy', 'iCloud']) {
      assert.ok(!source.includes(marker), `${name} must not reference ${marker}`);
    }
  }
});
