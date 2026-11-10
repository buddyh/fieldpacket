import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The Field Book house template: one stylesheet and one script that every
 * packet carries inline, byte for byte. The canonical copies live in
 * `templates/` next to this source tree, so the CLI finds them wherever the
 * checkout is.
 */
export const TEMPLATE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'templates');

export type House = { css: string; js: string };
export type HousePart = keyof House;

export function loadHouse(dir: string = TEMPLATE_DIR): House {
  return {
    css: readFileSync(join(dir, 'packet.css'), 'utf8').trim(),
    js: readFileSync(join(dir, 'packet.js'), 'utf8').trim(),
  };
}

/** A house block runs from its opening marker comment to its closing one. */
const BLOCK: Record<HousePart, RegExp> = {
  css: /\/\* fieldpacket:house-css\b[\s\S]*?\/\* \/fieldpacket:house-css \*\//,
  js: /\/\* fieldpacket:house-js\b[\s\S]*?\/\* \/fieldpacket:house-js \*\//,
};

const PART_NAME: Record<HousePart, string> = { css: 'house stylesheet', js: 'house script' };

export function houseBlock(html: string, part: HousePart): string | undefined {
  return html.match(BLOCK[part])?.[0];
}

export type StampResult = { html: string; changed: boolean; missing: HousePart[] };

/** Replace each house block in a packet with the canonical file, verbatim. */
export function stampPacket(html: string, house: House = loadHouse()): StampResult {
  const missing: HousePart[] = [];
  let out = html;
  for (const part of ['css', 'js'] as const) {
    if (!BLOCK[part].test(out)) {
      missing.push(part);
      continue;
    }
    // A replacer function, so `$` in the source is never read as a pattern.
    out = out.replace(BLOCK[part], () => house[part]);
  }
  return { html: out, changed: out !== html, missing };
}

export type Check = { ok: boolean; message: string };

const LANDMARKS: [string, RegExp][] = [
  ['front matter (header.front)', /<header\b[^>]*\bclass="[^"]*\bfront\b/],
  ['contents (nav#toc)', /<nav\b[^>]*\bid="toc"/],
  ['report body (main#main)', /<main\b[^>]*\bid="main"/],
  ['audit trail (section#sources)', /<section\b[^>]*\bid="sources"/],
  ['end note (.endnote)', /\bclass="[^"]*\bendnote\b/],
];

const FONT_HOSTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com(\/|$)/;
const LOADING_RELS = /\b(stylesheet|preload|modulepreload|prefetch|preconnect|dns-prefetch|icon|manifest)\b/i;

function attr(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? (match[2] ?? match[3] ?? match[4]) : undefined;
}

/** Everything a packet would fetch besides the Google Fonts stylesheet. */
export function externalRequests(html: string): string[] {
  const found: string[] = [];
  for (const tag of html.match(/<script\b[^>]*>/gi) || []) {
    const src = attr(tag, 'src');
    if (src !== undefined) found.push(`script src=${src}`);
  }
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const href = attr(tag, 'href') || '';
    if (LOADING_RELS.test(attr(tag, 'rel') || '') && !FONT_HOSTS.test(href)) found.push(`link href=${href}`);
  }
  for (const tag of html.match(/<(img|iframe|video|audio|source|embed|object)\b[^>]*>/gi) || []) {
    const src = attr(tag, 'src') ?? attr(tag, 'data');
    if (src !== undefined && !/^data:/i.test(src)) found.push(`${tag.slice(1).split(/[\s>]/)[0]} src=${src}`);
  }
  for (const style of html.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || []) {
    if (/@import\b/i.test(style)) found.push('@import in a style block');
    for (const match of style.matchAll(/url\(\s*["']?([^"')\s]+)/gi)) {
      const target = match[1] as string;
      if (!/^(data:|#)/i.test(target)) found.push(`css url(${target})`);
    }
  }
  return found;
}

/**
 * Check one packet against the Field Book contract: the house files are
 * inlined and current, the body landmarks exist, and nothing external is
 * requested except the fonts. Deliberately not a markup linter.
 */
export function checkPacket(html: string, house: House = loadHouse(), fix = 'fieldpacket stamp'): Check[] {
  const checks: Check[] = [];
  for (const part of ['css', 'js'] as const) {
    const block = houseBlock(html, part);
    const name = PART_NAME[part];
    if (block === undefined) {
      checks.push({ ok: false, message: `no ${name} — not a Field Book packet (start from templates/packet.html)` });
    } else if (block !== house[part]) {
      checks.push({ ok: false, message: `${name} differs from templates/packet.${part} — run: ${fix}` });
    } else {
      checks.push({ ok: true, message: `${name} inlined verbatim` });
    }
  }

  const absent = LANDMARKS.filter(([, pattern]) => !pattern.test(html)).map(([name]) => name);
  checks.push(
    absent.length
      ? { ok: false, message: `body contract: missing ${absent.join(', ')}` }
      : { ok: true, message: 'body contract: front matter, contents, body, audit trail, end note' },
  );

  const external = externalRequests(html);
  checks.push(
    external.length
      ? { ok: false, message: `external requests besides Google Fonts: ${external.join('; ')}` }
      : { ok: true, message: 'self-contained (only Google Fonts is requested)' },
  );
  return checks;
}
