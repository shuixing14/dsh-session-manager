// Confirm the Rust/WASI core is actually used by deleteSessions (result.scrubbed contains core:rust).
import fs from 'node:fs'
import path from 'node:path'
import { bootPlugin } from '../verify/boot-helper.mjs'

const { default: plugin } = await import('../lib/index.js')

const home = path.resolve(`verify/fakehome-coreprobe-${Date.now()}`)
const id = 'session-aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
fs.mkdirSync(path.join(home, 'sessions', '--D-probe--', id), { recursive: true })
fs.writeFileSync(path.join(home, 'sessions', '--D-probe--', id, 'session.v4.jsonl.zstd'), 'abc')
fs.mkdirSync(path.join(home, 'storages', 'session_projcache', 'sessions'), { recursive: true })
fs.writeFileSync(path.join(home, 'storages', 'session_projcache', 'sessions', `${id}.json`), '{"record":1}')
fs.writeFileSync(path.join(home, 'storages', 'workspace.json'), JSON.stringify({ version: 2, global: {}, tables: { workspaces: {} } }))

process.env.DSH_HOME = home

const services = {
  sessionPersistence: {
    async list() {
      return [{ header: { id, cwd: 'D:\\probe', createdAt: Date.now(), origin: 'user' }, eventCount: 1, sizeBytes: 3 }]
    },
    async stat(sessionId) {
      if (sessionId !== id) return undefined
      return { header: { id, cwd: 'D:\\probe', createdAt: Date.now(), origin: 'user' }, eventCount: 1, sizeBytes: 3 }
    },
    async flush() {},
  },
  sessionQuery: { async readTitleSnapshots(ids) { return ids.map((x) => ({ sessionId: x, status: 'rejected' })) } },
  workspaceRegistry: { list: () => [] },
  sessions: { get: () => undefined },
}
const ctx = {
  _services: services,
  get: (name) => services[name],
  inject(names, callback) { const list = Array.isArray(names) ? names : [names]; if (list.every((name) => name in services)) callback(ctx); },
  effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {}; },
  on() { return () => {} },
  emit() {},
  logger: { warn: (...args) => console.log('[warn]', ...args), error: (...args) => console.log('[error]', ...args), info() {} },
}

Object.assign(ctx, services)
const api = bootPlugin({ ctx, plugin })
console.log("routes:", api.routes.map((r) => r.path))
const listing = await api.call('sessions.list')
if (!listing.sessions.some((row) => row.id === id)) {
  console.error('session not listed:', JSON.stringify(listing.sessions.map((row) => row.id)))
  process.exit(1)
}
const out = await api.call('deleteSessions', { sessionIds: [id], backup: true, allowActive: true })
const result = out.results[0]
console.log('result:', JSON.stringify(result))
console.log('backupDir:', out.backupDir)
const usedCore = Array.isArray(result.scrubbed) && result.scrubbed.includes('core:rust')
const backupFiles = out.backupDir && fs.existsSync(path.join(out.backupDir, 'sessions', id, 'session.v4.jsonl.zstd'))
const projcacheBackedUp = out.backupDir && fs.existsSync(path.join(out.backupDir, 'storages', 'session_projcache', `${id}.json`))
const removed = !fs.existsSync(path.join(home, 'sessions', '--D-probe--', id))
const projcacheRemoved = !fs.existsSync(path.join(home, 'storages', 'session_projcache', 'sessions', `${id}.json`))
console.log('scrubbed:', JSON.stringify(result.scrubbed))
console.log({ usedCore, backupFiles: !!backupFiles, projcacheBackedUp: !!projcacheBackedUp, removed, projcacheRemoved })
fs.rmSync(home, { recursive: true, force: true })
if (!usedCore || !backupFiles || !projcacheBackedUp || !removed || !projcacheRemoved) {
  console.error('CORE PROBE FAILED')
  process.exit(1)
}
console.log('CORE PROBE PASSED (Rust wasm executed the delete)')
