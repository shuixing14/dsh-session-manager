// End-to-end probe for /backups + /restore through the plugin's HTTP routes.
import fs from 'node:fs'
import path from 'node:path'
import { bootPlugin, makeReq, makeRes } from '../verify/boot-helper.mjs'

const mod = await import('../lib/index.js')
const plugin = mod.default ?? mod
const { projectKey } = mod

const home = path.resolve(`verify/fakehome-restoreprobe-${Date.now()}`)
const backupName = '2026-12-12T22-55-35'
const id = 'session-11111111-2222-4333-8444-555555555555'
const id2 = 'session-22222222-3333-4444-8555-666666666666'
const cwd = 'D:\\proj'
const proj = projectKey(cwd)
const backupDir = path.join(home, 'session-delete-backup', backupName)

fs.mkdirSync(path.join(backupDir, 'sessions', id), { recursive: true })
fs.writeFileSync(path.join(backupDir, 'sessions', id, 'session.v4.jsonl.zstd'), 'abc')
fs.mkdirSync(path.join(backupDir, 'storages', 'session_projcache'), { recursive: true })
fs.writeFileSync(path.join(backupDir, 'storages', 'session_projcache', `${id}.json`), '{"rec":1}')
fs.mkdirSync(path.join(backupDir, 'sessions', id2), { recursive: true })
fs.writeFileSync(path.join(backupDir, 'sessions', id2, 'session.v4.jsonl.zstd'), 'abc')
fs.writeFileSync(path.join(backupDir, 'storages', 'session_projcache', `${id2}.json`), JSON.stringify({ version: 7, record: { rows: { title: { ver: 1, seq: 3, val: '来自投影缓存的标题' } } } }))
fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify({
  deletedAt: '2026-12-12T22:55:35.000Z', home,
  sessions: [
    { id, ok: true, scrubbed: [], title: '恢复测试会话', cwd, dir: path.join(home, 'sessions', proj, id) },
    { id: id2, ok: true, scrubbed: [], cwd, dir: path.join(home, 'sessions', proj, id2) },
  ],
}))
fs.writeFileSync(path.join(backupDir, 'storages', 'workspace.json.bak'), JSON.stringify({
  unit: 'workspace', global: { archivedSessionIds: [], pinnedSessionIds: [] },
  tables: { workspaces: { 'ws-1': { path: cwd, title: 'proj', sessionIds: [id] } } },
}))
fs.mkdirSync(path.join(home, 'storages'), { recursive: true })
fs.writeFileSync(path.join(home, 'storages', 'workspace.json'), JSON.stringify({
  unit: 'workspace', global: { archivedSessionIds: [], pinnedSessionIds: [] },
  tables: { workspaces: { 'ws-1': { path: cwd, title: 'proj', sessionIds: [] } } },
}))
fs.mkdirSync(path.join(home, 'sessions'), { recursive: true })

process.env.DSH_HOME = home
const services = { sessionPersistence: { async list() { return [] }, async stat() { return undefined } }, sessionQuery: { async readTitleSnapshots(ids) { return ids.map((x) => ({ sessionId: x, status: 'rejected' })) } }, workspaceRegistry: { list: () => [] }, sessions: { get: () => undefined } }
const ctx = {
  _services: services, get: (name) => services[name], inject(names, callback) { const list = Array.isArray(names) ? names : [names]; if (list.every((name) => name in services)) callback(ctx) },
  effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} }, on() { return () => {} }, emit() {}, logger: { warn() {}, error() {}, info() {} },
}
Object.assign(ctx, services)
const api = bootPlugin({ ctx, plugin })

const call = async (method, route, body) => {
  const found = api.routes.find((r) => r.path === `/dsh-session-manager${route}`)
  if (!found) throw new Error('route missing: ' + route)
  const req = makeReq({ method, headers: { host: '127.0.0.1:5471', origin: 'http://127.0.0.1:5471', 'sec-fetch-site': 'same-origin', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : null })
  const res = makeRes()
  await found.handler(req, res)
  return { status: res.statusCode, json: JSON.parse(res.body || '{}') }
}

const listed = await call('GET', '/backups')
console.log('backups:', JSON.stringify(listed.json).slice(0, 300))
const listedSessions = listed.json.backups?.[0]?.sessions ?? []
const titleOk = listedSessions.find((x) => x.id === id)?.title === '恢复测试会话'
const cacheTitleOk = listedSessions.find((x) => x.id === id2)?.title === '来自投影缓存的标题'
console.log({ titleFromManifest: titleOk, titleFromProjcache: cacheTitleOk })
const restore = await call('POST', '/restore', { items: [{ backup: backupName, id }] })
console.log('restore:', JSON.stringify(restore.json))

const restoredDir = path.join(home, 'sessions', proj, id)
const restoredLog = fs.existsSync(path.join(restoredDir, 'session.v4.jsonl.zstd'))
const restoredCache = fs.existsSync(path.join(home, 'storages', 'session_projcache', 'sessions', `${id}.json`))
const ws = JSON.parse(fs.readFileSync(path.join(home, 'storages', 'workspace.json'), 'utf8'))
const inWorkspace = ws.tables.workspaces['ws-1'].sessionIds.includes(id)

const again = await call('POST', '/restore', { items: [{ backup: backupName, id }] })
console.log('second restore (should refuse):', JSON.stringify(again.json.results))

const bad = await call('POST', '/restore', { items: [{ backup: '../x', id }] })
console.log('bad backup (should fail):', JSON.stringify(bad.json.results))

const ok = listed.json.backups?.length === 1 && titleOk && cacheTitleOk && listed.json.backups[0].sessions?.[0]?.restorable === true &&
  restore.json.results?.[0]?.ok === true && restoredLog && restoredCache && inWorkspace &&
  again.json.results?.[0]?.ok === false && bad.json.results?.[0]?.ok === false
console.log({ restoredLog, restoredCache, inWorkspace, refusedOverwrite: again.json.results?.[0]?.ok === false, rejectedTraversal: bad.json.results?.[0]?.ok === false })
fs.rmSync(home, { recursive: true, force: true })
if (!ok) { console.error('RESTORE PROBE FAILED'); process.exit(1) }
console.log('RESTORE PROBE PASSED')
