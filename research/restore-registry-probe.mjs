// Verify that restoring uses the official Workspace.attachSession path when the live registry
// is available (so the running host's in-memory workspace state is updated, not just the file).
import fs from 'node:fs'
import path from 'node:path'
import { bootPlugin, makeReq, makeRes } from '../verify/boot-helper.mjs'

const mod = await import('../lib/index.js')
const plugin = mod.default ?? mod
const { projectKey } = mod

const home = path.resolve(`verify/fakehome-registryprobe-${Date.now()}`)
const backupName = '2026-12-12T22-55-35'
const id = 'session-33333333-2222-4333-8444-555555555555'
const cwd = 'D:\\proj'
const proj = projectKey(cwd)
const backupDir = path.join(home, 'session-delete-backup', backupName)
fs.mkdirSync(path.join(backupDir, 'sessions', id), { recursive: true })
fs.writeFileSync(path.join(backupDir, 'sessions', id, 'session.v4.jsonl.zstd'), 'abc')
fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify({
  deletedAt: '2026-12-12T22:55:35.000Z', home,
  sessions: [{ id, ok: true, title: 'Registry Probe', cwd }],
}))
fs.mkdirSync(path.join(backupDir, 'storages'), { recursive: true })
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
const calls = []
const liveWorkspace = { id: 'ws-1', sessionIds: [], async attachSession(sid) { calls.push(sid) } }
const services = {
  sessionPersistence: { async list() { return [] }, async stat() { return undefined } },
  sessionQuery: { async readTitleSnapshots(ids) { return ids.map((x) => ({ sessionId: x, status: 'rejected' })) } },
  workspaceRegistry: { list: () => [liveWorkspace], async archiveSession() {}, async pinSession() {} },
  sessions: { get: () => undefined },
}
const ctx = {
  _services: services, get: (n) => services[n], inject(names, cb) { const list = Array.isArray(names) ? names : [names]; if (list.every((n) => n in services)) cb(ctx) },
  effect(fn) { const d = fn(); return typeof d === 'function' ? d : () => {} }, on() { return () => {} }, emit() {}, logger: { warn() {}, error() {}, info() {} },
}
Object.assign(ctx, services)
const api = bootPlugin({ ctx, plugin })
const found = api.routes.find((r) => r.path === '/dsh-session-manager/restore')
const res = makeRes()
await found.handler(makeReq({
  method: 'POST',
  headers: { host: '127.0.0.1:5471', origin: 'http://127.0.0.1:5471', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
  body: JSON.stringify({ items: [{ backup: backupName, id }] }),
}), res)
const body = JSON.parse(res.body || '{}')
const row = body.results?.[0] ?? {}
console.log('result:', JSON.stringify(row))
console.log('attachSession calls:', JSON.stringify(calls))
const ws = JSON.parse(fs.readFileSync(path.join(home, 'storages', 'workspace.json'), 'utf8'))
const inFile = ws.tables.workspaces['ws-1'].sessionIds.includes(id)
const ok = row.ok === true && calls.includes(id) && Array.isArray(row.restored) && row.restored.includes('workspace:attached') && inFile && Boolean(row.title === 'Registry Probe')
console.log({ attachCalled: calls.includes(id), attachedNote: row.restored?.includes('workspace:attached'), inFile, title: row.title })
fs.rmSync(home, { recursive: true, force: true })
if (!ok) { console.error('REGISTRY PROBE FAILED'); process.exit(1) }
console.log('REGISTRY PROBE PASSED')
