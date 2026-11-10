# Example

`carbon-steel-pans/` is a **real report produced by this system**, not a
synthetic fixture. It shows the whole pipeline in one place:

| File | What it is |
| --- | --- |
| `source.md` | The research markdown the `deep-dive` skill produced — ~7,800 words, 9 subtopics, 90+ sources consulted |
| `report.html` | The published field packet built from it — 131KB, one self-contained file in the Field Book house template |
| `meta.json` | The sidecar the library index reads |

Open `report.html` in a browser to see the house template, Field Book: front
matter with the headline finding and a key-figures ledger, a sticky contents
rail beside the double red margin rule, numbered sections, comparison matrices
that stack into cards on a phone, figure lists with dotted leaders, callouts,
and the audit trail the inline citations are numbered against (82 of 83 here;
the one link with no audit-trail entry stays unnumbered). It is responsive down
to 360px, prints cleanly, and reads with JavaScript off.

`library/` holds two real reports laid out as a ready-made library — the carbon
steel buying guide and a deep dive on getting AI coding agents to produce
non-generic web design (95 sources) — with the `index.html` that
`fieldpacket index` generates for them. It is what the README previews are
rendered from, and the two show deliberately different report shapes in the
same template: a product-comparison packet and a technical field guide.

All three packets carry the house stylesheet and script inline, exactly as
`fieldpacket stamp` writes them; a test fails if they drift from `templates/`.

## Load it into a library

```bash
fieldpacket init
cp -R examples/library/reports examples/library/meta "$(fieldpacket root)/"
fieldpacket index
fieldpacket serve
```

## Read it as a spec

`source.md` is a good reference for what the `deep-dive` skill should produce:
a research-date header, an executive summary that stands alone, thematic
sections (not concatenated subtopic notes), comparison tables, an uncertainty
ledger where sources disagree, and an annotated source list.
