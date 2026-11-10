import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';
import { buildIndex, libraryPaths, resolveRoot, type ReportMeta } from './index.ts';
import { checkPacket, houseBlock, stampPacket, TEMPLATE_DIR } from './packet.ts';
import { findChrome, renderPdf } from './pdf.ts';
import { serveLibrary } from './serve.ts';

const USAGE = `fieldpacket — operate a Fieldpacket report library.

Fieldpacket is agent-driven: your coding agent does the research and writes
each report's markup to the house template, using the skills and workflow in
this repo. This CLI is the deterministic half — it creates the library, inlines
the house stylesheet and script, rebuilds the index, serves it, renders PDFs,
and verifies the result.

  fieldpacket init             create the library root
  fieldpacket index            rebuild <root>/index.html from meta/*.json
  fieldpacket serve [port]     serve the library over HTTP (default 8110)
  fieldpacket list             list published reports, newest first
  fieldpacket stamp [slug]     inline the house CSS and JS into a report, verbatim
  fieldpacket verify [slug]    check the library, or one report, is well formed
  fieldpacket pdf <slug> [w]   render a faithful single-page PDF
  fieldpacket doctor           check the environment
  fieldpacket root             print the resolved library root

Environment:
  FIELDPACKET_ROOT     library root (default: ~/fieldpacket)
  FIELDPACKET_TITLE    masthead heading for the index
  FIELDPACKET_TAGLINE  masthead lede for the index
  FIELDPACKET_PDF_DIR  where PDFs are written (default: <root>/pdf)
  FIELDPACKET_CHROME   Chrome/Chromium binary for PDF export`;

class CliError extends Error {}

function readMeta(path: string): ReportMeta | undefined {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as ReportMeta;
  } catch {
    return undefined;
  }
}

function cmdInit(): void {
  const paths = libraryPaths();
  mkdirSync(paths.reports, { recursive: true });
  mkdirSync(paths.meta, { recursive: true });
  buildIndex({ log: () => {} });
  console.log(`library ready: ${paths.root}`);
  console.log('  reports/  rendered single-file HTML reports');
  console.log('  meta/     one JSON sidecar per report');
  console.log('  index.html  browsable library (rebuild with: fieldpacket index)');
}

function cmdIndex(): void {
  const paths = libraryPaths();
  if (!existsSync(paths.root)) {
    throw new CliError(`no library at ${paths.root} — run: fieldpacket init`);
  }
  const result = buildIndex();
  console.log(`wrote ${result.indexPath} with ${result.reports.length} report(s)`);
}

function cmdServe(args: string[]): void {
  const paths = libraryPaths();
  const port = Number(args[0] || 8110);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new CliError(`invalid port: ${args[0]}`);
  }
  const server = serveLibrary({ root: paths.root, port });
  server.on('listening', () => {
    console.log(`serving ${paths.root} at http://127.0.0.1:${port}  (Ctrl+C to stop)`);
  });
  server.on('error', (error: NodeJS.ErrnoException) => {
    const detail = error.code === 'EADDRINUSE' ? `port ${port} is already in use` : error.message;
    console.error(`ERROR: cannot serve: ${detail}`);
    process.exit(1);
  });
}

function cmdList(): void {
  const paths = libraryPaths();
  const rows: { date: string; slug: string; title: string; live: boolean }[] = [];
  if (existsSync(paths.meta)) {
    for (const name of readdirSync(paths.meta)) {
      if (!name.endsWith('.json')) continue;
      const meta = readMeta(join(paths.meta, name));
      if (!meta) continue;
      const slug = meta.slug || name.replace(/\.json$/, '');
      rows.push({
        date: meta.date || '',
        slug,
        title: meta.title || slug,
        live: existsSync(join(paths.reports, `${slug}.html`)),
      });
    }
  }
  if (rows.length === 0) {
    console.log('no reports yet');
    return;
  }
  rows.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  for (const row of rows) {
    console.log(`${row.date || '----------'}  ${row.live ? 'ok ' : 'MISSING'}  ${row.slug}  ${row.title}`);
  }
  console.log(`\n${rows.length} report(s)`);
}

function cmdVerify(args: string[]): void {
  const paths = libraryPaths();
  const slug = args[0];
  let failed = false;
  const ok = (m: string) => console.log(`ok   ${m}`);
  const fail = (m: string) => {
    console.log(`FAIL ${m}`);
    failed = true;
  };

  if (slug) {
    const html = join(paths.reports, `${slug}.html`);
    if (existsSync(html) && statSync(html).size > 0) ok(`reports/${slug}.html`);
    else fail(`missing or empty reports/${slug}.html`);

    const metaPath = join(paths.meta, `${slug}.json`);
    if (existsSync(metaPath) && statSync(metaPath).size > 0) {
      if (readMeta(metaPath)) ok(`meta/${slug}.json`);
      else fail(`meta/${slug}.json is not valid JSON`);
    } else {
      fail(`missing or empty meta/${slug}.json`);
    }

    if (existsSync(paths.index) && readFileSync(paths.index, 'utf8').includes(`reports/${slug}.html`)) {
      ok('listed in index.html');
    } else {
      fail('not listed in index.html — run: fieldpacket index');
    }

    if (existsSync(html)) {
      for (const check of checkPacket(readFileSync(html, 'utf8'), undefined, `fieldpacket stamp ${slug}`)) {
        (check.ok ? ok : fail)(check.message);
      }
    }
  } else {
    if (existsSync(paths.index)) ok('index.html present');
    else fail('no index.html — run: fieldpacket index');

    let orphan = false;
    if (existsSync(paths.meta)) {
      for (const name of readdirSync(paths.meta)) {
        if (!name.endsWith('.json')) continue;
        const s = basename(name, '.json');
        if (!existsSync(join(paths.reports, `${s}.html`))) {
          fail(`meta/${name} has no reports/${s}.html`);
          orphan = true;
        }
      }
    }
    if (!orphan) ok('every sidecar has a report');
  }

  if (failed) process.exit(1);
}

/** Inline the canonical house stylesheet and script into one report, or all. */
function cmdStamp(args: string[]): void {
  const paths = libraryPaths();
  const target = args[0];
  let files: string[];
  if (target) {
    const file = existsSync(target) && statSync(target).isFile() ? target : join(paths.reports, `${target}.html`);
    if (!existsSync(file)) throw new CliError(`report HTML not found: ${file}`);
    files = [file];
  } else {
    files = existsSync(paths.reports)
      ? readdirSync(paths.reports).filter((name) => name.endsWith('.html')).sort().map((name) => join(paths.reports, name))
      : [];
  }

  let failed = false;
  for (const file of files) {
    const before = readFileSync(file, 'utf8');
    // Without a slug, leave reports that predate the house template alone.
    if (!target && !houseBlock(before, 'css') && !houseBlock(before, 'js')) {
      console.log(`skip     ${basename(file)} (no house markers)`);
      continue;
    }
    const result = stampPacket(before);
    if (result.missing.length) {
      console.log(`FAIL     ${basename(file)}: no fieldpacket:house-${result.missing.join(' or fieldpacket:house-')} marker pair`);
      failed = true;
    }
    if (result.changed) writeFileSync(file, result.html);
    if (!result.missing.length) console.log(`${result.changed ? 'stamped ' : 'current '} ${basename(file)}`);
  }
  if (!files.length) console.log('no reports to stamp');
  console.log(`house template: ${TEMPLATE_DIR}`);
  if (failed) process.exit(1);
}

async function cmdPdf(args: string[]): Promise<void> {
  const target = args[0];
  if (!target) throw new CliError('usage: fieldpacket pdf <slug|html-path> [widthPx]');
  const width = Number(args[1] || 900);
  if (!Number.isFinite(width) || width <= 0) throw new CliError(`invalid width: ${args[1]}`);

  const paths = libraryPaths();
  let html: string;
  let slug: string;
  if (existsSync(target) && statSync(target).isFile()) {
    html = target;
    slug = basename(target, '.html');
  } else {
    slug = target;
    html = join(paths.reports, `${slug}.html`);
  }
  if (!existsSync(html)) throw new CliError(`report HTML not found: ${html}`);

  // Name the PDF from the report's title when a sidecar exists.
  const meta = readMeta(join(paths.meta, `${slug}.json`));
  const title = meta?.title || slug;
  // Path separators become dashes; control characters are dropped entirely.
  const safe =
    title.replace(/[/:]/g, '-').replace(/[\u0000-\u001f\u007f]/g, '').trim() || slug;
  const outDir = process.env.FIELDPACKET_PDF_DIR || join(paths.root, 'pdf');
  const out = join(outDir, `${safe}.pdf`);

  console.log(`rendering: ${html}`);
  console.log(`      ->  ${out}`);
  const result = await renderPdf(html, out, { width });
  console.log(`DONE: ${result.pdfPath} (${result.width}x${result.height}px, single page)`);
}

function cmdDoctor(): void {
  const paths = libraryPaths();
  console.log(`library root:  ${paths.root} ${existsSync(paths.root) ? '(exists)' : '(missing — run: fieldpacket init)'}`);
  console.log(`node:          ${process.version}`);
  console.log(`chrome:        ${findChrome() || 'missing'}  (optional, PDF export only)`);
  let puppeteer = 'missing (optional, PDF export only)';
  try {
    createRequire(import.meta.url)('puppeteer-core');
    puppeteer = 'installed';
  } catch {
    /* optional dependency */
  }
  console.log(`puppeteer-core: ${puppeteer}`);
}

async function main(): Promise<void> {
  const [, , command, ...rest] = process.argv;
  switch (command) {
    case 'init': cmdInit(); return;
    case 'index': cmdIndex(); return;
    case 'serve': cmdServe(rest); return;
    case 'list': cmdList(); return;
    case 'verify': cmdVerify(rest); return;
    case 'stamp': cmdStamp(rest); return;
    case 'pdf': await cmdPdf(rest); return;
    case 'doctor': cmdDoctor(); return;
    case 'root': console.log(resolveRoot()); return;
    case undefined:
    case '':
    case '-h':
    case '--help':
    case 'help':
      console.log(USAGE);
      return;
    default:
      console.error(`unknown command: ${command}\n`);
      console.error(USAGE);
      process.exit(2);
  }
}

main().catch((error) => {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
