# Fieldpacket visual standard

The house style for every published report. This is the quality bar the build
and polish passes are held to — it is what separates a *field packet* from a
plain article with headings and tables.

## The look: carpenter's field estimate / job ticket

A warm workshop aesthetic. A report should read like a document a tradesperson
would hand you: stamped, itemized, and built to be trusted.

Deliberately **avoid** the three generic AI looks:

1. cream + high-contrast serif + terracotta,
2. near-black + acid-green accent,
3. broadsheet hairline columns.

## Palette

Use exactly these, as named CSS custom properties:

| Token | Value | Role |
| --- | --- | --- |
| `--ink` | `#2B2118` | dark walnut text |
| `--paper` | `#ECE3D0` | kraft page background |
| `--surface` | `#FBF8F1` | card and panel surfaces |
| `--barn` | `#9E2B25` | muted barn-red accent |
| `--pine` | `#33453A` | deep pine green secondary |
| `--brass` | `#C8943B` | wheat/brass — non-text or on dark only |
| `--brass-text` | `#8A5A12` | AA-safe brass for small text on light |

Hairlines are `--ink` at low opacity. Never use `--brass` for small text on a
light background; that is what `--brass-text` exists for.

## Typography

Three faces, loaded from Google Fonts:

- **Bricolage Grotesque** — display and headings, used restrainedly.
- **Newsreader** — editorial serif body copy.
- **Space Mono** — the signature: data, prices, labels, eyebrows, metadata.

Fonts must degrade to sensible system fallbacks so a report still reads offline.

## Signature devices

- **Estimate ticket figures.** Prices and key numbers render like a carpenter's
  estimate: left label, dotted leader line, right-aligned monospaced figure.
- **8-point Pennsylvania-Dutch barn star.** Inline SVG or CSS clip, used subtly
  as the section, divider, or bullet motif.
- **Stamped hero.** The single most characteristic finding, presented as a
  stamped job-ticket header with key metadata and a document number.

## Minimum component set

Every serious report includes all of these:

- **Topbar / masthead rail** — compact brand mark plus 2–4 metadata chips
  (date, sources, category, budget, region, base — whatever fits the report).
- **Hero job ticket** — bordered surface, subtle perforated top/bottom edge,
  oversized display `h1`, thesis paragraph with one highlighted phrase, and a
  ticket strip or stamped document number.
- **Stamp grid** — 3–5 KPI or recommendation cards directly under the thesis,
  with big display figures: winner, budget, source count, price range, verdict.
- **Ticket metadata grid** — 3–5 definition-list fields such as Method, Scope,
  Updated, Sources, Constraints, Audience.
- **Numbered TOC** — keyboard accessible, sticky on desktop, collapsible on
  mobile (`details`/`summary` or a checkbox-label pattern). Active-section
  highlighting preferred where inline JS is used.
- **Section headers** — each major section carries an eyebrow/section number
  and a barn-star or rule motif, never a bare `h2`.
- **At least two decision components**, chosen to fit the content:
  - scorecards or recommendation cards,
  - estimate-ticket figure lists with dotted leaders,
  - comparison matrices,
  - "Best for / Avoid if" panels,
  - warning / pro-tip / source-quality callouts,
  - itinerary, timeline, or phase blocks,
  - ranked cards with verdict stamps.
- **Sources / audit trail** — citations grouped in a final section, all links
  clickable, `target="_blank" rel="noopener"`.
- **Micro-interactions** — restrained reveal, active TOC, copy-link, table
  scroll hint, or to-top affordance. All must respect `prefers-reduced-motion`.

## Layout and quality floor

- **Single self-contained `.html` file.** All CSS in one `<style>` block.
  Vanilla HTML/CSS only — no frameworks, no build step, no external JS
  libraries. Minimal vanilla inline JS only where it earns its place, and it
  must degrade gracefully. The only permitted external request is the Google
  Fonts stylesheet.
- **Mobile-first, responsive to 360px.** Wide tables must be handled: wrap in a
  horizontally scrollable container with a visible scroll affordance *and* a
  sticky first column on small screens, or transform rows into stacked
  label/value cards under ~640px. A table must never overflow the viewport.
  Guard against horizontal page scroll (`overflow-x:hidden` on body plus
  `overflow-wrap`).
- **Accessibility.** Visible `:focus-visible`, AA contrast, semantic heading
  order, `prefers-reduced-motion` honored.
- **Print stylesheet** that expands link URLs and drops chrome.
- **Restrained motion.** Gentle load and subtle scroll reveals only;
  over-animation reads as machine-generated.

## Density target

- A serious report should usually exceed **20KB of HTML**.
- It should contain at least **eight distinct component classes** beyond
  generic typography and table classes.
- Thin output is a failure **even when the content is correct**.

## Content integrity

Preserve 100% of the source markdown's substance. Every section, table, row,
dollar figure, phone number, caveat, and citation survives into the HTML,
verbatim. Checklists become real checkbox items. Never summarize or drop rows —
a report is a reference document, not a recap.

## Rejection criteria

Send a report back to polish if any of these are true:

- It reads as a plain article: headings, paragraphs, basic tables, nothing else.
- Fewer than two decision components.
- A table overflows or is unusable at 360px.
- Any source link, price, or row from the markdown is missing.
- Brass used for small text on a light background.
- Motion that ignores `prefers-reduced-motion`.
- Decoration that does not clarify the report. Apply "remove one accessory":
  cut the element that serves the least purpose.
