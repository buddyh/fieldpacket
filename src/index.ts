import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';

/** Sidecar metadata written alongside every published report. */
export type ReportMeta = {
  slug: string;
  title?: string;
  subtitle?: string;
  date?: string;
  tags?: string[];
  summary?: string;
  sources?: number | string;
  method?: string;
};

export type LibraryPaths = {
  root: string;
  reports: string;
  meta: string;
  index: string;
};

export type IndexOptions = {
  root?: string;
  title?: string;
  tagline?: string;
  /** Sink for skip notices; defaults to console.log. */
  log?: (message: string) => void;
};

export const DEFAULT_TITLE = 'Research Reports';
export const DEFAULT_TAGLINE =
  'Deep-dive and playbook reports, rendered for reading. Each is a ' +
  'self-contained, mobile-friendly write-up produced by the publish workflow.';

/** Resolve the library root: explicit > FIELDPACKET_ROOT > ~/fieldpacket. */
export function resolveRoot(root?: string): string {
  return resolve(root || process.env.FIELDPACKET_ROOT || join(homedir(), 'fieldpacket'));
}

export function libraryPaths(root?: string): LibraryPaths {
  const base = resolveRoot(root);
  return {
    root: base,
    reports: join(base, 'reports'),
    meta: join(base, 'meta'),
    index: join(base, 'index.html'),
  };
}

/** Today's date in the local timezone as YYYY-MM-DD (not UTC). */
function localDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/** Cleaned, de-duplicated tag list for one report (first-seen order kept). */
export function normTags(meta: ReportMeta): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of meta.tags || []) {
    const label = String(raw).trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

/** Lowercase haystack used by the client-side search box. */
export function searchBlob(meta: ReportMeta, tags: string[]): string {
  return [meta.title, meta.subtitle, meta.summary, meta.method, meta.date, tags.join(' ')]
    .filter((part) => part)
    .join(' ')
    .toLowerCase();
}

/** Load every sidecar that has a matching rendered report, newest first. */
export function loadReports(paths: LibraryPaths, log: (m: string) => void = console.log): ReportMeta[] {
  if (!existsSync(paths.meta)) return [];
  const items: ReportMeta[] = [];
  for (const name of readdirSync(paths.meta).sort()) {
    if (!name.endsWith('.json')) continue;
    let parsed: ReportMeta;
    try {
      parsed = JSON.parse(readFileSync(join(paths.meta, name), 'utf8')) as ReportMeta;
    } catch (error) {
      log(`skip ${name}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    const slug = parsed.slug || name.replace(/\.json$/, '');
    if (!existsSync(join(paths.reports, `${slug}.html`))) {
      log(`skip ${slug}: no reports/${slug}.html`);
      continue;
    }
    items.push({ ...parsed, slug });
  }
  // Newest first by ISO date string (sorts lexically), stable for ties.
  items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return items;
}

const STAR = `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0l2.6 6.8L21 4.2l-2.6 6.6L24 12l-5.6 1.2L21 19.8 14.6 17 12 24l-2.6-7L3 19.8l2.6-6.6L0 12l5.6-1.2L3 4.2l6.4 2.6z"/></svg>`;

const VIEW_TOGGLE_JS = `(() => {
  const grid = document.querySelector('.grid[data-view]');
  if (!grid) return;
  const buttons = Array.from(document.querySelectorAll('[data-view-set]'));
  if (!buttons.length) return;
  const KEY = 'reports-lab:view';

  function setView(view) {
    if (!buttons.some((b) => b.dataset.viewSet === view)) return;
    grid.dataset.view = view;
    buttons.forEach((b) =>
      b.setAttribute('aria-pressed', b.dataset.viewSet === view ? 'true' : 'false'));
    try { localStorage.setItem(KEY, view); } catch {}
  }

  buttons.forEach((b) => b.addEventListener('click', () => setView(b.dataset.viewSet)));

  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  if (saved) setView(saved);
})();`;

const FILTER_JS = `(() => {
  const grid = document.querySelector('.grid');
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll('[data-report]'));
  if (!cards.length) return;

  const search = document.getElementById('report-search');
  const countEl = document.querySelector('[data-result-count]');
  const noResults = document.querySelector('[data-no-results]');
  const total = cards.length;

  function activeTags() {
    return Array.from(document.querySelectorAll('.tag-chip[aria-pressed="true"]'))
      .map((c) => c.dataset.tag)
      .filter(Boolean);
  }

  function apply() {
    const q = (search ? search.value : '').trim().toLowerCase();
    const tags = activeTags();
    let shown = 0;
    for (const card of cards) {
      const hay = card.getAttribute('data-search') || '';
      const cardTags = (card.getAttribute('data-tags') || '').split(',').filter(Boolean);
      const matchQ = !q || hay.includes(q);
      const matchTags = !tags.length || tags.some((t) => cardTags.includes(t));
      const show = matchQ && matchTags;
      card.hidden = !show;
      if (show) shown += 1;
    }
    if (countEl) countEl.textContent = shown === total ? \`\${total} reports\` : \`\${shown} of \${total}\`;
    if (noResults) noResults.hidden = shown !== 0;
  }

  // Exposed so the tag-index controls can re-run the combined filter.
  window.reportsLabApplyFilters = apply;
  if (search) search.addEventListener('input', apply);
  apply();
})();`;

const TAG_FILTER_JS = `(() => {
  const chips = Array.from(document.querySelectorAll('.tag-chip[data-tag]'));
  if (!chips.length) return;
  const allChip = document.querySelector('[data-tag-all]');

  function syncAll() {
    const anyActive = chips.some((c) => c.getAttribute('aria-pressed') === 'true');
    if (allChip) allChip.setAttribute('aria-pressed', anyActive ? 'false' : 'true');
  }

  function rerun() {
    if (window.reportsLabApplyFilters) window.reportsLabApplyFilters();
  }

  chips.forEach((chip) => chip.addEventListener('click', () => {
    const on = chip.getAttribute('aria-pressed') === 'true';
    chip.setAttribute('aria-pressed', on ? 'false' : 'true');
    syncAll();
    rerun();
  }));

  if (allChip) {
    allChip.addEventListener('click', () => {
      chips.forEach((c) => c.setAttribute('aria-pressed', 'false'));
      allChip.setAttribute('aria-pressed', 'true');
      rerun();
    });
  }

  syncAll();
})();`;

function card(meta: ReportMeta): string {
  const slug = escapeHtml(meta.slug || '');
  const title = escapeHtml(meta.title || meta.slug || '');
  const subtitle = escapeHtml(meta.subtitle || '');
  const date = escapeHtml(meta.date || '');
  const summary = escapeHtml(meta.summary || '');
  const method = escapeHtml(meta.method || '');
  const tags = normTags(meta);
  const tagHtml = tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('');
  const dataSearch = escapeHtml(searchBlob(meta, tags));
  const dataTags = escapeHtml(tags.map((tag) => tag.toLowerCase()).join(','));
  const metaBits: string[] = [];
  if (meta.sources) metaBits.push(`${escapeHtml(String(meta.sources))} sources`);
  if (method) metaBits.push(method);
  const metaLine = metaBits.join('  \u00b7  ');
  return `      <a class="card" href="reports/${slug}.html" data-report data-search="${dataSearch}" data-tags="${dataTags}">
        <div class="card-rule"><span class="card-date">${date}</span>${STAR}</div>
        <h2 class="card-title">${title}</h2>
        <p class="card-sub">${subtitle}</p>
        <p class="card-summary">${summary}</p>
        <div class="card-foot">
          <div class="tags">${tagHtml}</div>
          <span class="card-meta">${metaLine}</span>
        </div>
        <span class="card-open">Open report &rsaquo;</span>
      </a>`;
}

/** Chip row of every tag in use, with counts, for one-click filtering. */
function tagIndex(items: ReportMeta[]): string {
  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const item of items) {
    for (const tag of normTags(item)) {
      const key = tag.toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
      if (!labels.has(key)) labels.set(key, tag);
    }
  }
  if (counts.size === 0) return '';
  const ordered = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const chips = [
    '        <button type="button" class="tag-chip tag-chip-all" data-tag-all aria-pressed="true">All</button>',
  ];
  for (const [key, n] of ordered) {
    chips.push(
      `        <button type="button" class="tag-chip" data-tag="${escapeHtml(key)}" ` +
        `aria-pressed="false">${escapeHtml(labels.get(key) as string)} ` +
        `<span class="tag-count">${n}</span></button>`,
    );
  }
  return `\n      <div class="tag-index" role="group" aria-label="Filter by tag">\n${chips.join('\n')}\n      </div>`;
}

function controls(items: ReportMeta[]): string {
  return `    <section class="controls" aria-label="Browse reports">
      <div class="controls-row">
        <div class="controls-search">
          <label class="sr-only" for="report-search">Search reports</label>
          <input type="search" id="report-search" class="search-input" placeholder="Search title, summary, tags..." autocomplete="off">
        </div>
        <div class="view-toggle" role="group" aria-label="View density">
          <button type="button" class="view-btn" data-view-set="cards" aria-pressed="true">Cards</button>
          <button type="button" class="view-btn" data-view-set="compact" aria-pressed="false">Compact</button>
          <button type="button" class="view-btn" data-view-set="list" aria-pressed="false">List</button>
        </div>
        <span class="result-count" data-result-count aria-live="polite"></span>
      </div>${tagIndex(items)}
    </section>`;
}

/** Render the full library index page. */
export function renderIndex(
  items: ReportMeta[],
  opts: { title?: string; tagline?: string; root?: string; builtOn?: string } = {},
): string {
  const title = opts.title || process.env.FIELDPACKET_TITLE || DEFAULT_TITLE;
  const tagline = opts.tagline || process.env.FIELDPACKET_TAGLINE || DEFAULT_TAGLINE;
  const root = opts.root ?? resolveRoot();
  const builtOn = opts.builtOn || localDate();
  const count = items.length;
  const cards = count
    ? items.map(card).join('\n')
    : '      <p class="empty">No reports yet. Run the ' +
      '<code>publish-report</code> workflow to publish one here.</p>';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
<style>
  :root {
    --ink:#2B2118; --paper:#ECE3D0; --surface:#FBF8F1;
    --barn:#9E2B25; --pine:#33453A; --brass:#C8943B; --brass-text:#8A5A12;
    --hair:rgba(43,33,24,0.16); --hair-strong:rgba(43,33,24,0.32);
  }
  * { box-sizing:border-box; }
  html { -webkit-text-size-adjust:100%; }
  body {
    margin:0; background:var(--paper); color:var(--ink);
    font-family:"Newsreader",Georgia,serif; font-size:18px; line-height:1.6;
    overflow-x:hidden; overflow-wrap:break-word;
    background-image:radial-gradient(rgba(43,33,24,0.035) 1px, transparent 1px);
    background-size:22px 22px;
  }
  .wrap { max-width:1080px; margin:0 auto; padding:clamp(20px,5vw,56px); }
  .eyebrow {
    font-family:"Space Mono",monospace; font-size:12px; letter-spacing:0.22em;
    text-transform:uppercase; color:var(--barn); margin:0 0 14px;
  }
  .masthead {
    border:2px solid var(--ink); background:var(--surface);
    padding:clamp(22px,4vw,40px); position:relative;
    box-shadow:6px 6px 0 var(--ink);
  }
  .masthead h1 {
    font-family:"Bricolage Grotesque",sans-serif; font-weight:800;
    font-size:clamp(34px,7vw,62px); line-height:0.98; letter-spacing:-0.02em;
    margin:0 0 10px;
  }
  .masthead .lede { margin:0; max-width:60ch; font-size:clamp(16px,2.4vw,19px); }
  .ticketmeta {
    display:flex; flex-wrap:wrap; gap:10px 26px; margin-top:22px;
    padding-top:18px; border-top:1px dashed var(--hair-strong);
    font-family:"Space Mono",monospace; font-size:12.5px; letter-spacing:0.04em;
  }
  .ticketmeta b { color:var(--pine); }
  .star { width:18px; height:18px; fill:var(--barn); flex:none; }
  .request-console {
    margin-top:clamp(24px,5vw,42px); display:grid; grid-template-columns:minmax(0,.85fr) minmax(320px,1.15fr);
    gap:clamp(18px,4vw,34px); align-items:start; padding:clamp(18px,3vw,28px);
    border:2px solid var(--ink); background:var(--surface); box-shadow:6px 6px 0 var(--pine);
  }
  .request-copy h2 {
    font-family:"Bricolage Grotesque",sans-serif; font-weight:800;
    font-size:clamp(25px,4vw,38px); line-height:1.02; margin:0 0 8px;
  }
  .request-copy p:last-child { margin:0; font-size:16px; color:rgba(43,33,24,.82); }
  .request-form { display:grid; gap:13px; }
  .request-form label { display:grid; gap:6px; }
  .request-form label > span,
  .request-toggle span {
    font-family:"Space Mono",monospace; font-size:11px; letter-spacing:.12em;
    text-transform:uppercase; color:var(--pine);
  }
  .request-form select,
  .request-form textarea {
    width:100%; border:1.5px solid var(--ink); background:#fffaf0; color:var(--ink);
    padding:10px 11px; font:15px/1.4 "Newsreader",Georgia,serif; border-radius:0;
  }
  .request-form textarea { resize:vertical; min-height:112px; }
  .request-form select:focus-visible,
  .request-form textarea:focus-visible,
  .request-form button:focus-visible,
  .request-toggle input:focus-visible { outline:3px solid var(--brass); outline-offset:2px; }
  .request-actions { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
  .request-toggle { display:flex !important; grid-template-columns:none !important; align-items:center; gap:8px !important; }
  .request-toggle input { width:18px; height:18px; accent-color:var(--barn); }
  .request-form button {
    border:1.5px solid var(--ink); background:var(--barn); color:var(--surface);
    padding:11px 14px; cursor:pointer; font:700 11px/1 "Space Mono",monospace;
    letter-spacing:.1em; text-transform:uppercase; box-shadow:3px 3px 0 var(--ink);
  }
  .request-form button:disabled { cursor:wait; opacity:.62; }
  .request-output {
    min-height:42px; border:1px dashed var(--hair-strong); background:#fffaf0;
    padding:10px 11px; font:12px/1.45 "Space Mono",monospace; color:rgba(43,33,24,.72);
  }
  .request-output[data-kind="error"] { color:var(--barn); border-style:solid; }
  .request-output[data-kind="success"] { color:var(--ink); border-style:solid; }
  .request-result-summary { margin:0 0 8px; }
  .request-result-list { display:grid; gap:8px; }
  .request-result-row {
    display:grid; grid-template-columns:auto minmax(0,1fr); gap:3px 9px; align-items:center;
    padding-top:8px; border-top:1px solid var(--hair);
  }
  .request-result-row span {
    font-size:10px; text-transform:uppercase; color:var(--pine);
    border:1px solid var(--hair-strong); padding:1px 5px;
  }
  .request-result-row a { color:var(--barn); font-weight:700; text-decoration:none; }
  .request-result-row code { grid-column:2; font-size:11px; white-space:normal; overflow-wrap:anywhere; }
  .controls {
    margin-top:clamp(26px,5vw,46px); border:2px solid var(--ink); background:var(--surface);
    box-shadow:6px 6px 0 var(--ink); padding:clamp(12px,2.4vw,16px) clamp(14px,3vw,20px);
  }
  .controls-row { display:flex; flex-wrap:wrap; align-items:center; gap:12px 16px; }
  .sr-only {
    position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden;
    clip:rect(0,0,0,0); white-space:nowrap; border:0;
  }
  .controls-search { flex:1 1 240px; min-width:0; }
  .search-input {
    width:100%; border:1.5px solid var(--ink); background:#fffaf0; color:var(--ink);
    padding:9px 11px; font:15px/1.4 "Newsreader",Georgia,serif; border-radius:0;
  }
  .search-input:focus-visible { outline:3px solid var(--brass); outline-offset:2px; }
  .result-count {
    margin-left:auto; font-family:"Space Mono",monospace; font-size:11px;
    letter-spacing:.08em; text-transform:uppercase; color:rgba(43,33,24,.62);
  }
  [data-report][hidden] { display:none !important; }
  .no-results {
    margin-top:clamp(18px,3vw,24px); padding:18px; border:1px dashed var(--hair-strong);
    background:#fffaf0; font-family:"Space Mono",monospace; font-size:13px; color:var(--barn);
  }
  .view-toggle { display:inline-flex; border:1.5px solid var(--ink); background:#fffaf0; }
  .view-btn {
    border:0; border-left:1.5px solid var(--ink); background:transparent; color:var(--ink);
    padding:8px 14px; cursor:pointer; font:700 11px/1 "Space Mono",monospace;
    letter-spacing:.1em; text-transform:uppercase;
  }
  .view-btn:first-child { border-left:0; }
  .view-btn[aria-pressed="true"] { background:var(--pine); color:var(--surface); }
  .view-btn:focus-visible { outline:3px solid var(--brass); outline-offset:2px; }
  .tag-index {
    display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; padding-top:14px;
    border-top:1px dashed var(--hair-strong);
  }
  .tag-chip {
    display:inline-flex; align-items:center; gap:6px; cursor:pointer;
    border:1px solid var(--hair-strong); background:#fffaf0; color:var(--pine);
    padding:5px 10px; border-radius:999px;
    font:700 10.5px/1 "Space Mono",monospace; letter-spacing:.08em; text-transform:uppercase;
  }
  .tag-chip[aria-pressed="true"] { background:var(--barn); color:var(--surface); border-color:var(--ink); }
  .tag-chip:focus-visible { outline:3px solid var(--brass); outline-offset:2px; }
  .tag-chip-all[aria-pressed="true"] { background:var(--pine); }
  .tag-count { font-size:9.5px; opacity:.72; }
  .grid {
    margin-top:clamp(18px,3vw,24px); display:grid; gap:20px;
    grid-template-columns:repeat(auto-fill,minmax(320px,1fr));
  }
  /* compact: denser cards, drop the long summary + open affordance */
  .grid[data-view="compact"] { gap:14px; grid-template-columns:repeat(auto-fill,minmax(258px,1fr)); }
  .grid[data-view="compact"] .card { padding:16px 16px 14px; }
  .grid[data-view="compact"] .card-title { font-size:19px; }
  .grid[data-view="compact"] .card-summary,
  .grid[data-view="compact"] .card-open { display:none; }
  /* list: one scannable row per report — date, title, tags */
  .grid[data-view="list"] { gap:0; grid-template-columns:1fr; border-top:1.5px solid var(--hair-strong); }
  .grid[data-view="list"] .card {
    flex-direction:row; align-items:baseline; gap:6px 16px; flex-wrap:wrap;
    padding:12px 14px; border:0; border-bottom:1.5px solid var(--hair-strong);
  }
  .grid[data-view="list"] .card:hover { transform:none; box-shadow:none; background:#fffaf0; }
  .grid[data-view="list"] .card-rule { margin:0; width:96px; flex:none; }
  .grid[data-view="list"] .card-rule .star { display:none; }
  .grid[data-view="list"] .card-title { font-size:18px; margin:0; flex:1 1 240px; }
  .grid[data-view="list"] .card-sub,
  .grid[data-view="list"] .card-summary,
  .grid[data-view="list"] .card-open,
  .grid[data-view="list"] .card-meta { display:none; }
  .grid[data-view="list"] .card-foot { margin:0; flex:none; }
  .grid[data-view="list"] .tags { justify-content:flex-end; }
  .card {
    display:flex; flex-direction:column; text-decoration:none; color:inherit;
    background:var(--surface); border:1.5px solid var(--ink); padding:22px 22px 18px;
    transition:transform .18s ease, box-shadow .18s ease;
  }
  .card:hover { transform:translate(-3px,-3px); box-shadow:6px 6px 0 var(--barn); }
  .card:focus-visible { outline:3px solid var(--brass); outline-offset:3px; }
  .card-rule { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
  .card-date { font-family:"Space Mono",monospace; font-size:12px; letter-spacing:0.12em; color:var(--brass-text); }
  .card-title {
    font-family:"Bricolage Grotesque",sans-serif; font-weight:700;
    font-size:24px; line-height:1.05; letter-spacing:-0.01em; margin:0 0 6px;
  }
  .card-sub { margin:0 0 12px; font-size:15.5px; color:rgba(43,33,24,0.78); }
  .card-summary { margin:0 0 18px; font-size:15px; line-height:1.5; color:rgba(43,33,24,0.92); flex:1; }
  .card-foot { display:flex; flex-direction:column; gap:10px; }
  .tags { display:flex; flex-wrap:wrap; gap:6px; }
  .tag {
    font-family:"Space Mono",monospace; font-size:10.5px; letter-spacing:0.08em;
    text-transform:uppercase; color:var(--pine); border:1px solid var(--hair-strong);
    padding:2px 8px; border-radius:999px;
  }
  .card-meta { font-family:"Space Mono",monospace; font-size:11px; color:rgba(43,33,24,0.6); }
  .card-open {
    margin-top:14px; font-family:"Space Mono",monospace; font-size:12px;
    letter-spacing:0.08em; text-transform:uppercase; color:var(--barn);
  }
  .empty { font-family:"Space Mono",monospace; }
  footer {
    margin-top:clamp(36px,6vw,64px); padding-top:18px; border-top:1px solid var(--hair);
    font-family:"Space Mono",monospace; font-size:12px; color:rgba(43,33,24,0.6);
    display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px;
  }
  a.plain { color:var(--barn); }
  @media (max-width:760px) { .request-console { grid-template-columns:1fr; } }
  @media (max-width:560px) { .grid { grid-template-columns:1fr; } .masthead, .request-console { box-shadow:4px 4px 0 var(--ink); } }
  @media (prefers-reduced-motion:reduce) { * { transition:none !important; } }
</style>
</head>
<body>
  <div class="wrap">
    <header class="masthead">
      <p class="eyebrow">${STAR} fieldpacket &middot; field office</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="lede">${escapeHtml(tagline)}</p>
      <div class="ticketmeta">
        <span><b>On file:</b> ${count} report${count === 1 ? '' : 's'}</span>
        <span><b>Updated:</b> ${escapeHtml(builtOn)}</span>
        <span><b>Workflow:</b> publish-report</span>
      </div>
    </header>
${controls(items)}
    <main class="grid" data-view="cards" id="reports">
${cards}
    </main>
    <p class="no-results" data-no-results hidden>No reports match your search.</p>
    <footer>
      <span>fieldpacket &middot; ${escapeHtml(root)}</span>
      <span>built by the publish-report workflow</span>
    </footer>
  </div>
  <script>
${VIEW_TOGGLE_JS}
  </script>
  <script>
${FILTER_JS}
  </script>
  <script>
${TAG_FILTER_JS}
  </script>
</body>
</html>
`;
}

export type BuildResult = { indexPath: string; reports: ReportMeta[] };

/** Rebuild <root>/index.html from meta/*.json. Deterministic; safe to re-run. */
export function buildIndex(options: IndexOptions = {}): BuildResult {
  const log = options.log || console.log;
  const paths = libraryPaths(options.root);
  mkdirSync(paths.reports, { recursive: true });
  mkdirSync(paths.meta, { recursive: true });
  const reports = loadReports(paths, log);
  writeFileSync(
    paths.index,
    renderIndex(reports, { title: options.title, tagline: options.tagline, root: paths.root }),
  );
  return { indexPath: paths.index, reports };
}
