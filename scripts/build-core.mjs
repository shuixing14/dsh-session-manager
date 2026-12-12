// Build the optional Rust core.
//
// Two carriers are supported (the host half tries the exe first, then the wasm module):
//   bin/<platform>-<arch>/dsh-session-manager-core[.exe]   native binary (needs a C linker)
//   bin/wasm32-wasip1/dsh-session-manager-core.wasm        WASI module (no linker needed; runs
//                                                          in-process through node:wasi)
//
// Without any successful build the plugin keeps using its JS implementation.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const manifest = path.join(root, 'native', 'Cargo.toml')
if (!fs.existsSync(manifest)) {
  console.error('native/Cargo.toml not found')
  process.exit(2)
}

const cargoName = process.platform === 'win32' ? 'cargo.exe' : 'cargo'
const candidates = [
  process.env.CARGO_BIN,
  process.env.CARGO_HOME ? path.join(process.env.CARGO_HOME, 'bin', cargoName) : null,
  'D:\\dsh\\tools\\cargo\\bin\\cargo.exe',
  path.join(process.env.USERPROFILE ?? '', '.cargo', 'bin', cargoName),
  'cargo',
]
  .filter(Boolean)
  .filter((candidate, index, list) => list.indexOf(candidate) === index)
  .filter((candidate) => candidate === 'cargo' || fs.existsSync(candidate))

if (candidates.length === 0) {
  console.error('cargo not found. Install Rust first: https://rustup.rs (or set CARGO_BIN/CARGO_HOME).')
  process.exit(2)
}

/** 给某个 cargo 配置匹配的 CARGO_HOME/RUSTUP_HOME（本地工具链装在 D:\dsh\tools 下）。 */
function envFor(candidate) {
  const env = { ...process.env }
  const normalized = candidate.replace(/\//g, '\\').toLowerCase()
  if (normalized.includes('dsh\\tools\\cargo')) {
    env.CARGO_HOME = 'D:\\dsh\\tools\\cargo'
    env.RUSTUP_HOME = 'D:\\dsh\\tools\\rustup'
  }
  if (!env.RUSTUP_DIST_SERVER) env.RUSTUP_DIST_SERVER = 'https://rsproxy.cn'
  return env
}

function copyArtifact(target, fileName, folder) {
  const built = path.join(root, 'native', 'target', target, 'release', fileName)
  if (!fs.existsSync(built)) return false
  const dir = path.join(root, 'bin', folder)
  fs.mkdirSync(dir, { recursive: true })
  const destination = path.join(dir, fileName)
  fs.copyFileSync(built, destination)
  console.log('installed:', destination, fs.statSync(destination).size, 'bytes')
  return true
}

let wasmBuilt = false
let nativeBuilt = false

// 1) WASI module: no system linker required. Try every toolchain until one has the target.
for (const cargo of candidates) {
  try {
    console.log(`wasm build via ${cargo}`)
    execFileSync(cargo, ['build', '--release', '--target', 'wasm32-wasip1', '--manifest-path', manifest], {
      stdio: 'inherit',
      env: envFor(cargo),
    })
    if (copyArtifact('wasm32-wasip1', 'dsh-session-manager-core.wasm', 'wasm32-wasip1')) {
      wasmBuilt = true
      break
    }
  } catch {
    console.warn(`  wasm build failed with ${cargo}`)
  }
}
if (!wasmBuilt) {
  console.warn('wasm build unavailable (install target: rustup target add wasm32-wasip1)')
}

// 2) Native binary: needs a C linker (MSVC Build Tools or MinGW for the *-gnu target).
for (const cargo of candidates) {
  try {
    console.log(`native build via ${cargo}`)
    execFileSync(cargo, ['build', '--release', '--manifest-path', manifest], { stdio: 'inherit', env: envFor(cargo) })
    const platform = `${process.platform}-${process.arch}`
    const fileName = process.platform === 'win32' ? 'dsh-session-manager-core.exe' : 'dsh-session-manager-core'
    if (copyArtifact('', fileName, platform)) {
      nativeBuilt = true
      break
    }
  } catch {
    console.warn(`  native build failed with ${cargo}`)
  }
}
if (!nativeBuilt) {
  console.warn('native build skipped (no C linker) — the WASI module or the JS path will be used')
}

if (!wasmBuilt && !nativeBuilt) {
  console.error('no core artifact was produced')
  process.exit(1)
}
