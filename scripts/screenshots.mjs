#!/usr/bin/env node
// Regenerate the README preview images from the real example reports.
//
//   node scripts/screenshots.mjs
//
// Builds a throwaway library from examples/library, renders it with the real
// index builder, then screenshots it with the system Chrome. Requires
// puppeteer-core and Chrome (same optional deps as `fieldpacket pdf`).
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex } from '../src/index.ts';
import { findChrome } from '../src/pdf.ts';

const require = createRequire(import.meta.url);
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(REPO, 'docs', 'images');

const SHOTS = [
  {
    name: 'library.png',
    path: '/index.html',
    width: 1280,
    height: 1100,
    label: 'the library index: search, tag chips, density toggle',
  },
  {
    name: 'report.png',
    path: '/reports/carbon-steel-pans.html',
    width: 1280,
    height: 1180,
    label: 'a published field packet: stamped hero, KPI grid, ticket metadata',
  },
  {
    name: 'report-detail.png',
    path: '/reports/carbon-steel-pans.html',
    width: 1280,
    height: 1000,
    scrollTo: 0.42,
    label: 'decision components and comparison matrices further down the report',
  },
  {
    name: 'report-mobile.png',
    path: '/reports/carbon-steel-pans.html',
    width: 390,
    height: 1000,
    label: 'the same report at 390px — tables stay usable',
  },
];

async function main() {
  const chrome = findChrome();
  if (!chrome) throw new Error('no Chrome/Chromium found. Set FIELDPACKET_CHROME=/path/to/chrome');
  let puppeteer;
  try {
    puppeteer = require('puppeteer-core');
  } catch {
    throw new Error('puppeteer-core is required: npm install -g puppeteer-core');
  }

  // Build a real library from the committed examples.
  const root = mkdtempSync(join(tmpdir(), 'fieldpacket-shots-'));
  cpSync(join(REPO, 'examples', 'library'), root, { recursive: true });
  const { reports } = buildIndex({ root, log: () => {} });
  console.log(`built preview library with ${reports.length} report(s)`);

  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb', '--hide-scrollbars'],
  });

  try {
    for (const shot of SHOTS) {
      const page = await browser.newPage();
      // Reduced motion before load so scroll-reveal content is visible.
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.setViewport({ width: shot.width, height: shot.height, deviceScaleFactor: 2 });
      await page.goto(`file://${join(root, shot.path)}`, { waitUntil: 'networkidle0', timeout: 60000 });
      await page.evaluate(async () => {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
      });
      if (shot.scrollTo) {
        await page.evaluate((frac) => {
          window.scrollTo(0, document.body.scrollHeight * frac);
        }, shot.scrollTo);
        await new Promise((r) => setTimeout(r, 400));
      }
      // Force-reveal anything still hidden by reveal CSS.
      await page.evaluate(() => {
        document.querySelectorAll('*').forEach((el) => {
          const cs = getComputedStyle(el);
          if (parseFloat(cs.opacity) < 0.99 || (cs.transform && cs.transform !== 'none')) {
            el.style.setProperty('opacity', '1', 'important');
            el.style.setProperty('transform', 'none', 'important');
          }
        });
      });
      const file = join(OUT, shot.name);
      await page.screenshot({ path: file });
      await page.close();
      console.log(`  ${shot.name.padEnd(20)} ${shot.width}x${shot.height}  ${shot.label}`);
    }
  } finally {
    await browser.close();
    rmSync(root, { recursive: true, force: true });
  }
  console.log(`\nwrote ${SHOTS.length} image(s) to docs/images/`);
}

main().catch((error) => {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
