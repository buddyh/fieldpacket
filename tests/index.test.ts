import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildIndex, normTags, searchBlob, escapeHtml, type ReportMeta } from '../src/index.ts';

function library(): string {
  const root = mkdtempSync(join(tmpdir(), 'fieldpacket-index-'));
  mkdirSync(join(root, 'reports'), { recursive: true });
  mkdirSync(join(root, 'meta'), { recursive: true });
  return root;
}

function publish(root: string, slug: string, meta: Partial<ReportMeta> = {}): void {
  writeFileSync(join(root, 'reports', `${slug}.html`), `<!doctype html><html><body>${slug}</body></html>`);
  writeFileSync(
    join(root, 'meta', `${slug}.json`),
    JSON.stringify({
      slug,
      title: meta.title ?? slug,
      subtitle: meta.subtitle ?? '',
      date: meta.date ?? '2026-01-01',
      tags: meta.tags ?? ['research'],
      summary: meta.summary ?? 'A summary.',
      sources: meta.sources ?? 10,
      method: meta.method ?? 'publish-report workflow',
    }),
  );
}

function build(root: string, opts: Record<string, unknown> = {}) {
  const result = buildIndex({ root, log: () => {}, ...opts });
  return { html: readFileSync(result.indexPath, 'utf8'), result };
}

test('renders an empty state when the library has no reports', () => {
  const { html, result } = build(library());
  assert.equal(result.reports.length, 0);
  assert.match(html, /No reports yet/);
  assert.match(html, /publish-report/);
});

test('renders a register row for a published report', () => {
  const root = library();
  publish(root, 'alpha', { title: 'Alpha Report', summary: 'Deep look.' });
  const { html, result } = build(root);
  assert.equal(result.reports.length, 1);
  assert.match(html, /Alpha Report/);
  assert.match(html, /href="reports\/alpha\.html"/);
  assert.match(html, /Deep look\./);
});

test('orders reports newest first', () => {
  const root = library();
  publish(root, 'old', { date: '2026-01-05' });
  publish(root, 'new', { date: '2026-06-20' });
  publish(root, 'mid', { date: '2026-03-14' });
  const { html } = build(root);
  const order = [...html.matchAll(/href="reports\/([a-z-]+)\.html"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['new', 'mid', 'old']);
});

test('skips metadata with no rendered report', () => {
  const root = library();
  publish(root, 'real');
  writeFileSync(join(root, 'meta', 'ghost.json'), JSON.stringify({ slug: 'ghost', title: 'Ghost' }));
  const skips: string[] = [];
  const result = buildIndex({ root, log: (m) => skips.push(m) });
  assert.equal(result.reports.length, 1);
  assert.ok(skips.some((s) => s.includes('skip ghost')));
  assert.doesNotMatch(readFileSync(result.indexPath, 'utf8'), /Ghost/);
});

test('tolerates an invalid sidecar', () => {
  const root = library();
  publish(root, 'good');
  writeFileSync(join(root, 'meta', 'broken.json'), '{not json');
  const skips: string[] = [];
  const result = buildIndex({ root, log: (m) => skips.push(m) });
  assert.equal(result.reports.length, 1);
  assert.ok(skips.some((s) => s.includes('skip broken.json')));
});

test('de-duplicates tags case-insensitively, preserving first-seen order', () => {
  assert.deepEqual(normTags({ slug: 'x', tags: ['Guide', 'guide ', '  guide', 'Buying'] }), ['Guide', 'Buying']);
  assert.deepEqual(normTags({ slug: 'x', tags: [] }), []);
});

test('renders each duplicate tag only once', () => {
  const root = library();
  publish(root, 'dupe', { tags: ['Guide', 'guide ', 'guide', 'Buying'] });
  const { html } = build(root);
  assert.equal([...html.matchAll(/data-tag="guide"/g)].length, 1);
  assert.match(html, /data-tags="guide,buying"/);
});

test('counts tags across reports, most frequent first', () => {
  const root = library();
  publish(root, 'one', { tags: ['espresso', 'guide'] });
  publish(root, 'two', { tags: ['espresso', 'brief'] });
  const { html } = build(root);
  const match = html.match(/data-tag="espresso"[^>]*>espresso\s*<span class="tag-count">(\d+)<\/span>/);
  assert.ok(match, 'espresso chip with a count should render');
  assert.equal(match[1], '2');
  const chips = [...html.matchAll(/class="tag-chip" data-tag="([a-z]+)"/g)].map((m) => m[1]);
  assert.equal(chips[0], 'espresso');
});

test('search blob covers the metadata fields', () => {
  const blob = searchBlob(
    { slug: 's', title: 'Espresso Machines', subtitle: 'Sub line', summary: 'Body.', method: 'wf', date: '2026-04-02' },
    ['coffee'],
  );
  for (const needle of ['espresso machines', 'sub line', 'body.', 'wf', '2026-04-02', 'coffee']) {
    assert.ok(blob.includes(needle), `expected ${needle}`);
  }
});

test('escapes html in metadata', () => {
  const root = library();
  publish(root, 'xss', { title: '<script>alert(1)</script>', summary: '" onload="x' });
  const { html } = build(root);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.equal(escapeHtml(`<&">'`), '&lt;&amp;&quot;&gt;&#x27;');
});

test('renders the browse controls', () => {
  const root = library();
  publish(root, 'alpha');
  const { html } = build(root);
  for (const needle of [
    'data-view-set="full"',
    'data-view-set="compact"',
    'data-view-set="list"',
    'id="report-search"',
    'data-result-count',
    'data-no-results',
    'data-tag-all',
  ]) {
    assert.ok(html.includes(needle), `expected ${needle}`);
  }
});

test('applies the house palette and fonts', () => {
  const root = library();
  publish(root, 'alpha');
  const { html } = build(root);
  for (const token of ['--bond:#F6F8F1', '--ledger:#DDE8D5', '--ink:#15211B', '--red:#B3312A', '--mark:#F2E164']) {
    assert.ok(html.includes(token), `expected ${token}`);
  }
  for (const font of ['Literata', 'Sofia+Sans+Semi+Condensed', 'DM+Mono']) {
    assert.ok(html.includes(font), `expected ${font}`);
  }
  for (const retired of ['Bricolage', 'Newsreader', 'Space+Mono', '--brass', '--paper']) {
    assert.ok(!html.includes(retired), `must not include ${retired}`);
  }
});

test('keeps raw colors inside the token block', () => {
  const root = library();
  publish(root, 'alpha');
  const { html } = build(root);
  const css = (html.split('<style>')[1] as string).split('</style>')[0] as string;
  const afterTokens = css.slice(css.indexOf('}') + 1);
  assert.doesNotMatch(afterTokens, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(afterTokens, /\brgba?\(/);
});

test('each report is linked exactly once and its row shows the sidecar facts', () => {
  const root = library();
  publish(root, 'alpha', { title: 'Alpha', subtitle: 'The sub', date: '2026-02-03', tags: ['one', 'two'], sources: 42 });
  const { html } = build(root);
  assert.equal([...html.matchAll(/href="reports\/alpha\.html"/g)].length, 1);
  assert.match(html, /<time datetime="2026-02-03">2026-02-03<\/time>/);
  assert.match(html, /<p class="entry-sub">The sub<\/p>/);
  assert.match(html, /<dt>Sources<\/dt><dd>42<\/dd>/);
  assert.match(html, /<dt>Method<\/dt><dd>publish-report workflow<\/dd>/);
  assert.match(html, /<li class="tag">one<\/li><li class="tag">two<\/li>/);
});

test('makes no external request besides the fonts, and does not print the library path', () => {
  const root = library();
  publish(root, 'alpha');
  const { html } = build(root);
  assert.doesNotMatch(html, /<script[^>]+src=/);
  assert.equal([...html.matchAll(/<link[^>]+rel="stylesheet"/g)].length, 1);
  assert.match(html, /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]+" rel="stylesheet">/);
  assert.ok(!html.includes(root), 'the local library path stays out of the page');
});

test('masthead copy is configurable', () => {
  const root = library();
  publish(root, 'alpha');
  const { html } = build(root, { title: 'Field Notes', tagline: 'Everything I looked into.' });
  assert.match(html, /<title>Field Notes<\/title>/);
  assert.match(html, /Everything I looked into\./);
});

test('output is deterministic', () => {
  const root = library();
  publish(root, 'alpha');
  assert.equal(build(root).html, build(root).html);
});

test('leaves no unrendered template placeholders', () => {
  const root = library();
  publish(root, 'alpha');
  const { html } = build(root);
  const head = html.split('<style>')[0] as string;
  assert.doesNotMatch(head, /\$\{/);
  assert.doesNotMatch(head, /undefined/);
});
