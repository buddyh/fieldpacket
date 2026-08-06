export const meta = {
  name: 'publish-report',
  description:
    'Render a markdown report into a gorgeous, mobile-responsive single-file HTML field packet, publish it into a Fieldpacket library, rebuild the index, and verify. Pass args: {srcMd, slug, title, subtitle, tags, summary, root, fieldpacketDir}.',
  whenToUse:
    'After producing a markdown research/deep-dive/playbook report, to publish it as a readable web page in your Fieldpacket library.',
  phases: [
    { title: 'Build', detail: 'Apply the house design brief; write <root>/reports/<slug>.html plus the meta sidecar' },
    { title: 'Polish', detail: 'Adversarial QA for mobile responsiveness, content integrity, design fidelity, a11y; fix in place' },
    { title: 'Publish', detail: 'Rebuild the library index and verify the report is well formed' },
  ],
}

// ---- args (forgiving defaults so the workflow is easy to drive) ----
let _rawArgs = args
if (typeof _rawArgs === 'string') {
  try { _rawArgs = JSON.parse(_rawArgs) } catch (e) { _rawArgs = null }
}
const a = (typeof _rawArgs === 'object' && _rawArgs) ? _rawArgs : {}

const SRC = a.srcMd
if (!SRC) {
  log('ERROR: publish-report requires args.srcMd (absolute path to the markdown report).')
  return { error: 'missing args.srcMd' }
}

const SLUG = (a.slug || 'report-' + SRC.split('/').pop().replace(/\.md$/i, ''))
  .toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
const TITLE = a.title || SLUG
const SUBTITLE = a.subtitle || ''
const SUMMARY = a.summary || ''
const TAGS = Array.isArray(a.tags) ? a.tags : (a.tags ? [a.tags] : [])

// Library root (where reports/, meta/, index.html live) and the fieldpacket
// checkout that provides the CLI. Both are plain strings the agents expand.
const ROOT = a.root || '~/fieldpacket'
const FP = a.fieldpacketDir || '~/repos/fieldpacket'

const OUT = `${ROOT}/reports/${SLUG}.html`
const META = `${ROOT}/meta/${SLUG}.json`

const BRIEF = `
DESIGN DIRECTION — "Carpenter's Field Estimate / Job Ticket" (a warm workshop aesthetic). This is the house style; keep every report visually consistent with it.
Deliberately AVOID the three generic AI looks: (1) cream + high-contrast serif + terracotta, (2) near-black + acid-green accent, (3) broadsheet hairline columns.

Do NOT ship a plain article with headings, paragraphs, and basic tables. A report must feel like a custom designed field packet with multiple distinct HTML components.

PALETTE (use exactly these, named CSS vars):
- --ink #2B2118 (dark walnut text), --paper #ECE3D0 (kraft page bg), --surface #FBF8F1 (card panels),
- --barn #9E2B25 (muted barn-red accent), --pine #33453A (deep pine green secondary),
- --brass #C8943B (wheat/brass — emphasis ONLY on non-text or on dark bg), --brass-text #8A5A12 (AA-safe brass for small text on light bg),
- hairlines from ink at low opacity.

TYPOGRAPHY (Google Fonts <link>): "Bricolage Grotesque" (display/headings, restrained), "Newsreader" (editorial serif body), "Space Mono" (data, prices, labels, eyebrows — the signature).

SIGNATURE: pricing/figures rendered like a carpenter's ESTIMATE TICKET — left label, dotted leader line, right-aligned monospaced figure. An 8-point Pennsylvania-Dutch BARN STAR (inline SVG or CSS clip) as the section/divider/bullet motif (subtle). Hero states the report's single most characteristic finding as a stamped job-ticket header with key metadata.

REQUIRED VISUAL COMPONENTS:
- Topbar / masthead rail: compact brand mark + 2-4 metadata chips (base, date, sources, category, budget, region, etc.).
- Hero job ticket: bordered surface, subtle perforated top/bottom edge, oversized display H1, thesis paragraph with one highlighted phrase, and a "ticket strip" or stamped document number.
- Stamp grid: 3-5 KPI/recommendation cards immediately under the thesis. Use big display figures/labels for winner, budget, source count, price range, best use case, or verdict.
- Ticket metadata grid: 3-5 definition-list fields such as Method, Scope, Updated, Sources, Constraints, Audience.
- TOC: numbered, keyboard-accessible, sticky on desktop and collapsible on mobile. Use \`details/summary\` or a checkbox-label pattern; active section highlighting is preferred when inline JS is used.
- Section headers: each major section should have an eyebrow/section number and a barn-star or rule motif, not just a bare \`h2\`.
- Decision components: at least two of these, chosen for the content:
  * scorecards or recommendation cards,
  * estimate-ticket figure lists with dotted leaders,
  * comparison matrices,
  * "Best for / Avoid if" panels,
  * warning/pro-tip/source-quality callouts,
  * itinerary/timeline/phase blocks,
  * ranked cards with verdict stamps.
- Source treatment: citations/source links should be visually grouped in a final "Sources / audit trail" section and remain clickable.
- Micro-interactions: restrained reveal, active TOC, copy-link, table scroll hint, or to-top affordance. Must respect \`prefers-reduced-motion\`.

LAYOUT & QUALITY FLOOR:
- Single self-contained .html file. All CSS in one <style> block. Vanilla HTML/CSS only — NO frameworks, NO build step, NO external JS libs. Minimal vanilla inline JS only if it adds real value and degrades gracefully. The only permitted external request is the Google Fonts stylesheet.
- Mobile-first, fully responsive to 360px. Wide tables MUST be handled: wrap in a horizontally-scrollable container with a visible scroll affordance AND a sticky first column on small screens, OR transform rows into stacked label/value cards under ~640px. Never let a table overflow the viewport. Guard against horizontal page scroll (overflow-x:hidden on body + overflow-wrap).
- Sticky/floating TOC that works on desktop and collapses (keyboard-accessible) on mobile.
- Respect prefers-reduced-motion. Visible :focus-visible. AA contrast. Print stylesheet that expands link URLs.
- Restrained motion only (gentle load + subtle scroll reveals); over-animation reads as AI-generated.
- Density target: a serious report should usually exceed 20KB of HTML and should contain at least 8 distinct component classes beyond generic typography/table classes. Thin output is a failure even if the content is present.

The full standard lives at ${FP}/docs/visual-standard.md — read it if you need the rejection criteria.
`

phase('Build')
const build = await agent(
  `You are a senior frontend designer. Build a single gorgeous, mobile-responsive HTML report from a markdown source, for publication in a Fieldpacket library.

SOURCE MARKDOWN (read it fully first): ${SRC}
OUTPUT HTML (write the complete file here): ${OUT}
ALSO WRITE a sidecar metadata JSON here: ${META}
  with exactly these keys: {"slug":"${SLUG}","title":${JSON.stringify(TITLE)},"subtitle":${JSON.stringify(SUBTITLE)},"date":"<the report's research date in YYYY-MM-DD, or today if absent>","tags":${JSON.stringify(TAGS)},"summary":${JSON.stringify(SUMMARY || '')},"sources":<integer count of distinct source links in the report, best effort>,"method":"publish-report workflow"}
  If summary is empty, write a tight 1-2 sentence summary of the report. If tags is empty, infer 2-3 short tags.
  Create the parent directories first (mkdir -p) if they do not exist.

${BRIEF}

CONTENT REQUIREMENTS — preserve 100% of the report's substance: keep every section, table, row, dollar figure, phone number, and citation link verbatim. All source links clickable (target="_blank" rel="noopener"). Render checklists as real checkbox items. Do NOT summarize or drop rows — this is a reference document.

VISUAL ACCEPTANCE CHECK — before returning, explicitly inspect the output and confirm it includes: topbar chips, perforated/stamped hero, stamp grid, ticket metadata grid, numbered responsive TOC, at least two decision components, accessible table handling, final source/audit section, print CSS, and reduced-motion handling. If any is missing, fix the HTML before returning.

After writing both files, return ONLY: the output path, the fonts/colors used, the responsive-table approach, and approximate byte count. Do not paste the HTML back.`,
  { label: `build:${SLUG}`, phase: 'Build' }
)

phase('Polish')
const polish = await agent(
  `You are a meticulous frontend QA + design critic. A colleague built a single-file HTML report at: ${OUT}

Read it, then adversarially critique and FIX IT IN PLACE (Edit/Write on ${OUT}). Priority order:
1. MOBILE RESPONSIVENESS: at 360/414/768px every table must be usable (horizontal scroll + sticky first column, or stacked label/value cards under ~640px). Nothing may cause horizontal page scroll. Cap sticky-column width so it can't hide the data.
2. CONTENT INTEGRITY: confirm NO sections/rows/prices/phone numbers/source links were dropped vs the source markdown at ${SRC}. Restore anything missing. All external links target=_blank rel=noopener.
3. DESIGN FIDELITY to the brief — palette, the three fonts, the estimate-ticket signature (dotted leaders + Space Mono figures), barn-star markers actually present and tasteful. Reject and fix thin article-like pages that lack distinct components. Apply "remove one accessory": cut decoration that doesn't serve the report.
4. ACCESSIBILITY: keyboard focus visible, AA contrast (watch brass-on-light — use --brass-text for small text), prefers-reduced-motion respected, semantic heading order, print stylesheet sane.

${BRIEF}

Make edits directly. Return ONLY a concise list of problems found + fixes applied, and confirm the file is valid self-contained HTML (only external dep: Google Fonts).`,
  { label: `polish:${SLUG}`, phase: 'Polish' }
)

phase('Publish')
const publish = await agent(
  `You are publishing a report into a Fieldpacket library. Do exactly this, in order, using Bash:

1. Confirm ${OUT} and ${META} both exist and are non-empty (ls -l). If either is missing, STOP and report the problem.
2. Confirm the sidecar is valid JSON:
   \`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' ${META}\`
3. Rebuild the library index:
   \`FIELDPACKET_ROOT=${ROOT} ${FP}/bin/fieldpacket index\`
   and capture its output.
4. Verify the report is well formed and listed:
   \`FIELDPACKET_ROOT=${ROOT} ${FP}/bin/fieldpacket verify ${SLUG}\`
   Every line must read "ok". If any line reads FAIL, report it and stop.

Return ONLY: the index-build output, the verify output, and the report path ${OUT}.`,
  { label: `publish:${SLUG}`, phase: 'Publish' }
)

return { slug: SLUG, html: OUT, meta: META, root: ROOT, build, polish, publish }
