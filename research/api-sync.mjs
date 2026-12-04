// Push the working tree to GitHub through the REST API *without git installed*.
//
// Walks the repository, applies the .gitignore rules that matter (plus explicit allows such as
// docs/*.tgz), then diffs against the remote tree: new/changed blobs are uploaded, remote paths
// absent locally are deleted, and one commit is created on the branch.
//
// usage: node api-sync.mjs --repo owner/name [--branch main] --message "..." [--dry-run]
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] : fallback
}
const has = (name) => args.includes(`--${name}`)

const REPO = arg('repo')
const BRANCH = arg('branch', 'main')
const MESSAGE = arg('message', 'chore: update')
const ROOT = path.resolve(arg('root', '.'))
const DRY = has('dry-run')
const TOKEN = process.env.GH_TOKEN || ''
if (!REPO || !TOKEN) {
  console.error('missing --repo or GH_TOKEN')
  process.exit(2)
}

const API = 'https://api.github.com'
const headers = {
  authorization: `Bearer ${TOKEN}`,
  accept: 'application/vnd.github+json',
  'content-type': 'application/json',
  'user-agent': 'dsh-session-manager-api-sync',
}

async function call(method, url, body) {
  let lastError = null
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    try {
      const response = await fetch(`${API}${url}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const text = await response.text()
      if (!response.ok) {
        lastError = new Error(`${method} ${url} -> ${response.status} ${text.slice(0, 300)}`)
        if (response.status >= 400 && response.status < 500 && response.status !== 429) throw lastError
      } else {
        return text === '' ? null : JSON.parse(text)
      }
    } catch (error) {
      lastError = error
      if (/-> 4\d\d /.test(String(error.message))) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, 1200 * attempt))
  }
  throw lastError
}

// ── walk ─────────────────────────────────────────────────────────────────
const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  '.pnpm-store',
  'dist',
  'logs',
  '.idea',
  '.vscode',
  'asar',
  'extracted',
  'tmphome',
  'r2deps',
  'src',
])
const SKIP_DIR_PATTERNS = [
  /^fakehome-/,
  /^collide-/,
  /^r2home-/,
  /^r2outside-/,
  /^r2facade2-/,
  /^outside-/,
  /^titles-/,
]
const SKIP_FILE_PATTERNS = [
  /\.log$/i,
  /^Thumbs\.db$/i,
  /^\.DS_Store$/i,
  /\.tmp$/i,
  /\.tmp\.json$/i,
  /\.bak$/i,
  /\.bak-/i,
  /\.bak2-/i,
  /^client\.js\.bak/i,
  /^package\.json\.bak/i,
  /^pnpm-lock\.yaml\.bak/i,
  /^cordis\.patch\.yml\.bak/i,
  /^\.release-notes-.*\.md$/i,
  /-results\.json$/i,
  /^r2-.*\.json$/i,
]
const SKIP_RELATIVE = new Set([
  'research/mock-host.mjs',
  'research/probe-proxy-shape.mjs',
  'research/projcache.js',
  'research/storage.js',
  'research/storage-json.js',
  'research/storage-domain.js',
  'research/workspace.js',
  'research/client-modules.js',
  'research/all-files.txt',
])

function shouldSkipFile(relative, name) {
  if (SKIP_RELATIVE.has(relative)) return true
  // root-level tarballs are build output; docs/*.tgz is shipped deliberately
  if (/\.tgz$/i.test(name) && !relative.startsWith('docs/')) return true
  if (relative.startsWith('research/') && /\.(py|json)$/i.test(name)) return true
  if (relative.startsWith('research/') && relative.endsWith('.py')) return true
  if (relative.startsWith('verify/') && /-results\.json$/i.test(name)) return true
  return SKIP_FILE_PATTERNS.some((pattern) => pattern.test(name))
}

const files = []
function walk(dir, prefix) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name
    const relative = prefix === '' ? name : `${prefix}/${name}`
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue
      if (SKIP_DIR_PATTERNS.some((pattern) => pattern.test(name))) continue
      if (relative === 'verify/src') continue
      walk(path.join(dir, name), relative)
      continue
    }
    if (!entry.isFile()) continue
    if (shouldSkipFile(relative, name)) continue
    files.push(relative)
  }
}
walk(ROOT, '')
files.sort()
console.log('local files:', files.length)

// ── diff against the remote tree ─────────────────────────────────────────
const head = await call('GET', `/repos/${REPO}/git/ref/heads/${BRANCH}`)
const headSha = head.object.sha
const headCommit = await call('GET', `/repos/${REPO}/git/commits/${headSha}`)
const baseTree = headCommit.tree.sha
const remoteTree = await call('GET', `/repos/${REPO}/git/trees/${baseTree}?recursive=1`)
const remoteByPath = new Map()
for (const entry of remoteTree.tree ?? []) if (entry.type === 'blob') remoteByPath.set(entry.path, entry.sha)

const localSet = new Set(files)
const entries = []
let added = 0
let modified = 0
for (const relative of files) {
  const buffer = fs.readFileSync(path.join(ROOT, relative))
  if (DRY) {
    if (!remoteByPath.has(relative)) added += 1
    continue
  }
  const blob = await call('POST', `/repos/${REPO}/git/blobs`, {
    content: buffer.toString('base64'),
    encoding: 'base64',
  })
  if (remoteByPath.get(relative) === blob.sha) continue
  if (remoteByPath.has(relative)) modified += 1
  else added += 1
  entries.push({ path: relative, mode: '100644', type: 'blob', sha: blob.sha })
}

const deleted = [...remoteByPath.keys()].filter((relative) => !localSet.has(relative))
for (const relative of deleted) entries.push({ path: relative, mode: '100644', type: 'blob', sha: null })

console.log('added/changed:', added + modified, '(added', added, ') deleted:', deleted.length)
if (DRY) {
  console.log('would delete:', deleted.slice(0, 20).join(', ') || '(none)')
  process.exit(0)
}
if (entries.length === 0) {
  console.log('nothing to push (remote already matches)')
  process.exit(0)
}

const tree = await call('POST', `/repos/${REPO}/git/trees`, { base_tree: baseTree, tree: entries })
const commit = await call('POST', `/repos/${REPO}/git/commits`, {
  message: MESSAGE,
  tree: tree.sha,
  parents: [headSha],
})
await call('PATCH', `/repos/${REPO}/git/refs/heads/${BRANCH}`, { sha: commit.sha, force: false })
console.log(JSON.stringify({ branch: BRANCH, previous: headSha, commit: commit.sha, changed: added + modified, deleted: deleted.length }))
