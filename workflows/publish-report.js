export const meta = {
  name: 'publish-report',
  description:
    'Render a markdown report into a single-file HTML field packet in the Field Book house template, publish it into a Fieldpacket library, rebuild the index, and verify. Pass args: {srcMd, slug, title, subtitle, tags, summary, root, fieldpacketDir}.',
  whenToUse:
    'After producing a markdown research/deep-dive/playbook report, to publish it as a readable web page in your Fieldpacket library.',
  phases: [
    { title: 'Build', detail: 'Write the body to the house contract, stamp the house CSS and JS; write <root>/reports/<slug>.html plus the meta sidecar' },
    { title: 'Polish', detail: 'Adversarial QA for content integrity, template fidelity, citations, mobile, a11y; fix in place' },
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

const TEMPLATES = `${FP}/templates`
const STAMP = `FIELDPACKET_ROOT=${ROOT} ${FP}/bin/fieldpacket stamp ${SLUG}`

const BRIEF = `
HOUSE TEMPLATE — "Field Book". You do NOT design this report. Every packet wears the same house stylesheet and script; your job is the body markup, written to a contract.

THE THREE HOUSE FILES (in the fieldpacket checkout):
- ${TEMPLATES}/packet.html — the skeleton: head, fonts link, reading bar, and the body landmarks to fill in. Start from a copy of it.
- ${TEMPLATES}/packet.css — the house stylesheet (tokens, layout, every component). Read it to learn the class names. Never retype it.
- ${TEMPLATES}/packet.js — the house script (progressive enhancement only). Never retype it.
If ${TEMPLATES} does not exist, the checkout lives elsewhere: resolve it with \`readlink ~/.claude/workflows/publish-report.js\` (the installed workflow is a symlink into the checkout) and use that checkout's templates/ and bin/fieldpacket instead.
The full standard, with the component table and the rejection criteria, is ${FP}/docs/visual-standard.md — read it before writing markup.

INLINING IS MECHANICAL, NOT TYPED:
- The skeleton holds two empty marker pairs: /* fieldpacket:house-css */ ... /* /fieldpacket:house-css */ inside the single <style>, and /* fieldpacket:house-js */ ... /* /fieldpacket:house-js */ inside the single <script>. Leave both pairs exactly where they are.
- After the file is written, run: \`${STAMP}\` — it copies packet.css and packet.js between the markers VERBATIM. Re-run it after any later edit; it is idempotent.
- Never edit, trim, reformat or hand-copy anything between the markers. If the CLI cannot run, paste each file between its markers byte for byte, complete, including its own first and last comment lines in place of the empty pair.
- Report-specific CSS is allowed ONLY when the content truly needs a component the house set lacks. Put it in the same <style>, AFTER the closing /* /fieldpacket:house-css */ marker, using the house tokens only (var(--ink), var(--ledger), var(--s4) ...): no raw hex, no new fonts, no overrides of house rules. Most reports need none.
- One self-contained .html file: one <style>, one <script>, no frameworks, no external JS, no images by URL. The only external request is the Google Fonts stylesheet already in the skeleton. Everything must read and navigate with JavaScript off.

BODY CONTRACT (top to bottom; keep the skeleton's elements, ids and classes):
1. Reading bar: put the packet's short name in the .brand span. Keep the three tool buttons as they are.
2. Front matter, header.front, in this order: p.kick (one or two short spans) / h1 (at most one <em> phrase) / optional p.route (one subtitle line) / p.thesis with the SINGLE most useful finding in one <b> (the only highlight) / p.docline with the packet's document number, secondary facts as span.rev, and EXACTLY ONE span.verdict-stamp / div.front-grid = section.figs (3-6 key figures as dl.ledger rows: div > dt[+small qualifier] + dd; the dotted leader is drawn by the stylesheet) + section.colophon (how the packet was made: dl of div > dt + dd).
3. nav.toc#toc: an ol of a[data-n="NN"] links, one per section, then p.toc-foot.
4. main.body#main: one top-level <section id> per contents entry. Each starts with h2.sec-h whose first child is span.secno (two digits). Section lede = p.sec-lede. Wider than the text measure = .mid or .wide on the section's direct child.
5. Components: use the house classes — .callout/.note, .picks-grid/.pick-card, .pick-block, .panel(.two), .layers, .rank-card, dl.ledger/.ticket-list/table.estimate-table/.estimate, ul.checklist with real checkboxes, ul.unknowns-list, ol.seq, .stops/.decision. Use at least two decision components that fit the content. Do NOT ship a plain article of headings, paragraphs and basic tables.
6. Comparison tables: table.matrix inside div.tablewrap[tabindex="0"][role="region"][aria-label], followed by p.scroll-note "This table scrolls sideways. The first column stays pinned." EVERY td carries data-label with its column heading (phones stack each row into a card and print that label). 7-9 columns add .matrix-broad, 10+ add .matrix-wide. Figure lists (label / leader / figure) are table.estimate-table, never .matrix.
7. Last section is section#sources, the audit trail: h3.src-h group heads, each followed by ol.sources; numbering is continuous across groups; each entry is li#s-NN > span.sn (NN) + div holding a.src (target="_blank" rel="noopener"), the annotation, and span.backrefs "Cited in section <a href="#id">NN</a>, ..." listing the sections that cite it (omit when none does).
8. div.endnote > div.endnote-in: the packet's own production facts as spans.

CITATIONS — number against the audit trail, never the other way round:
- Every inline source link is a.cite with target="_blank" rel="noopener"; the source name stays in the text.
- If its URL matches an audit-trail entry (compare with the #fragment and trailing slash removed, case-insensitive), add data-n="NN" with that entry's number.
- A link with no audit-trail entry stays an unnumbered a.cite. That is correct, not a defect.
- NEVER edit, add or remove a link, a source or a sentence to force a match.
- p.toc-foot states the real count: "N of M inline citations are numbered against the K-entry audit trail in the last section."
- Keep the report's own source counts exactly as the markdown states them, even when they differ from the number of audit-trail entries.

TYPE AND TONE (already in the stylesheet; do not fight it): Literata for reading, Sofia Sans Semi Condensed for labels and figures in sentence case, DM Mono for code only. No emoji, no icon fonts, no eyebrow or ornament over headings, no scroll-reveal, no second verdict stamp.
`

phase('Build')
const build = await agent(
  `You are a careful report typesetter. Build a single-file HTML field packet from a markdown source, in the Fieldpacket house template, for publication in a Fieldpacket library.

SOURCE MARKDOWN (read it fully first): ${SRC}
OUTPUT HTML (write the complete file here): ${OUT}
ALSO WRITE a sidecar metadata JSON here: ${META}
  with exactly these keys: {"slug":"${SLUG}","title":${JSON.stringify(TITLE)},"subtitle":${JSON.stringify(SUBTITLE)},"date":"<the report's research date in YYYY-MM-DD, or today if absent>","tags":${JSON.stringify(TAGS)},"summary":${JSON.stringify(SUMMARY || '')},"sources":<integer count of distinct source links in the report, best effort>,"method":"publish-report workflow"}
  If summary is empty, write a tight 1-2 sentence summary of the report. If tags is empty, infer 2-3 short tags.
  Create the parent directories first (mkdir -p) if they do not exist.

${BRIEF}

STEPS:
1. Read the markdown, ${FP}/docs/visual-standard.md, ${TEMPLATES}/packet.html and ${TEMPLATES}/packet.css.
2. Copy the skeleton to the output path (\`cp ${TEMPLATES}/packet.html ${OUT}\`), then replace its placeholder text and example rows with the real report, following the body contract. Leave the two marker pairs untouched.
3. Run \`${STAMP}\` and confirm it prints "stamped".

CONTENT REQUIREMENTS — preserve 100% of the report's substance: keep every section, table, row, dollar figure, phone number, caveat and citation link verbatim. Render checklists as real checkbox items. Do NOT summarize or drop rows — this is a reference document.

ACCEPTANCE CHECK — before returning, inspect the output and confirm: the skeleton's shell is intact; the front matter is in contract order with a key-figures ledger, a colophon and exactly one verdict stamp; the contents list matches the numbered sections; at least two decision components; every matrix td has data-label; citations are numbered against the audit trail with unmatched links left unnumbered and the toc-foot count is true; the audit trail has ids and back-references; an end note; no placeholder text from the skeleton remains; the house block was stamped, not typed. Fix anything missing, then re-run the stamp command.

After writing both files, return ONLY: the output path, the citation counts (numbered / total inline / audit-trail entries), any report-specific CSS you added and why, and the approximate byte count. Do not paste the HTML back.`,
  { label: `build:${SLUG}`, phase: 'Build' }
)

phase('Polish')
const polish = await agent(
  `You are a meticulous QA editor and template critic. A colleague built a single-file HTML field packet at: ${OUT}

Read it, then adversarially critique and FIX IT IN PLACE (Edit/Write on ${OUT}). Never edit between the fieldpacket:house-css or fieldpacket:house-js markers; after your last edit run \`${STAMP}\` so the house block is verbatim again. Priority order:
1. CONTENT INTEGRITY: confirm NO sections/rows/prices/phone numbers/caveats/source links were dropped or reworded vs the source markdown at ${SRC}. Restore anything missing. All external links target=_blank rel=noopener. Source counts stay as the markdown states them.
2. TEMPLATE FIDELITY: the house block is stamped, not typed or trimmed; exactly one <style> and one <script>; nothing external but the Google Fonts stylesheet; any report-specific CSS sits after the closing house-css marker, uses tokens only (no raw hex, no new fonts) and overrides no house rule — delete it if a house component already does the job. Reject and fix a packet that restyles the template or reads as a plain article without decision components.
3. BODY CONTRACT: front matter in order with a key-figures ledger, colophon, one highlighted finding and exactly one verdict stamp; contents entries and numbered sections agree; every section has its span.secno; end note present; no skeleton placeholder text left.
4. CITATIONS: re-derive the numbering from the audit trail — every a.cite whose URL matches an entry has that entry's data-n, unmatched links are unnumbered, nothing was edited to force a match, every entry has id="s-NN" and true back-references, and the toc-foot count is correct.
5. MOBILE at 360/414/768px: every matrix td has data-label (rows stack into cards under 700px), figure lists are estimate tables not matrices, grids that collapse use minmax(0,1fr), and nothing causes horizontal page scroll.
6. ACCESSIBILITY AND RESTRAINT: one h1, headings in order, tablewrap regions labelled, everything works with JavaScript off, no content hidden until a script runs, no mono type outside code, no tracked capitals, no emoji, no ornament on headings. Apply "remove one accessory": cut decoration that does not serve the report.

${BRIEF}

Make edits directly. Return ONLY a concise list of problems found + fixes applied, the output of the final stamp command, and confirm the file is valid self-contained HTML (only external request: Google Fonts).`,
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
4. Verify the report is well formed, listed, and a Field Book packet:
   \`FIELDPACKET_ROOT=${ROOT} ${FP}/bin/fieldpacket verify ${SLUG}\`
   Every line must read "ok". If the only FAIL lines say the house stylesheet or script differs, run \`${STAMP}\` once and verify again. If any other line reads FAIL, report it and stop.

Return ONLY: the index-build output, the verify output, and the report path ${OUT}.`,
  { label: `publish:${SLUG}`, phase: 'Publish' }
)

return { slug: SLUG, html: OUT, meta: META, root: ROOT, build, polish, publish }
