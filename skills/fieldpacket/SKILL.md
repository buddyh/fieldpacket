---
name: fieldpacket
description: Use for the research-to-report workflow — researching a topic into a deep-dive report and publishing it as a Fieldpacket field packet. Covers publishing markdown to HTML via the publish-report workflow, library index rebuilds, report verification, rescuing partial publishes, serving the library, and report PDFs.
---

# Fieldpacket

Fieldpacket is the **research-to-report workflow**: research a topic properly,
then publish the result as a self-contained field packet, set in the house
template, in the user's library.

It is **agent-driven** — you do the research and you write each report's markup
to the house contract. You do not design a report: the house stylesheet and
script are inlined verbatim. The CLI is the deterministic half — it stamps the
house files into a packet, builds the library index, serves it, renders PDFs,
and verifies the result. There are no API keys; your coding-agent session is
the engine.

## System Map

- Toolkit checkout: `<fieldpacket-dir>` (this repo, e.g. `~/repos/fieldpacket`)
- Library root: `$FIELDPACKET_ROOT` (default `~/fieldpacket`)
- Source markdown: `$FIELDPACKET_ROOT/source/<slug>.md`
- Published HTML: `$FIELDPACKET_ROOT/reports/<slug>.html`
- Metadata sidecar: `$FIELDPACKET_ROOT/meta/<slug>.json`
- Library index: `$FIELDPACKET_ROOT/index.html`
- CLI: `<fieldpacket-dir>/bin/fieldpacket`
- House template: `<fieldpacket-dir>/templates/` (`packet.html` skeleton,
  `packet.css`, `packet.js`)
- Index builder: `<fieldpacket-dir>/src/index.ts`
- PDF renderer: `<fieldpacket-dir>/src/pdf.ts`
- Publish workflow: `<fieldpacket-dir>/workflows/publish-report.js`
- PDF workflow: `<fieldpacket-dir>/workflows/report-to-pdf.js`

## Read First

For publishing tasks, read only what you need:

- The Field Book standard and body contract:
  `<fieldpacket-dir>/docs/visual-standard.md`
- The skeleton to start from: `<fieldpacket-dir>/templates/packet.html`
- Build/polish brief: `<fieldpacket-dir>/workflows/publish-report.js`
- Research method: the `deep-dive` skill

## Research Workflow

For a new deep-dive or product report:

1. Set the research tier:
   - **Focused**: narrow comparison, 5-7 subtopics, 40-60 sources.
   - **Standard**: normal report work, 7-9 subtopics, 60-80 sources.
   - **Comprehensive**: broad landscape, 9-12 subtopics, 80-100+ sources.
2. Decompose the topic into distinct angles before searching: current state,
   major contenders, primary specs, price/value, reviews and complaints,
   alternatives, limitations, buyer fit, and future direction where relevant.
3. Run parallel research agents by subtopic. Each gathers 8-15 high-quality
   sources, annotates what each source uniquely contributed, and calls out
   contradictions or uncertainty.
4. Audit the raw research before synthesis: source count, source quality,
   contradictions, duplicate authoritative sources, and thin subtopics.
5. Synthesize the final markdown yourself into a decision-grade report. Do not
   concatenate subtopic notes.
6. Prefer high-quality current sources: manufacturer pages, primary docs and
   specs, professional reviews, retailers, credible forums where useful.
7. Include recommendations, comparison criteria, tradeoffs, who should buy or
   avoid, price/value notes, caveats, source links, and a clear final call.
8. Preserve auditable source links; flag uncertainty where sources disagree.
9. Avoid thin affiliate-listicle output.

The `deep-dive` skill carries the full method, including agent prompt templates
and per-tier word and source targets.

## Publish Workflow

Preferred contract:

```js
Workflow({
  name: 'publish-report',
  args: {
    srcMd: '/absolute/path/to/report.md',
    slug: 'report-slug',
    title: 'Report title',
    subtitle: 'Short subtitle',
    tags: ['tag-one', 'tag-two'],
    summary: 'One or two sentence summary',
    root: '~/fieldpacket',
    fieldpacketDir: '~/repos/fieldpacket'
  }
})
```

If workflow invocation is unavailable, implement the same contract manually:

1. Read `docs/visual-standard.md`.
2. Read `workflows/publish-report.js` for the current build/polish brief.
3. Copy `templates/packet.html` to `$FIELDPACKET_ROOT/reports/<slug>.html` and
   replace its placeholder text with the report, following the body contract.
   Leave the two empty marker pairs (`fieldpacket:house-css`,
   `fieldpacket:house-js`) exactly where they are.
4. Run `fieldpacket stamp <slug>`. It inlines `templates/packet.css` and
   `templates/packet.js` between the markers, verbatim. Never type or edit
   that block by hand; re-run the command after any later edit.
5. Write the sidecar JSON to `$FIELDPACKET_ROOT/meta/<slug>.json` with:
   `slug`, `title`, `subtitle`, `date`, `tags`, `summary`, `sources`, `method`.
6. Run the adversarial polish pass over the HTML yourself (content integrity vs
   the markdown, template fidelity, citation numbering, mobile tables,
   accessibility), then stamp again.
7. Rebuild and verify:

```bash
fieldpacket index
fieldpacket verify <slug>
```

Do not mark a report complete until the HTML exists, the sidecar is valid JSON,
the index is rebuilt, and `fieldpacket verify <slug>` prints `ok` on every line.

## Visual Standard

Every report wears the house template, "Field Book": bond paper, ledger green
for figures and tables, a double red margin rule, Literata for reading, Sofia
Sans Semi Condensed for labels and figures, DM Mono for code only.

- **One file.** One `<style>`, one inline `<script>`, no external JS, no images
  by URL. The only external request is the Google Fonts stylesheet.
- **The house block is verbatim.** `fieldpacket stamp` writes it; nobody edits
  it inside a packet. Report-specific CSS goes after the closing
  `/* /fieldpacket:house-css */` marker, only when the content needs a
  component the house set lacks, with tokens only (no raw hex, no new fonts).
- **Works with JavaScript off.** The house script only enhances: contents,
  reading progress, the source-names toggle, print.
- **Body contract.** Front matter in order (kicker, title, thesis with one
  highlighted finding, document line with exactly one verdict stamp, key-figures
  ledger, colophon); numbered contents; numbered sections; an audit trail as
  the last section; an end note.
- **Citations follow the audit trail.** An inline citation whose URL matches an
  audit-trail entry carries that entry's number; a link with no entry stays
  unnumbered. Never alter a link, a source or a sentence to force a match, and
  keep the report's own source counts.
- **Tables.** Every comparison-matrix cell carries `data-label`, so rows stack
  into cards on a phone. No horizontal page scroll at 360px.
- **Substance.** At least two decision components that fit the content. Thin
  article-style output is a failure even when the content is correct.

Full standard, component table and rejection criteria:
`docs/visual-standard.md`.

## Rescue Workflow

For a stalled or partial publish:

1. Check what exists: source markdown, HTML, sidecar, index entry.
2. If the markdown exists but HTML/meta are missing, re-run only the
   render/index/verify steps — do not redo the research.
3. Preserve the original slug unless the user asks for a new version.

```bash
fieldpacket list
fieldpacket verify <slug>
ls -l "$FIELDPACKET_ROOT/reports/<slug>.html" "$FIELDPACKET_ROOT/meta/<slug>.json"
```

## Serving

```bash
fieldpacket serve          # http://127.0.0.1:8110
fieldpacket serve 9000     # custom port
```

The library is plain static files, so it can also be uploaded to any static
host. Publish `index.html`, `reports/`, and `meta/`; leave `source/` and `pdf/`
out unless you intend them to be public.

## PDF Export

```bash
fieldpacket pdf <slug>        # default 900px width
fieldpacket pdf <slug> 1200   # wider render
```

Renders via puppeteer-core plus a local Chrome/Chromium as a faithful single
continuous page, preserving on-screen styling, with the contents list in the
flow and the sticky reading bar unpinned. Set `FIELDPACKET_CHROME` if Chrome is
not auto-detected.

## Completion Note

Report completion should include:

- The report path (and local URL if serving)
- The strongest recommendation or headline finding
- Files written or changed
- Source count
- Verification result (`fieldpacket verify <slug>` all `ok`)
