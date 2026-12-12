// Exercise the Rust/WASI core through the exact bridge the host uses:
// create a throwaway DSH_HOME, delete one session with backup, then verify layout + removal.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { WASI } from 'node:wasi'

const root = path.resolve('.')
const wasmPath = path.join(root, 'bin', 'wasm32-wasip1', 'dsh-session-manager-core.wasm')
const home = path.join(os.tmpdir(), `dsm-core-test-${Date.now()}`)
const backup = path.join(home, 'session-delete-backup', 'stamp')
const id = 'session-11111111-2222-4333-8444-555555555555'

fs.mkdirSync(path.join(home, 'sessions', '--D-proj--', id), { recursive: true })
fs.writeFileSync(path.join(home, 'sessions', '--D-proj--', id, 'session.v4.jsonl.zstd'), 'abc')
fs.mkdirSync(path.join(home, 'storages', 'session_projcache', 'sessions'), { recursive: true })
fs.writeFileSync(path.join(home, 'storages', 'session_projcache', 'sessions', `${id}.json`), '{"x":1}')
fs.writeFileSync(path.join(home, 'storages', 'session_projcache', 'sessions', `${id}.json.bak-1`), '{"x":1}')
fs.writeFileSync(path.join(home, 'storages', 'workspace.json'), '{"version":2}')
fs.mkdirSync(backup, { recursive: true })

const outFile = path.join(home, 'out.txt')
const fd = fs.openSync(outFile, 'w+')
const wasi = new WASI({
  version: 'preview1',
  args: ['core', 'delete', '--home', '/home', '--backup-dir', '/backup', id],
  env: {},
  preopens: { '/home': home, '/backup': backup },
  stdout: fd,
  stderr: fd,
  returnOnExit: true,
})
const module = await WebAssembly.compile(fs.readFileSync(wasmPath))
const instance = await WebAssembly.instantiate(module, typeof wasi.getImportObject === 'function' ? wasi.getImportObject() : wasi.imports)
const code = wasi.start(instance)
fs.closeSync(fd)
const output = fs.readFileSync(outFile, 'utf8').trim()
console.log('exit:', code)
console.log('output:', output)

const sessionGone = !fs.existsSync(path.join(home, 'sessions', '--D-proj--', id))
const backupOkay =
  fs.existsSync(path.join(backup, 'sessions', id, 'session.v4.jsonl.zstd')) &&
  fs.existsSync(path.join(backup, 'storages', 'session_projcache', `${id}.json`)) &&
  fs.existsSync(path.join(backup, 'storages', 'session_projcache', `${id}.json.bak-1`)) &&
  fs.existsSync(path.join(backup, 'storages', 'workspace.json.bak'))
const projcacheGone = !fs.existsSync(path.join(home, 'storages', 'session_projcache', 'sessions', `${id}.json`))
console.log('session removed:', sessionGone)
console.log('backup layout complete:', backupOkay)
console.log('projection record removed:', projcacheGone)
const parsed = JSON.parse(output.split('\n')[0])
console.log('result json:', parsed)
fs.rmSync(home, { recursive: true, force: true })
if (!sessionGone || !backupOkay || !projcacheGone || parsed.ok !== true) {
  console.error('CORE TEST FAILED')
  process.exit(1)
}
console.log('CORE TEST PASSED')
