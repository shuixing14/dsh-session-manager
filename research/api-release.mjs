// Create a GitHub release and upload its tarball asset through the REST API.
// usage: node api-release.mjs --repo owner/name --tag vX.Y.Z --title "..." --notes-file FILE --asset ./x.tgz
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] : fallback
}

const REPO = arg('repo')
const TAG = arg('tag')
const TITLE = arg('title', TAG)
const NOTES = arg('notes-file')
const ASSET = arg('asset')
const TOKEN = process.env.GH_TOKEN || ''
if (!REPO || !TAG || !TOKEN) {
  console.error('missing --repo/--tag/GH_TOKEN')
  process.exit(2)
}

const API = 'https://api.github.com'
const headers = {
  authorization: `Bearer ${TOKEN}`,
  accept: 'application/vnd.github+json',
  'content-type': 'application/json',
  'user-agent': 'dsh-session-manager-release',
}

async function call(method, url, body, extra) {
  let lastError = null
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    try {
      const response = await fetch(`${API}${url}`, {
        method,
        headers: { ...headers, ...(extra || {}) },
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

const body = NOTES ? fs.readFileSync(NOTES, 'utf8') : `${TITLE}\n`

const existing = await call('GET', `/repos/${REPO}/releases/tags/${TAG}`).catch(() => null)
let release = existing
if (existing) {
  release = await call('PATCH', `/repos/${REPO}/releases/${existing.id}`, { name: TITLE, body })
  console.log('updated existing release', release.html_url)
} else {
  release = await call('POST', `/repos/${REPO}/releases`, {
    tag_name: TAG,
    name: TITLE,
    body,
    draft: false,
    prerelease: false,
  })
  console.log('created release', release.html_url)
}

if (ASSET) {
  const absolute = path.resolve(ASSET)
  const name = path.basename(absolute)
  const already = (release.assets || []).some((asset) => asset.name === name)
  if (already) {
    console.log('asset already present:', name)
  } else {
    const bytes = fs.readFileSync(absolute)
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      try {
        const response = await fetch(
          `https://uploads.github.com/repos/${REPO}/releases/${release.id}/assets?name=${encodeURIComponent(name)}`,
          {
            method: 'POST',
            headers: {
              authorization: `Bearer ${TOKEN}`,
              accept: 'application/vnd.github+json',
              'content-type': 'application/octet-stream',
              'user-agent': 'dsh-session-manager-release',
            },
            body: bytes,
          },
        )
        const text = await response.text()
        if (!response.ok) throw new Error(`upload -> ${response.status} ${text.slice(0, 200)}`)
        const asset = JSON.parse(text)
        console.log('asset', asset.name, asset.size)
        break
      } catch (error) {
        if (attempt === 6) throw error
        await new Promise((resolve) => setTimeout(resolve, 1500 * attempt))
      }
    }
  }
}
