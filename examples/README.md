# Example

`carbon-steel-pans/` is a **real report produced by this system**, not a
synthetic fixture. It shows the whole pipeline in one place:

| File | What it is |
| --- | --- |
| `source.md` | The research markdown the `deep-dive` skill produced — ~7,800 words, 9 subtopics, 90+ sources consulted |
| `report.html` | The published field packet the `publish-report` workflow built and polished from it — 111KB, self-contained |
| `meta.json` | The sidecar the library index reads |

Open `report.html` in a browser to see the house visual standard: stamped hero,
KPI stamp grid, ticket metadata, numbered sticky TOC, comparison matrices,
estimate-ticket figures with dotted leaders, callouts, and the source audit
trail — responsive down to 360px, with print CSS and reduced-motion handling.

## Load it into a library

```bash
fieldpacket init
cp examples/carbon-steel-pans/report.html "$(fieldpacket root)/reports/carbon-steel-pans.html"
cp examples/carbon-steel-pans/meta.json    "$(fieldpacket root)/meta/carbon-steel-pans.json"
fieldpacket index
fieldpacket serve
```

## Read it as a spec

`source.md` is a good reference for what the `deep-dive` skill should produce:
a research-date header, an executive summary that stands alone, thematic
sections (not concatenated subtopic notes), comparison tables, an uncertainty
ledger where sources disagree, and an annotated source list.
