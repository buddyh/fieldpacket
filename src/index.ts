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

const STAR = `<svg class="star" viewBox="0 0 32 32" aria-hidden="true"><polygon points="16,2 19.5,12 30,12 21.5,18.5 24.5,29 16,22.5 7.5,29 10.5,18.5 2,12 12.5,12"/></svg>`;

const SEARCH_ICON = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l5 5"/></svg>`;

/** Field Book tokens and the register layout. Colors live in :root only. */
const INDEX_CSS = `
  :root{
    --bond:#F6F8F1; --sheet:#FCFDFA; --ledger:#DDE8D5; --ledger-2:#CBDAC3; --hair:#C5D0BF;
    --ink:#15211B; --graphite:#45544B; --leader:#8FA093;
    --red:#B3312A; --red-deep:#8E231E; --mark:#F2E164;
    --serif:"Literata","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
    --sans:"Sofia Sans Semi Condensed","Avenir Next Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif;
    --mono:"DM Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace;
    --t-xs:13px; --t-sm:15px; --t-md:17px; --t-base:19px; --t-lg:23px;
    --s1:4px; --s2:8px; --s3:12px; --s4:16px; --s5:24px; --s6:32px; --s7:48px; --s8:72px;
    --pad:24px; --margin:104px; --wrap:1240px; --r1:2px; --fast:140ms;
  }
  *,*::before,*::after{box-sizing:border-box}
  html{-webkit-text-size-adjust:100%}
  body{margin:0;background:var(--bond);color:var(--ink);font-family:var(--serif);font-size:var(--t-base);line-height:1.6;
    font-optical-sizing:auto;-webkit-font-smoothing:antialiased;overflow-wrap:break-word}
  h1,h2,h3,p,ul,ol,dl,dd{margin:0;padding:0}
  ul,ol{list-style:none}
  a{color:inherit;text-decoration-color:var(--red);text-decoration-thickness:1.5px;text-underline-offset:3px}
  a:hover{color:var(--red-deep)}
  :focus-visible{outline:3px solid var(--ink);outline-offset:3px;border-radius:var(--r1)}
  button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
  code{font-family:var(--mono);font-size:.86em;background:var(--ledger);padding:.08em .34em;border-radius:var(--r1)}
  [hidden]{display:none!important}
  .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .skip{position:absolute;left:var(--s4);top:-80px;background:var(--ink);color:var(--bond);padding:var(--s3) var(--s4);
    font-family:var(--sans);font-weight:600;z-index:10;border-radius:var(--r1)}
  .skip:focus{top:var(--s3);color:var(--bond)}
  .wrap{max-width:var(--wrap);margin-inline:auto;padding-inline:var(--pad);position:relative}
  .star{width:1em;height:1em;fill:var(--red);flex:none}

  /* the double red margin rule runs the full height of the page */
  .ruled{padding-left:calc(var(--pad) + var(--margin) + var(--s6))}
  .ruled::before{content:"";position:absolute;top:0;bottom:0;left:calc(var(--pad) + var(--margin));width:5px;
    border-left:1px solid var(--red);border-right:1px solid var(--red)}

  /* head: ruled ledger paper */
  .lib-head{background:var(--ledger) repeating-linear-gradient(to bottom,transparent 0 35px,var(--ledger-2) 35px 36px);
    border-bottom:2px solid var(--ink)}
  .lib-head>.wrap{padding-block:var(--s7) var(--s6)}
  .brand{display:inline-flex;align-items:center;gap:10px;font-weight:700;font-size:21px;letter-spacing:-.01em}
  .brand .star{font-size:20px}
  .lib-head h1{font-weight:500;font-size:clamp(40px,6vw,84px);line-height:1;letter-spacing:-.03em;margin-top:var(--s5);text-wrap:balance}
  .lede{margin-top:var(--s5);max-width:36em}
  .lib-stat{display:flex;flex-wrap:wrap;gap:0 var(--s5);margin-top:var(--s4);font-family:var(--sans);font-size:var(--t-md);font-weight:600;color:var(--graphite)}
  .lib-stat b{color:var(--ink);font-weight:700;font-variant-numeric:tabular-nums}

  /* search, density and tag chips need JS; without it the register still lists and links every report */
  .controls{display:none;margin-top:var(--s6)}
  .js .controls{display:block}
  .controls-row{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s3);max-width:820px}
  .controls-search{flex:1 1 300px;display:flex;align-items:center;gap:var(--s3);min-height:52px;padding:0 var(--s4);background:var(--sheet);
    border:2px solid var(--ink);border-radius:var(--r1)}
  .controls-search:focus-within{outline:3px solid var(--ink);outline-offset:3px}
  .controls-search svg{width:20px;height:20px;flex:none;fill:none;stroke:var(--ink);stroke-width:2;stroke-linecap:round}
  .search-input{flex:1;min-width:0;min-height:48px;border:0;outline:0;background:none;font-family:var(--sans);font-size:var(--t-base);color:var(--ink)}
  .search-input::placeholder{color:var(--graphite);opacity:1}
  .view-toggle{display:flex;border:2px solid var(--ink);border-radius:var(--r1);overflow:hidden;background:var(--sheet)}
  .view-btn{min-height:48px;padding:0 var(--s4);font-family:var(--sans);font-size:var(--t-md);font-weight:600}
  .view-btn+.view-btn{border-left:2px solid var(--ink)}
  .view-btn[aria-pressed="true"]{background:var(--ink);color:var(--bond)}
  .view-btn:focus-visible{outline-offset:-5px;outline-color:var(--red)}
  .tag-index{display:flex;flex-wrap:wrap;gap:var(--s2);margin-top:var(--s4)}
  .tag-chip{display:inline-flex;align-items:center;gap:var(--s2);min-height:44px;padding:0 var(--s3);font-family:var(--sans);font-size:var(--t-md);
    font-weight:600;background:var(--bond);border:1px solid var(--leader);border-radius:var(--r1);transition:background var(--fast)}
  .tag-chip:hover{border-color:var(--ink)}
  .tag-count{font-size:var(--t-xs);font-weight:700;color:var(--graphite);font-variant-numeric:tabular-nums}
  .tag-chip[aria-pressed="true"]{background:var(--ink);border-color:var(--ink);color:var(--bond)}
  .tag-chip[aria-pressed="true"] .tag-count{color:var(--mark)}

  /* the register */
  .register-band>.wrap{padding-top:var(--s6);padding-bottom:var(--s8)}
  .reg-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:var(--s1) var(--s4);border-bottom:2px solid var(--ink);padding-bottom:var(--s2)}
  .reg-h{font-family:var(--sans);font-size:var(--t-lg);font-weight:700;line-height:1.2}
  .result-count{font-family:var(--sans);font-size:var(--t-md);color:var(--graphite)}
  .entry{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:var(--s7);padding:var(--s6) 0;border-bottom:1px solid var(--ink)}
  .entry-margin{position:absolute;top:var(--s6);right:calc(100% + var(--s6) + var(--s4));width:calc(var(--margin) - var(--s4));text-align:right;
    font-family:var(--sans);font-size:var(--t-sm);line-height:1.3;padding-top:.5em}
  .entry-margin span{display:block;font-size:var(--t-xs);color:var(--graphite)}
  .entry-margin time{display:block;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
  .entry-title{font-weight:600;font-size:clamp(26px,3vw,38px);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}
  .entry-title a{text-decoration:none}
  .entry-title a:hover{text-decoration:underline;text-decoration-color:var(--red)}
  /* the whole row opens the report; the title is the one link */
  .entry-title a::after{content:"";position:absolute;inset:0}
  .entry:hover .entry-title a{text-decoration:underline;text-decoration-color:var(--red)}
  .entry-sub{font-family:var(--sans);font-size:var(--t-md);font-weight:600;line-height:1.35;color:var(--graphite);margin-top:var(--s2)}
  .entry-sum{line-height:1.5;margin-top:var(--s3);max-width:38em}
  .tags{display:flex;flex-wrap:wrap;gap:var(--s2);margin-top:var(--s4)}
  .tag{font-family:var(--sans);font-size:var(--t-sm);font-weight:600;padding:2px var(--s2);background:var(--ledger);border-radius:var(--r1)}
  .entry-figs{align-self:start;background:var(--ledger);border-radius:var(--r1);padding:var(--s3) var(--s4) var(--s2)}
  .entry-figs-h{font-family:var(--sans);font-size:var(--t-md);font-weight:700;padding-bottom:var(--s1);border-bottom:2px solid var(--ink)}
  /* ledger line: label, dotted leader, figure */
  .ledger>div{display:flex;align-items:baseline;gap:var(--s2);padding:9px 0;border-bottom:1px solid var(--ledger-2)}
  .ledger>div:last-child{border-bottom:0}
  .ledger>div::after{content:"";order:2;flex:1 1 24px;min-width:20px;height:6px;align-self:center;
    background:radial-gradient(circle,var(--leader) 1.1px,transparent 1.4px) left center/7px 6px repeat-x}
  .ledger dt{order:1;flex:none;font-family:var(--sans);font-size:var(--t-sm);font-weight:500;line-height:1.3}
  .ledger dd{order:3;flex:0 1 auto;max-width:70%;text-align:right;font-family:var(--sans);font-weight:700;font-size:20px;line-height:1.15;
    font-variant-numeric:lining-nums tabular-nums}
  .ledger .fig-text dd{font-size:var(--t-sm);font-weight:600;line-height:1.3}
  .empty,.no-results{padding:var(--s7) 0;font-size:var(--t-lg)}

  /* compact: title, subtitle, tags and the source count */
  .register[data-view="compact"] .entry{grid-template-columns:minmax(0,1fr) auto;gap:var(--s5);padding:var(--s4) 0;align-items:start;border-bottom-color:var(--hair)}
  .register[data-view="compact"] .entry-margin{top:var(--s4);padding-top:.25em}
  .register[data-view="compact"] .entry-title{font-size:var(--t-lg);letter-spacing:-.01em}
  .register[data-view="compact"] .entry-sum,.register[data-view="compact"] .entry-figs-h,.register[data-view="compact"] .fig-text{display:none}
  .register[data-view="compact"] .tags{margin-top:var(--s2)}
  .register[data-view="compact"] .entry-figs,.register[data-view="list"] .entry-figs{background:none;padding:0}
  .register[data-view="compact"] .ledger>div,.register[data-view="list"] .ledger>div{border:0;padding:0}
  .register[data-view="compact"] .ledger>div::after,.register[data-view="list"] .ledger>div::after{display:none}
  .register[data-view="compact"] .ledger dd,.register[data-view="list"] .ledger dd{order:0;font-size:var(--t-md)}
  .register[data-view="compact"] .ledger dt,.register[data-view="list"] .ledger dt{color:var(--graphite)}
  /* list: one scannable line per report */
  .register[data-view="list"] .entry{grid-template-columns:minmax(0,1fr) auto;gap:var(--s5);padding:var(--s3) 0;align-items:baseline;border-bottom-color:var(--hair)}
  .register[data-view="list"] .entry-margin{top:var(--s3);padding-top:.2em}
  .register[data-view="list"] .entry-margin span{display:none}
  .register[data-view="list"] .entry-title{font-size:var(--t-base);letter-spacing:0;line-height:1.3}
  .register[data-view="list"] .entry-sub,.register[data-view="list"] .entry-sum,.register[data-view="list"] .tags,
  .register[data-view="list"] .entry-figs-h,.register[data-view="list"] .fig-text{display:none}

  .foot{border-top:2px solid var(--ink);font-family:var(--sans);font-size:var(--t-sm);color:var(--graphite)}
  .foot>.wrap{display:flex;flex-wrap:wrap;gap:var(--s2) var(--s6);padding-block:var(--s4)}

  @media (max-width:1080px){
    :root{--margin:0px}
    .ruled{padding-left:calc(var(--pad) + var(--s5))}
    .ruled::before{left:var(--pad)}
    .entry,.register[data-view="compact"] .entry,.register[data-view="list"] .entry{gap:var(--s2) var(--s6)}
    .entry-margin,.register[data-view="compact"] .entry-margin,.register[data-view="list"] .entry-margin{position:static;width:auto;text-align:left;
      display:flex;align-items:baseline;gap:var(--s3);padding:0;grid-column:1/-1}
    .entry-margin time{color:var(--red-deep)}
  }
  @media (max-width:820px){
    :root{--pad:18px;--t-base:18px}
    .entry,.register[data-view="compact"] .entry,.register[data-view="list"] .entry{grid-template-columns:minmax(0,1fr)}
    .entry-figs{max-width:420px}
    .register[data-view="list"] .entry-figs{display:none}
  }
  @media (max-width:560px){
    .ruled{padding-left:calc(var(--pad) + var(--s4))}
    .lib-head>.wrap{padding-block:var(--s6) var(--s5)}
    .view-toggle{flex:1 1 100%}
    .view-btn{flex:1}
  }
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:.001ms!important}}
  @media print{.controls,.skip{display:none!important}.lib-head{background:none}}
`;

/** Search, tag chips and density. Everything it touches is optional. */
const INDEX_JS = `(function () {
  var d = document;
  d.documentElement.classList.add('js');
  function init() {
    var list = d.querySelector('.register[data-view]');
    if (!list) return;
    var entries = [].slice.call(list.querySelectorAll('[data-report]'));
    var search = d.getElementById('report-search');
    var countEl = d.querySelector('[data-result-count]');
    var noResults = d.querySelector('[data-no-results]');
    var chips = [].slice.call(d.querySelectorAll('.tag-chip[data-tag]'));
    var allChip = d.querySelector('[data-tag-all]');
    var views = [].slice.call(d.querySelectorAll('[data-view-set]'));
    var KEY = 'fieldpacket:view';
    var total = entries.length;
    var idle = countEl ? countEl.textContent : '';

    function setView(view) {
      if (!views.some(function (b) { return b.getAttribute('data-view-set') === view; })) return;
      list.setAttribute('data-view', view);
      views.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-view-set') === view ? 'true' : 'false');
      });
      try { localStorage.setItem(KEY, view); } catch (e) {}
    }
    views.forEach(function (b) {
      b.addEventListener('click', function () { setView(b.getAttribute('data-view-set')); });
    });
    try { var saved = localStorage.getItem(KEY); if (saved) setView(saved); } catch (e) {}

    function activeTags() {
      return chips
        .filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; })
        .map(function (c) { return c.getAttribute('data-tag'); });
    }
    function apply() {
      var q = (search ? search.value : '').trim().toLowerCase();
      var tags = activeTags();
      var shown = 0;
      entries.forEach(function (entry) {
        var hay = entry.getAttribute('data-search') || '';
        var own = (entry.getAttribute('data-tags') || '').split(',').filter(Boolean);
        var ok = (!q || hay.indexOf(q) > -1) &&
          (!tags.length || tags.some(function (t) { return own.indexOf(t) > -1; }));
        entry.hidden = !ok;
        if (ok) shown += 1;
      });
      if (countEl) countEl.textContent = shown === total ? idle : shown + ' of ' + total;
      if (noResults) noResults.hidden = shown !== 0;
      list.hidden = total > 0 && shown === 0;
    }
    function syncAll() {
      if (allChip) allChip.setAttribute('aria-pressed', activeTags().length ? 'false' : 'true');
    }
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        syncAll();
        apply();
      });
    });
    if (allChip) {
      allChip.addEventListener('click', function () {
        chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        syncAll();
        apply();
      });
    }
    if (search) search.addEventListener('input', apply);
    syncAll();
    apply();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();`;

/** One register row: date in the margin, the report, and its ledger. */
function entry(meta: ReportMeta): string {
  const slug = escapeHtml(meta.slug || '');
  const title = escapeHtml(meta.title || meta.slug || '');
  const subtitle = escapeHtml(meta.subtitle || '');
  const date = escapeHtml(meta.date || '');
  const summary = escapeHtml(meta.summary || '');
  const method = escapeHtml(meta.method || '');
  const tags = normTags(meta);
  const tagHtml = tags.map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`).join('');
  const dataSearch = escapeHtml(searchBlob(meta, tags));
  const dataTags = escapeHtml(tags.map((tag) => tag.toLowerCase()).join(','));
  const figs: string[] = [];
  if (meta.sources) figs.push(`<div><dt>Sources</dt><dd>${escapeHtml(String(meta.sources))}</dd></div>`);
  if (method) figs.push(`<div class="fig-text"><dt>Method</dt><dd>${method}</dd></div>`);
  const parts = [
    date ? `        <div class="entry-margin"><span>Researched</span><time datetime="${date}">${date}</time></div>` : '',
    '        <div class="entry-main">',
    `          <h3 class="entry-title"><a href="reports/${slug}.html">${title}</a></h3>`,
    subtitle ? `          <p class="entry-sub">${subtitle}</p>` : '',
    summary ? `          <p class="entry-sum">${summary}</p>` : '',
    tagHtml ? `          <ul class="tags" aria-label="Tags">${tagHtml}</ul>` : '',
    '        </div>',
    figs.length
      ? `        <div class="entry-figs"><p class="entry-figs-h">On file</p><dl class="ledger">${figs.join('')}</dl></div>`
      : '',
  ].filter((line) => line);
  return `      <li class="entry" data-report data-search="${dataSearch}" data-tags="${dataTags}">\n${parts.join('\n')}\n      </li>`;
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
  return `      <section class="controls" aria-label="Browse reports">
      <div class="controls-row">
        <div class="controls-search">
          <label class="sr-only" for="report-search">Search reports</label>
          ${SEARCH_ICON}
          <input type="search" id="report-search" class="search-input" placeholder="Search titles, summaries, tags" autocomplete="off">
        </div>
        <div class="view-toggle" role="group" aria-label="View density">
          <button type="button" class="view-btn" data-view-set="full" aria-pressed="true">Full</button>
          <button type="button" class="view-btn" data-view-set="compact" aria-pressed="false">Compact</button>
          <button type="button" class="view-btn" data-view-set="list" aria-pressed="false">List</button>
        </div>
      </div>${tagIndex(items)}
      </section>`;
}

/** Render the full library index page. */
export function renderIndex(
  items: ReportMeta[],
  opts: { title?: string; tagline?: string; builtOn?: string } = {},
): string {
  const title = opts.title || process.env.FIELDPACKET_TITLE || DEFAULT_TITLE;
  const tagline = opts.tagline || process.env.FIELDPACKET_TAGLINE || DEFAULT_TAGLINE;
  const builtOn = opts.builtOn || localDate();
  const count = items.length;
  const countLabel = `${count} report${count === 1 ? '' : 's'}`;
  const register = count
    ? `      <ol class="register" data-view="full" id="reports">\n${items.map(entry).join('\n')}\n      </ol>`
    : '      <p class="empty" id="reports">No reports yet. Run the ' +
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
<link href="https://fonts.googleapis.com/css2?family=Sofia+Sans+Semi+Condensed:wght@400;500;600;700&family=DM+Mono:wght@400;500&family=Literata:ital,opsz,wght@0,7..72,300..800;1,7..72,300..800&display=swap" rel="stylesheet">
<style>${INDEX_CSS}</style>
<script>
${INDEX_JS}
</script>
</head>
<body>
  <a class="skip" href="#reports">Skip to the reports</a>
  <header class="lib-head">
    <div class="wrap ruled">
      <p class="brand">${STAR}<span>Fieldpacket</span></p>
      <h1>${escapeHtml(title)}</h1>
      <p class="lede">${escapeHtml(tagline)}</p>
      <p class="lib-stat">
        <span>On file <b>${countLabel}</b></span>
        <span>Updated <b>${escapeHtml(builtOn)}</b></span>
        <span>Workflow <b>publish-report</b></span>
      </p>
${controls(items)}
    </div>
  </header>
  <main class="register-band">
    <div class="wrap ruled">
      <div class="reg-top">
        <h2 class="reg-h">All reports</h2>
        <p class="result-count" data-result-count aria-live="polite">${countLabel}, newest first</p>
      </div>
${register}
      <p class="no-results" data-no-results hidden>No reports match your search.</p>
    </div>
  </main>
  <footer class="foot">
    <div class="wrap ruled">
      <span>Fieldpacket library</span>
      <span>Built ${escapeHtml(builtOn)} by the publish-report workflow</span>
    </div>
  </footer>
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
    renderIndex(reports, { title: options.title, tagline: options.tagline }),
  );
  return { indexPath: paths.index, reports };
}
