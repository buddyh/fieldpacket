#!/usr/bin/env node
// to_pdf.js — render a report HTML to a faithful "as it looks" PDF.
// Drives the system Chrome/Chromium through puppeteer-core using screen media
// plus backgrounds, as a single continuous page (no awkward print breaks).
//
// Usage: node to_pdf.js <input.html> <output.pdf> [widthPx]
//
// Requires puppeteer-core (npm i -g puppeteer-core, or install it anywhere on
// NODE_PATH) and a local Chrome/Chromium. Override detection with
// FIELDPACKET_CHROME=/path/to/chrome.

const path = require('path');
const fs = require('fs');

function loadPuppeteer() {
  try {
    return require('puppeteer-core');
  } catch (err) {
    console.error(
      'ERROR: puppeteer-core not found.\n' +
        'Install it once, for example:\n' +
        '  npm install -g puppeteer-core\n' +
        'then re-run. Fieldpacket needs no other dependencies.'
    );
    process.exit(3);
  }
}

// Chrome/Chromium locations across macOS, Linux, and Windows.
const CHROME_CANDIDATES = [
  process.env.FIELDPACKET_CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch (err) {
      /* keep looking */
    }
  }
  return null;
}

async function main() {
  const [, , inPath, outPath, widthArg] = process.argv;
  if (!inPath || !outPath) {
    console.error('usage: node to_pdf.js <input.html> <output.pdf> [widthPx]');
    process.exit(2);
  }
  // Default 900px: report pages use a sidebar-TOC layout at >=1000px that
  // squeezes content into a narrow column; <1000px gives the clean
  // single-column layout that paginates well. Override via the 3rd arg.
  const width = parseInt(widthArg || '900', 10);
  const fileUrl = 'file://' + path.resolve(inPath);

  const puppeteer = loadPuppeteer();
  const chrome = findChrome();
  if (!chrome) {
    console.error(
      'ERROR: no Chrome/Chromium found. Set FIELDPACKET_CHROME=/path/to/chrome'
    );
    process.exit(4);
  }

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb'],
  });
  try {
    const page = await browser.newPage();
    // reduced-motion BEFORE load so JS scroll-reveals short-circuit to visible
    await page.emulateMediaFeatures([
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ]);
    await page.setViewport({ width, height: 1200, deviceScaleFactor: 2 });
    await page.goto(fileUrl, { waitUntil: 'networkidle0', timeout: 60000 });
    // ensure webfonts are loaded before measuring/printing
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });
    // keep the on-screen look (colors, shadows, kraft bg), not the print stylesheet
    await page.emulateMediaType('screen');
    // sweep-scroll to trigger any IntersectionObserver reveals, then force-show
    // anything still hidden (belt and suspenders), and return to top.
    await page.evaluate(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const step = Math.max(400, Math.floor(window.innerHeight * 0.8));
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await sleep(40);
      }
      window.scrollTo(0, 0);
      await sleep(150);
      // force-reveal any element left transparent/translated by reveal CSS/JS
      document.querySelectorAll('*').forEach((el) => {
        const cs = getComputedStyle(el);
        if (parseFloat(cs.opacity) < 0.99 || (cs.transform && cs.transform !== 'none')) {
          el.style.setProperty('opacity', '1', 'important');
          el.style.setProperty('transform', 'none', 'important');
          el.style.setProperty('filter', 'none', 'important');
        }
      });
      await sleep(100);
    });
    // measure full content height for a single continuous page
    const height = await page.evaluate(() => {
      const b = document.body, e = document.documentElement;
      return Math.ceil(Math.max(
        b.scrollHeight, e.scrollHeight, b.offsetHeight, e.offsetHeight
      ));
    });
    await page.pdf({
      path: outPath,
      printBackground: true,
      width: width + 'px',
      height: height + 'px',
      pageRanges: '1',
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    console.log('wrote ' + outPath + ' (' + width + 'x' + height + 'px, single page)');
  } finally {
    await browser.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
