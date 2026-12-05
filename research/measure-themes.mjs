// Measure the rendered dialog box for both themes and assert they are pixel-identical.
// Injects a measuring script into the generated mock pages, runs headless Edge with --dump-dom,
// and parses the reported title JSON. The inline mock sizing is stripped first, so the numbers
// reflect the real dialog CSS (width/height tokens included).
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const ROOT = path.resolve('.')
const MOCK = path.join(ROOT, 'research', 'mock')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

const SCRIPT = `<script>
window.addEventListener('load', () => {
  const modal = document.querySelector('.dsm-modal')
  const list = document.querySelector('.dsm-list')
  const head = document.querySelector('.dsm-head')
  const foot = document.querySelector('.dsm-foot')
  const rect = (node) => (node ? { w: node.offsetWidth, h: node.offsetHeight } : null)
  document.title = 'MEASURE:' + JSON.stringify({ modal: rect(modal), head: rect(head), list: rect(list), foot: rect(foot) })
})
</script>`

function measure(file) {
  const htmlPath = path.join(MOCK, file)
  let html = fs.readFileSync(htmlPath, 'utf8')
  // let the real dialog CSS decide the size instead of the mock inline shortcuts
  html = html.replace(
    /class="dsm-modal dsm-theme-(\w+)" role="dialog" aria-modal="true" style="[^"]*"/,
    'class="dsm-modal dsm-theme-$1" role="dialog" aria-modal="true"',
  )
  const temp = path.join(MOCK, file.replace(/\.html$/, '.measure.html'))
  fs.writeFileSync(temp, html.replace('</body>', SCRIPT + '</body>'), 'utf8')
  try {
    const dom = execFileSync(
      EDGE,
      ['--headless=new', '--disable-gpu', '--virtual-time-budget=3000', '--window-size=1200,1600', '--dump-dom', `file:///${temp.replace(/\\/g, '/')}`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    )
    const match = dom.match(/<title>MEASURE:(\{.*?\})<\/title>/)
    if (!match) throw new Error('no measurement in ' + file)
    return JSON.parse(match[1].replace(/&quot;/g, '"'))
  } finally {
    fs.rmSync(temp, { force: true })
  }
}

const shadcn = measure('dialog.html')
const fluent = measure('dialog-fluent.html')
console.log('shadcn:', JSON.stringify(shadcn))
console.log('fluent:', JSON.stringify(fluent))

const keys = ['modal', 'head', 'list', 'foot']
let ok = true
for (const key of keys) {
  const a = shadcn[key]
  const b = fluent[key]
  if (!a || !b) {
    console.log('missing measurement for', key)
    ok = false
    continue
  }
  const same = a.w === b.w && a.h === b.h
  console.log(`${key}: ${a.w}x${a.h} vs ${b.w}x${b.h} -> ${same ? 'EQUAL' : 'DIFFERENT'}`)
  if (!same) ok = false
}
console.log(ok ? 'METRICS_EQUAL' : 'METRICS_DIFFERENT')
process.exit(ok ? 0 : 1)
