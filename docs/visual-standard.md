# Fieldpacket visual standard: Field Book

The house style for every published report, and the quality bar the build and
polish passes are held to. It is what separates a *field packet* from a plain
article with headings and tables.

A packet is not designed from scratch. It is **body markup written to a
contract**, wearing a **house stylesheet and script that are inlined verbatim**:

| File | What it is |
| --- | --- |
| `templates/packet.css` | The house stylesheet: tokens, layout, every component. |
| `templates/packet.js` | The house script: progressive enhancement only. |
| `templates/packet.html` | The skeleton: head, reading bar, and the body landmarks to fill in. |

`fieldpacket stamp <slug>` copies the two house files into a packet between
their marker comments, byte for byte. `fieldpacket verify <slug>` fails a packet
whose house block is missing or has drifted. Nobody, agent or human, edits the
house block inside a packet; change the file in `templates/` and re-stamp.

## Direction

- **Purpose.** A packet is read once and then re-used as a reference. The
  headline finding comes first; everything after it is there to be checked.
- **Tone.** Weatherproof, itemized, level-headed. A surveyor's field book, not
  a brochure.
- **Reference.** An engineer's eye-ease field book (pale green ledger paper, a
  double red margin rule, ruled columns) crossed with a long-read book page
  (one serif, a real measure, quiet citations).
- **The one risk.** Ledger green instead of white, cream or black, and a double
  red margin rule running the full height of the report with the section
  numbers written in the margin. Nothing else is allowed to shout.

Deliberately **avoid** the generic AI looks: cream + high-contrast serif +
terracotta; near-black + acid-green accent; broadsheet hairline columns.

## Tokens

Every color is a CSS custom property in the `:root` block of
`templates/packet.css`. No raw hex anywhere else, including report-specific CSS.

| Token | Value | Where it goes | Never |
| --- | --- | --- | --- |
| `--bond` | `#F6F8F1` | Reading paper: the page ground | |
| `--sheet` | `#FCFDFA` | A sheet lying on the page: callouts, cards | As the page ground |
| `--ledger` | `#DDE8D5` | Ledger green: key figures, figure lists, tables | Behind long running text |
| `--ledger-2` | `#CBDAC3` | Ledger rule lines, table row hover | Behind `--red` text (4.2:1); use `--red-deep` |
| `--hair` | `#C5D0BF` | Hairlines on bond | |
| `--ink` | `#15211B` | Text, strong 2px rules | |
| `--graphite` | `#45544B` | Secondary text, citations, labels | |
| `--leader` | `#8FA093` | Dotted leaders and other non-text marks | Text (2.6:1) |
| `--pine` / `--pine-2` / `--pine-line` | `#1C2F26` / `#263D31` / `#3D5747` | The one dark surface: the winner card | A second dark surface |
| `--on-pine` / `--on-pine-muted` | `#E4EEDD` / `#A8BCAC` | Text on pine | |
| `--red` | `#B3312A` | Ruling red: margin rule, section numbers, citation numbers, "avoid" | Large fills |
| `--red-deep` | `#8E231E` | Hover, and red text that sits on ledger | |
| `--red-on-pine` | `#E46E62` | Red marks on pine (non-text) | Text |
| `--mark` | `#F2E164` | Highlighter: the one highlighted finding; key labels on pine | UI fills, buttons |

Contrast (WCAG): ink on bond 15.5, ink on ledger 13.1, graphite on bond 7.5,
graphite on ledger 6.3, graphite on ledger-2 5.5, red on bond 5.8, red on sheet
6.1, red on ledger 4.9, red-deep on ledger 6.9, on-pine on pine 11.8, mark on
pine 10.6. All body and label text clears AA. Two pairings do not, and are the
ones to watch: `--red` on `--ledger-2`, and `--leader` as text on anything.

Spacing is a 4px scale (`--s1` to `--s9`: 4, 8, 12, 16, 24, 32, 48, 72, 112).
Radius is 2px (`--r1`). No pills. The one shadow belongs to the fold-down
contents panel; components do not cast shadows.

## Type

Three faces, loaded from the Google Fonts stylesheet, each with offline
fallbacks in its token so a packet still reads with no network.

- **Literata** (`--serif`; optical sizes, 300 to 800, italics): the voice.
  Headlines at 600, body at 400.
- **Sofia Sans Semi Condensed** (`--sans`; 400 to 700): labels, contents,
  tables, figures, citations, the reading bar. Sentence case, never tracked
  capitals.
- **DM Mono** (`--mono`): commands, paths and code **only**. Never for labels,
  figures or metadata.

Scale: 13 / 15 / 17 / 19 (body) / 23 / 32 / 46. Title `clamp(34px, 5vw, 66px)`.
Body is 19px / 1.6 (18px under 820). Figures use lining tabular numerals.

## The packet body contract

Start from `templates/packet.html`. Top to bottom:

**Shell (from the skeleton, not redesigned).** A skip link; the sticky reading
bar (`header.bar`: the star mark, the packet's short name, and three script-only
tools: Contents, Source names, Print) with a 3px reading-progress line.

**1. Front matter** — `<header class="front pk-wrap">`, in this order:

1. `p.kick`: one or two short kicker spans (what kind of report, how it was run).
2. `h1`: the title. At most one phrase in `<em>`.
3. Optional `p.route`: one subtitle or route line.
4. `p.thesis`: the thesis, with the **single most useful finding** in one `<b>`.
   That `<b>` is the only highlighter in the front matter.
5. `p.docline`: the packet's own document number, any secondary facts as
   `span.rev`, and **exactly one** `span.verdict-stamp`. The stamp is the only
   rotated element in the packet and there is never a second one.
6. `div.front-grid` holding two sections:
   - `section.figs`: **key figures** as `dl.ledger`. Each row is a `div` with a
     `dt` (label, optional `<small>` qualifier) and a `dd` (the figure). The
     stylesheet draws the dotted leader between them. Three to six rows.
   - `section.colophon`: **how this packet was made**, as a plain `dl` of
     `div > dt + dd` (Method, Scope, Research date, Sources, Audience, ...).

**2. Contents and body** — `<div class="report pk-wrap">` holding:

- `nav.toc#toc`: an `ol` of `a[data-n]` (two-digit section number), one per
  section, then `p.toc-foot` stating how many inline citations are numbered,
  for example "82 of 83 inline citations are numbered against the 66-entry
  audit trail in the last section."
- `main.body#main`: one top-level `<section id>` per contents entry, in order.

**3. Numbered sections.** Each section starts with `h2.sec-h` whose first child
is `span.secno` (two digits, matching the contents). A section lede is
`p.sec-lede`. Sub-heads are `h3`; a minor run-in head is `h4` or `h3.minor`.
Nothing gets an eyebrow, an icon or a decorative rule of its own.

**4. Citations.** Every inline source link is `a.cite` with
`target="_blank" rel="noopener"`. The source name stays in the text. A citation
whose URL matches an audit-trail entry also carries `data-n` with that entry's
two-digit number, which the stylesheet prints as a red superscript. Match on the
URL with its fragment and trailing slash removed, case-insensitively.

- A link with **no** audit-trail entry stays an unnumbered quiet link.
- **Never** edit, add or remove a link, a source or a sentence to force a match.
- Keep the report's own source counts exactly as the research states them, even
  when they differ from the number of audit-trail entries (a report can say "90
  sources audited" and list 66).

**5. The audit trail.** The last section is `section#sources`. Group heads are
`h3.src-h`; each group is an `ol.sources`. Numbering is continuous across
groups. Each entry is:

```html
<li id="s-07"><span class="sn">07</span><div>
  <a class="src" href="..." target="_blank" rel="noopener">Source name</a> — what it contributed.
  <span class="backrefs">Cited in section <a href="#methodology">02</a>, <a href="#picks">09</a></span>
</div></li>
```

`span.backrefs` lists every section that cites the entry and is omitted when
none does.

**6. Tables.** Two kinds, never mixed:

- **Comparison matrices** are `table.matrix` inside
  `div.tablewrap[tabindex="0"][role="region"][aria-label]`, followed by
  `p.scroll-note` ("This table scrolls sideways. The first column stays
  pinned."). **Every `td` carries `data-label`** with its column heading: under
  700px each row becomes a stacked card and that attribute is what prints the
  label, so there is no sideways scroll on a phone. Seven to nine columns add
  `.matrix-broad`; ten or more add `.matrix-wide`. A caption is `p.tcap` before
  the wrap.
- **Figure lists** (label, dotted leader, figure) are `table.estimate-table`
  with `td.e-label`, `td.e-dots`, `td.e-value` cells, or the `div` forms below.

**7. End note.** `<div class="endnote pk-wrap">` with `div.endnote-in` holding
the packet's own production facts as spans: document number and name, research
date, source count, method.

Anything wider than the measure takes `.mid` (880px) or `.wide` (the full
column) on the element that is a direct child of the section.

### Component classes

The house stylesheet already covers these. Use them before inventing anything.

| Need | Markup |
| --- | --- |
| Callout, warning, tip | `.callout` (+ `.warn`) with `.callout-label`; `.note` (+ `.tip` / `.warn` / `.closed`) with `.tag`; `blockquote` |
| Summary picks | `.picks-grid` of `.pick-card` (+ `.winner` / `.avoid`) with `.pick-card-label`, `-name`, `-note` |
| Long-form verdicts | `.pick-block` (+ `.win` / `.avoid`) |
| Best for / avoid if | `.panels` of `.panel.best` / `.panel.avoid`; or one `.panel.two` with two `.pcol` |
| Layered stack | `.layers` of `.layer-item` (`.lnum`, `.lname`, `.lmeta`, `.lflag`) |
| Ranked cards | `.rank-grid` of `.rank-card` (`.rank-head`, `.rank-metrics`, `.verdict`) |
| Figure ledgers | `dl.ledger`; `.ticket-list` with `.fig-cat` and `.fig-row`; `table.estimate-table`; `.estimate` with `.estimate-hd` and `.erow` rows (`.lbl`, `.leader`, `.fig`) |
| Checklists | `ul.checklist` or `ul.chk` of `li > input[type=checkbox] + label` (real checkboxes) |
| Uncertainty ledger | `ul.unknowns-list` |
| Bulleted emphasis | `ul.starlist` (+ `.pine`); plain `ul` / `ol` directly in a section are styled already |
| Sequences and routes | `ol.seq`; `.stops` of `.stop`; `.decision` with `.forks`; `.mark` chips |
| Table details | `.badge`, `.crit-rank`, `td.num`, `td.td-verdict`, `.zone-name` |

**Report-specific CSS** is allowed only when the content truly needs a
component this set lacks. It goes in the same `<style>` element, **after** the
closing `/* /fieldpacket:house-css */` marker, uses tokens only (no raw hex, no
new fonts), and never overrides a house rule.

## Layout rules

- **Measure.** Running text is capped at `--measure` (45.5rem, about 66
  characters), a fixed length so headings, ledes and lists share one right edge.
- **Contents rail.** A 236px sticky rail left of the text on wide screens. At
  1100px and below it folds into the reading bar's Contents button; without
  script it stays in the flow above the body.
- **Double red margin rule.** Runs the full height of the body between the rail
  and the text, with the section number hanging left of it. Under 700px it
  becomes a double red rule above each section heading.
- **Grids.** Any grid that collapses to one column uses `minmax(0, 1fr)`, never
  bare `1fr`, so a `pre` or a table cannot widen the page on a phone.
- **No page scroll at 360px.** Nothing may cause horizontal page scroll. Wide
  matrices scroll inside their own region on desktop and stack on a phone.
- **One file.** A packet is one self-contained `.html` file with all CSS in one
  `<style>` element and one inline `<script>`. No frameworks, no build step, no
  external JS, no images by URL. The only external request is the Google Fonts
  stylesheet.

## Script

The house script is progressive enhancement and nothing else: the reading
progress line, the current section in the contents, the fold-down contents
panel, the "Source names" toggle (full names or numbers only), Print,
copy-link buttons, and the note under a table that really scrolls. **Everything
must work with JavaScript off**: the tools are hidden, the contents list sits in
the flow, citations show their names and numbers, and every link works.

## Motion

Response only: 140ms color changes on hover and the progress line. No load
animation and no scroll reveal: content is never hidden waiting for a script.
`prefers-reduced-motion` removes the transitions and the smooth scroll.

## Print

The print stylesheet drops the reading bar, the contents and the script-only
controls, sets type in points, and avoids breaks inside cards, ledger rows and
table rows. Numbered citations collapse to `[n]`; the audit trail prints every
URL in full, and an unnumbered link prints its URL inline.

## Accessibility

- AA contrast for all text (see Tokens for the two pairings to avoid).
- Visible `:focus-visible` (a 3px ink outline; mark-yellow on pine).
- A skip link to `#main`; one `h1`; headings in order.
- Table regions are focusable and labelled; matrices keep their `thead`.
- Controls are real `button`s with accessible names; state is in
  `aria-expanded` / `aria-pressed` / `aria-current`, not in color alone.
- Icons are inline SVG. No emoji, no icon fonts.

## Density and substance

- A serious report should usually exceed **20KB of body markup**, on top of the
  house block.
- It should use at least **two decision components** chosen to fit the content
  (picks, verdict blocks, matrices, figure ledgers, best-for/avoid-if panels,
  checklists, an uncertainty ledger), not one table and paragraphs.
- Thin article-style output is a failure **even when the content is correct**.

## Content integrity

Preserve 100% of the source markdown's substance. Every section, table, row,
dollar figure, phone number, caveat and citation survives into the HTML,
verbatim. Checklists become real checkbox items. Never summarize or drop rows:
a packet is a reference document, not a recap.

## Rejection criteria

Send a packet back to polish if any of these are true:

- `fieldpacket verify <slug>` prints a `FAIL` line.
- The house stylesheet or script was edited, re-typed or partly copied instead
  of stamped; or the packet has more than one `<style>` or `<script>` element;
  or it requests anything besides the Google Fonts stylesheet.
- It restyles the template: its own palette, fonts, hero, cards-with-shadows,
  or report-specific CSS that uses raw hex or overrides a house rule.
- The front matter is out of order, has no key-figures ledger, or carries zero
  or several verdict stamps, or highlights more than one finding.
- A section is missing its number, or the contents and the sections disagree.
- A citation was renumbered by hand, a link or source was changed to force a
  match, an audit-trail entry has no `id`, or the `toc-foot` count is wrong.
- A matrix `td` lacks `data-label`, a table overflows or is unusable at 360px,
  or anything causes horizontal page scroll.
- Any section, row, price, caveat or source link from the markdown is missing,
  or a source count was "corrected".
- It reads as a plain article: headings, paragraphs, basic tables, nothing else.
- Mono type on anything but code; tracked capitals on labels; an eyebrow, icon
  or ornament on every heading; emoji.
- Content that is hidden until a script runs, motion that ignores
  `prefers-reduced-motion`, or a control that does nothing without script but
  is still shown.
- Decoration that does not clarify the report. Apply "remove one accessory":
  cut the element that serves the least purpose.
