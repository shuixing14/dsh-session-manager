// Read-only peek at the real backup list through the plugin route (no modifications).
import { bootPlugin, makeReq, makeRes } from '../verify/boot-helper.mjs'

const mod = await import('../lib/index.js')
const plugin = mod.default ?? mod
const services = { sessionPersistence: { async list() { return [] }, async stat() { return undefined } }, sessionQuery: { async readTitleSnapshots(ids) { return ids.map((x) => ({ sessionId: x, status: 'rejected' })) } }, workspaceRegistry: { list: () => [] }, sessions: { get: () => undefined } }
const ctx = { _services: services, get: (n) => services[n], inject(names, cb) { const list = Array.isArray(names) ? names : [names]; if (list.every((n) => n in services)) cb(ctx) }, effect(fn) { const d = fn(); return typeof d === 'function' ? d : () => {} }, on() { return () => {} }, emit() {}, logger: { warn() {}, error() {}, info() {} } }
Object.assign(ctx, services)
const api = bootPlugin({ ctx, plugin })
const found = api.routes.find((r) => r.path === '/dsh-session-manager/backups')
const res = makeRes()
await found.handler(makeReq({ method: 'GET', headers: { host: '127.0.0.1:5471', origin: 'http://127.0.0.1:5471', 'sec-fetch-site': 'same-origin' } }), res)
const body = JSON.parse(res.body)
for (const b of body.backups) {
  console.log(b.name, '|', b.sessions.map((s) => `${s.title || '(no title)'} [${s.workspaceTitle || '(no workspace)'} @ ${s.workspacePath || s.cwd || '-'}] :: ${s.id.slice(0, 20)} :: restorable=${s.restorable}`).join(' ; '))
}
