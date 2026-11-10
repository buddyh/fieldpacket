export const meta = {
  name: 'report-to-pdf',
  description:
    'Render a published Fieldpacket report (by slug) to a faithful single-page PDF. Preserves on-screen styling, backgrounds, and fonts, with the contents list in the flow and the sticky reading bar unpinned. Pass args: {slug, width, root, fieldpacketDir, outDir}.',
  whenToUse:
    'When you want a published report as a shareable PDF (for phone, offline reading, or sending to someone).',
  phases: [
    { title: 'Render', detail: 'Run the fieldpacket CLI: report HTML -> single continuous-page PDF' },
  ],
}

const a = (typeof args === 'object' && args) ? args : {}
const SLUG = a.slug
if (!SLUG) {
  log('ERROR: report-to-pdf requires args.slug (the report slug, e.g. "espresso-machines-2026").')
  return { error: 'missing args.slug' }
}

const WIDTH = a.width ? String(a.width) : '900'
const ROOT = a.root || '~/fieldpacket'
const FP = a.fieldpacketDir || '~/repos/fieldpacket'
const OUT_DIR = a.outDir ? `FIELDPACKET_PDF_DIR=${a.outDir} ` : ''

phase('Render')
const render = await agent(
  `Render a published Fieldpacket report to a PDF using the CLI. Use Bash to run EXACTLY:

  ${OUT_DIR}FIELDPACKET_ROOT=${ROOT} ${FP}/bin/fieldpacket pdf ${JSON.stringify(SLUG)} ${WIDTH}

This resolves ${ROOT}/reports/${SLUG}.html, names the PDF from the report's meta title, and writes it to the PDF directory. It renders with screen media + backgrounds as a single continuous page, in the no-script layout (contents list in the flow, script-only controls hidden, sticky chrome unpinned).

If the command reports the HTML was not found, run \`FIELDPACKET_ROOT=${ROOT} ${FP}/bin/fieldpacket list\` and report the available slugs instead.
If it reports that puppeteer-core or Chrome is missing, report the exact remediation line it printed.

Otherwise return ONLY: the final PDF path (the "DONE:" line) and the page dimensions reported.`,
  { label: `pdf:${SLUG}`, phase: 'Render' }
)

return { slug: SLUG, render }
