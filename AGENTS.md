# Agent guide for Fieldpacket

Instructions for AI coding agents (Claude Code, Codex, and similar) working in
or driving this repository. Humans should start with `README.md`.

## What this is

Fieldpacket turns deep research into single-file HTML "field packets" collected
in a self-hosted library. **You are the engine**: you do the research and you
design each report's HTML. There is no LLM API integration and no API key. The
CLI is the deterministic half — index, serve, PDF, verify.

## The two jobs

**1. Research** — use the `deep-dive` skill (`skills/deep-dive/SKILL.md`).
Decompose the topic, run parallel research agents, audit the raw material, then
synthesize the markdown yourself. Save to `$FIELDPACKET_ROOT/source/<slug>.md`.

**2. Publish** — use the `publish-report` workflow
(`workflows/publish-report.js`), which runs three passes:

- **Build** — render the markdown into a bespoke single-file HTML packet using
  the house design brief.
- **Polish** — adversarially critique and fix that HTML in place.
- **Publish** — rebuild the index and verify.

If workflow invocation is unavailable, do the same three passes by hand; the
contract is in `skills/fieldpacket/SKILL.md`.

## Hard constraints (do not violate)

- **A report is one self-contained `.html` file.** All CSS in one `<style>`
  block. Vanilla HTML/CSS only — no frameworks, no build step, no external JS.
  The only permitted external request is the Google Fonts stylesheet.
- **Hold the visual standard.** `docs/visual-standard.md` is the quality bar,
  including the rejection criteria. Thin article-style output is a failure even
  when the content is correct.
- **Preserve 100% of the source markdown's substance** — every section, table,
  row, dollar figure, phone number, caveat, and citation, verbatim.
- **No runtime dependencies.** The CLI runs TypeScript directly on Node 24 via
  native type stripping — no build step. `typescript` and `@types/node` are
  devDependencies for the typecheck gate only; PDF export uses puppeteer-core
  only if the user already has it.
- **No API keys, ever.** If a task seems to need an LLM API, it doesn't — you
  are the LLM.

## Commands

```bash
fieldpacket init             # create the library root
fieldpacket index            # rebuild index.html from meta/*.json
fieldpacket serve [port]     # serve the library (default 8110)
fieldpacket list             # list published reports
fieldpacket verify [slug]    # check the library or one report
fieldpacket pdf <slug> [w]   # faithful single-page PDF
fieldpacket doctor           # environment check
```

Every command honors `FIELDPACKET_ROOT` (default `~/fieldpacket`).

## Definition of done for a published report

1. `$FIELDPACKET_ROOT/reports/<slug>.html` exists and is non-empty.
2. `$FIELDPACKET_ROOT/meta/<slug>.json` exists and is valid JSON with
   `slug`, `title`, `subtitle`, `date`, `tags`, `summary`, `sources`, `method`.
3. `fieldpacket index` has been run.
4. `fieldpacket verify <slug>` prints `ok` on every line.

Do not claim a report is published until step 4 passes.

## Verify before you commit

```bash
npm run typecheck   # tsc --noEmit, must be clean
npm test            # node --test, must pass
bash -n install.sh  # shell syntax
```

Workflow scripts under `workflows/` use top-level `return` and `await` because
the Workflow runtime wraps them in an async function — so they are neither ESM
nor CommonJS and `node --check` cannot parse them. `tests/workflows.test.ts`
compiles and exercises them the way the runtime does; that is their gate.

Keep commits atomic — one logical change each.

## Where things live

| Concern | Path |
| --- | --- |
| CLI | `src/cli.ts` (via the `bin/fieldpacket` launcher) |
| Library index builder | `src/index.ts` |
| Static server | `src/serve.ts` |
| PDF renderer | `src/pdf.ts` |
| Build/polish/publish pipeline | `workflows/publish-report.js` |
| PDF workflow | `workflows/report-to-pdf.js` |
| Research method | `skills/deep-dive/SKILL.md` |
| Publish + operations | `skills/fieldpacket/SKILL.md` |
| Visual quality bar | `docs/visual-standard.md` |
| Tests | `tests/` |
