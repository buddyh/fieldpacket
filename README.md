# Fieldpacket

Turn deep research into **field packets** — single-file HTML reports that look
like a carpenter's job ticket, collected in a searchable library you host
yourself.

Fieldpacket is **agent-driven**. Your coding agent (Claude Code, Codex, …) does
the research and designs each report against a house visual standard. There is
no API key and no LLM SDK — your existing agent subscription is the engine. The
CLI is the deterministic half: it builds the library index, serves it, renders
PDFs, and verifies the result.

```
  topic ──▶ /deep-dive ──▶ report.md ──▶ publish-report ──▶ reports/<slug>.html
            (research)                   (build+polish)      meta/<slug>.json
                                                                    │
                                                fieldpacket index ──┴──▶ index.html
                                                fieldpacket serve  ────▶ your library
                                                fieldpacket pdf    ────▶ shareable PDF
```

## What it gives you

- **A research method that goes deep.** The `deep-dive` skill decomposes a topic
  into subtopics, runs parallel research agents, audits the raw material, then
  synthesizes a 4,000–10,000+ word report with 40–100+ cited sources.
- **Reports that look designed, not generated.** A build pass renders the
  markdown into a bespoke single-file HTML packet — stamped hero, KPI stamp
  grid, ticket metadata, numbered sticky TOC, decision components, estimate
  tickets with dotted leaders, barn-star section markers, source audit trail.
- **An adversarial polish pass.** A second agent critiques and fixes the HTML in
  place: mobile tables at 360px, content integrity against the source markdown,
  design fidelity, AA contrast, reduced motion, print CSS.
- **A browsable library.** Card / compact / list density toggle, live search,
  tag chips with counts — all client-side, no build step, degrades without JS.
- **Faithful PDFs.** Renders exactly as it looks on screen, as one continuous
  page, with scroll-reveal content forced visible.

## Requirements

- **Python 3.8+** — index builder and static server.
- A **coding agent** — Claude Code, Codex, or anything that can read `AGENTS.md`.
- *Optional:* **Node + Chrome + puppeteer-core** for PDF export.

No npm install, no build step, no API keys.

## Install

```bash
git clone https://github.com/buddyh/fieldpacket.git
cd fieldpacket
./install.sh
```

That symlinks the skills into `~/.claude/skills`, the workflows into
`~/.claude/workflows`, and creates your library at `~/fieldpacket`. Re-run it
any time after pulling. Add the CLI to your PATH:

```bash
echo 'export PATH="$PWD/bin:$PATH"' >> ~/.zshrc && exec zsh
```

## Use

In a Claude Code session:

```
/deep-dive best espresso machines under $1500
```

You get a scoped research plan, parallel research agents, and a synthesized
markdown report. Then ask to publish it — or drive the workflow directly:

```js
Workflow({ name: 'publish-report', args: {
  srcMd: '~/fieldpacket/source/espresso-machines.md',
  slug: 'espresso-machines-2026',
  title: 'Espresso Machines Under $1,500',
  tags: ['product research', 'buying guide']
}})
```

Then browse your library:

```bash
fieldpacket serve          # http://127.0.0.1:8110
```

## CLI

| Command | What it does |
| --- | --- |
| `fieldpacket init` | Create the library root |
| `fieldpacket index` | Rebuild `index.html` from `meta/*.json` |
| `fieldpacket serve [port]` | Serve the library (default 8110) |
| `fieldpacket list` | List published reports, newest first |
| `fieldpacket verify [slug]` | Check the library, or one report, is well formed |
| `fieldpacket pdf <slug> [width]` | Render a faithful single-page PDF |
| `fieldpacket doctor` | Check the environment |
| `fieldpacket root` | Print the resolved library root |

## Library layout

```text
$FIELDPACKET_ROOT/          default: ~/fieldpacket
├── source/<slug>.md        research markdown (the artifact)
├── reports/<slug>.html     the published field packet
├── meta/<slug>.json        sidecar: slug,title,subtitle,date,tags,summary,sources,method
├── pdf/                    rendered PDFs
└── index.html              the browsable library
```

`reports/`, `meta/`, and `index.html` are plain static files — upload them to
any static host if you'd rather not self-serve. Keep `source/` and `pdf/`
private unless you mean to publish them.

## Configuration

| Variable | Purpose |
| --- | --- |
| `FIELDPACKET_ROOT` | Library root (default `~/fieldpacket`) |
| `FIELDPACKET_TITLE` | Masthead heading for the index |
| `FIELDPACKET_TAGLINE` | Masthead lede for the index |
| `FIELDPACKET_PDF_DIR` | Where PDFs are written (default `<root>/pdf`) |
| `FIELDPACKET_CHROME` | Chrome/Chromium binary for PDF export |

## Repository layout

```text
AGENTS.md   How an agent should drive this repo
bin/        The fieldpacket CLI
docs/       The visual standard — the quality bar reports are held to
lib/        Index builder (Python) and PDF renderer (Node)
skills/     deep-dive (research) and fieldpacket (publish/operate)
tests/      Test suite for the deterministic half
workflows/  publish-report (build→polish→publish) and report-to-pdf
```

## Verify

```bash
python3 -m unittest discover -s tests
```

## License

MIT
