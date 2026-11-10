import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);

/** Chrome/Chromium locations across macOS, Linux, and Windows. */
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
].filter((candidate): candidate is string => Boolean(candidate));

export function findChrome(): string | undefined {
  return CHROME_CANDIDATES.find((candidate) => {
    try {
      return existsSync(candidate);
    } catch {
      return false;
    }
  });
}

/** puppeteer-core is optional and resolved at call time, never bundled. */
function loadPuppeteer(): any {
  try {
    return require('puppeteer-core');
  } catch {
    throw new Error(
      'puppeteer-core not found. Install it once, for example:\n' +
        '  npm install -g puppeteer-core\n' +
        'PDF export is the only feature that needs it.',
    );
  }
}

export type PdfOptions = {
  /** Render width in CSS pixels. Under 1000 gives the clean single-column layout. */
  width?: number;
};

export type PdfResult = { pdfPath: string; width: number; height: number };

/**
 * Render a report HTML file to a faithful "as it looks" PDF: screen media,
 * backgrounds on, scroll-reveal content forced visible, one continuous page.
 */
export async function renderPdf(
  htmlPath: string,
  pdfPath: string,
  options: PdfOptions = {},
): Promise<PdfResult> {
  const width = options.width ?? 900;
  const input = resolve(htmlPath);
  if (!existsSync(input)) throw new Error(`report HTML not found: ${input}`);
  const output = resolve(pdfPath);
  mkdirSync(dirname(output), { recursive: true });

  const chrome = findChrome();
  if (!chrome) {
    throw new Error('no Chrome/Chromium found. Set FIELDPACKET_CHROME=/path/to/chrome');
  }

  const puppeteer = loadPuppeteer();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb'],
  });

  try {
    const page = await browser.newPage();
    // reduced-motion BEFORE load so JS scroll-reveals short-circuit to visible
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setViewport({ width, height: 1200, deviceScaleFactor: 2 });
    await page.goto(`file://${input}`, { waitUntil: 'networkidle0', timeout: 60000 });

    // ensure webfonts are loaded before measuring/printing
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });

    // keep the on-screen look (colors, grounds, rules), not the print stylesheet
    await page.emulateMediaType('screen');

    // sweep-scroll to trigger IntersectionObserver reveals, then force-show
    // anything still hidden (belt and suspenders), and return to top.
    await page.evaluate(async () => {
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const step = Math.max(400, Math.floor(window.innerHeight * 0.8));
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await sleep(40);
      }
      window.scrollTo(0, 0);
      await sleep(150);
      // A PDF is one tall static page. Fall back to the no-script layout, so
      // the contents list is in the flow and script-only controls are gone,
      // and unpin sticky chrome, which would otherwise be painted over the
      // content wherever the page break logic happens to leave it.
      document.documentElement.classList.remove('js');
      document.querySelectorAll('#toc [aria-current]').forEach((el) => el.removeAttribute('aria-current'));
      document.querySelectorAll('*').forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.position === 'sticky') (el as HTMLElement).style.setProperty('position', 'static', 'important');
        // Only what a reveal left hidden: a deliberate transform on a visible
        // element (the rotated verdict stamp) stays as designed.
        if (parseFloat(cs.opacity) < 0.99) {
          (el as HTMLElement).style.setProperty('opacity', '1', 'important');
          (el as HTMLElement).style.setProperty('transform', 'none', 'important');
          (el as HTMLElement).style.setProperty('filter', 'none', 'important');
        }
      });
      await sleep(100);
    });

    // measure full content height for a single continuous page
    const height: number = await page.evaluate(() => {
      const b = document.body;
      const e = document.documentElement;
      return Math.ceil(Math.max(b.scrollHeight, e.scrollHeight, b.offsetHeight, e.offsetHeight));
    });

    await page.pdf({
      path: output,
      printBackground: true,
      width: `${width}px`,
      height: `${height}px`,
      pageRanges: '1',
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });

    return { pdfPath: output, width, height };
  } finally {
    await browser.close();
  }
}
