import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkPacket, externalRequests, houseBlock, loadHouse, stampPacket, TEMPLATE_DIR } from '../src/packet.ts';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const house = loadHouse();
const skeleton = readFileSync(join(TEMPLATE_DIR, 'packet.html'), 'utf8');
const stamped = stampPacket(skeleton, house).html;

test('the house template ships with the checkout', () => {
  assert.equal(TEMPLATE_DIR, join(REPO, 'templates'));
  for (const name of ['packet.css', 'packet.js', 'packet.html']) {
    assert.ok(existsSync(join(TEMPLATE_DIR, name)), `expected templates/${name}`);
  }
});

test('each house file is one marker-delimited block', () => {
  assert.match(house.css, /^\/\* fieldpacket:house-css\b/);
  assert.match(house.css, /\/\* \/fieldpacket:house-css \*\/$/);
  assert.match(house.js, /^\/\* fieldpacket:house-js\b/);
  assert.match(house.js, /\/\* \/fieldpacket:house-js \*\/$/);
  // Inlined into <style> and <script>, so neither may close its own element.
  assert.doesNotMatch(house.css, /<\/style/i);
  assert.doesNotMatch(house.js, /<\/script/i);
});

test('the house stylesheet keeps raw colors inside the token block', () => {
  const afterTokens = house.css.slice(house.css.indexOf('\n}\n'));
  assert.doesNotMatch(afterTokens, /#[0-9a-fA-F]{3,8}\b/, 'hex color outside :root');
  assert.doesNotMatch(afterTokens, /\brgba?\(/, 'rgb() color outside :root');
  for (const token of ['--bond:#F6F8F1', '--sheet:#FCFDFA', '--ledger:#DDE8D5', '--pine:#1C2F26', '--red:#B3312A', '--mark:#F2E164']) {
    assert.ok(house.css.includes(token), `expected ${token}`);
  }
  for (const face of ['"Literata"', '"Sofia Sans Semi Condensed"', '"DM Mono"']) {
    assert.ok(house.css.includes(face), `expected ${face}`);
  }
});

test('the house files carry nothing from a hosting site', () => {
  for (const [name, source] of Object.entries({ ...house, html: skeleton })) {
    for (const marker of ['fieldpacket.dev', 'googletagmanager', 'analytics', 'fp-slip', 'fp-revlog', 'secbar', 'canonical', '/Users/']) {
      assert.ok(!source.includes(marker), `templates/packet.${name} must not reference ${marker}`);
    }
  }
});

test('the house files avoid the retired kraft look', () => {
  for (const marker of ['Bricolage', 'Newsreader', 'Space Mono', '--brass', '--paper', 'perforat']) {
    assert.ok(!house.css.includes(marker), `packet.css must not reference ${marker}`);
  }
});

test('stamping inlines both house files verbatim and is idempotent', () => {
  const first = stampPacket(skeleton, house);
  assert.equal(first.changed, true);
  assert.deepEqual(first.missing, []);
  assert.equal(houseBlock(first.html, 'css'), house.css);
  assert.equal(houseBlock(first.html, 'js'), house.js);
  const second = stampPacket(first.html, house);
  assert.equal(second.changed, false);
  assert.equal(second.html, first.html);
});

test('stamping replaces a drifted block and leaves the rest of the packet alone', () => {
  const drifted = stamped.replace('--red:#B3312A', '--red:#000000').replace('</style>', '.report-only{color:var(--red)}\n</style>');
  const fixed = stampPacket(drifted, house).html;
  assert.equal(houseBlock(fixed, 'css'), house.css);
  assert.ok(fixed.includes('.report-only{color:var(--red)}'), 'report-specific CSS after the house block survives');
});

test('stamping reports a packet with no marker pair', () => {
  const result = stampPacket('<!doctype html><html><head><style></style></head><body></body></html>', house);
  assert.deepEqual(result.missing, ['css', 'js']);
  assert.equal(result.changed, false);
});

test('the stamped skeleton meets the contract', () => {
  const checks = checkPacket(stamped, house);
  assert.deepEqual(checks.filter((c) => !c.ok), []);
  assert.equal(checks.length, 4);
});

test('the check fails a packet without the house files', () => {
  const failed = checkPacket('<!doctype html><html><body><main>hi</main></body></html>', house).filter((c) => !c.ok);
  assert.ok(failed.some((c) => /no house stylesheet/.test(c.message)));
  assert.ok(failed.some((c) => /no house script/.test(c.message)));
  assert.ok(failed.some((c) => /body contract: missing/.test(c.message)));
});

test('the check fails a drifted house stylesheet and names the fix', () => {
  const drifted = stamped.replace('--red:#B3312A', '--red:#000000');
  const failed = checkPacket(drifted, house, 'fieldpacket stamp alpha').filter((c) => !c.ok);
  assert.equal(failed.length, 1);
  assert.match(failed[0]!.message, /house stylesheet differs .* run: fieldpacket stamp alpha/);
});

test('the check names a missing landmark', () => {
  const broken = stamped.replace('id="sources"', 'id="refs"');
  const failed = checkPacket(broken, house).filter((c) => !c.ok);
  assert.equal(failed.length, 1);
  assert.match(failed[0]!.message, /audit trail/);
});

test('only the Google Fonts stylesheet may be requested', () => {
  assert.deepEqual(externalRequests(stamped), []);
  const cases: [string, RegExp][] = [
    ['<script src="https://cdn.example/x.js"></script>', /script src/],
    ['<script src="/assets/chat.js" defer></script>', /script src/],
    ['<link rel="stylesheet" href="/css/packet.css">', /link href/],
    ['<link rel="icon" href="/favicon.svg">', /link href/],
    ['<img src="https://example.com/a.png" alt="">', /img src/],
    ['<iframe src="https://example.com/"></iframe>', /iframe src/],
    ['<style>@import url("https://example.com/a.css");</style>', /@import/],
    ['<style>.x{background:url(https://example.com/a.png)}</style>', /css url/],
  ];
  for (const [snippet, expected] of cases) {
    const found = externalRequests(stamped.replace('</body>', `${snippet}</body>`));
    assert.ok(found.some((f) => expected.test(f)), `expected ${snippet} to be flagged`);
  }
  // Links out of the report, data: images and inline scripts are not requests.
  const fine = '<a href="https://example.com/">x</a><img src="data:image/png;base64,AAAA" alt=""><script>var a=1</script>';
  assert.deepEqual(externalRequests(stamped.replace('</body>', `${fine}</body>`)), []);
});

test('the committed example packets are stamped and meet the contract', () => {
  for (const path of [
    'examples/carbon-steel-pans/report.html',
    'examples/library/reports/carbon-steel-pans.html',
    'examples/library/reports/agent-web-design.html',
  ]) {
    const failed = checkPacket(readFileSync(join(REPO, path), 'utf8'), house).filter((c) => !c.ok);
    assert.deepEqual(failed, [], `${path} — run: fieldpacket stamp ${path}`);
  }
});
