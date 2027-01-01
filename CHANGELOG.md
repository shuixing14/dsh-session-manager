# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.10.3] — 2027-01-01

### Changed — 会话行彻底去掉工作区信息

- 删除列表的会话行不再显示 `工作区 · dsh` 徽标（和之前的 `D:/dsh` 路径一样去掉了）——
  工作区只由吸顶分组头 `dsh  2  D:/dsh`（或工具栏的工作区筛选）表达，行内只剩
  标题、id、徽标（运行中 / 子会话 / 归档等）、最后使用、创建于、大小。
- 未分组的会话（「未分组」组）仍在行内显示原目录，信息不丢。
- 恢复列表仍显示原工作区（`alpha · D:/dsh/alpha`），便于知道恢复后会回到哪里。

### Tests

- `client-check` (m)：改为断言会话行里不再出现 `工作区 · `（分组头仍带工作区标题与路径）。
- `host-e2e 42/42` · `http-routes 47/47` · `titles 11/11`。

## [0.10.2] — 2027-01-01

### Changed — 会话行不再重复显示工作区路径

- 已有工作区的会话行里，移除 `D:/dsh` 这类目录文字（分组头已显示 `dsh  2  D:/dsh`，
  行内徽标 `工作区 · dsh` 悬停也能看到完整路径）。行内保留徽标、时间、大小。
- 未分组的会话（没有工作区徽标）仍在行内显示原目录，信息不丢。

### Tests

- `client-check` (m) 新增一行：工作区会话的 row 里不再出现 `D:/dsh/alpha`。
- `host-e2e 42/42` · `http-routes 47/47` · `titles 11/11`。

## [0.10.1] — 2027-01-01

### Changed — 用分组头隔开各个工作区的会话

- 删除列表改为**按工作区分组**：每个工作区前有一条贴着列表顶部的分组头（`dsh  2  D:/dsh`），
  标题 + 条数 + 路径，像菜单栏一样把不同工作区的会话隔开；未分组的会话归到最后的「未分组」组。
- 分组头在滚动时吸顶（sticky），筛选 / 搜索后只显示有命中会话的分组，组内条数是当前可见条数。
- 保留工具栏的工作区筛选下拉（选单个工作区后只剩它的分组头与行）。
- 组内顺序仍沿用父子相邻（`orderByLineage`）的规则。

### Tests

- `client-check` 新增 `(n)` 组 4 项：三个分组头 / 标题与计数 / 分组顺序 `HRRHRHR` / 筛选后只剩一组。
- `host-e2e 42/42` · `http-routes 47/47` · `titles 11/11` · 两个 restore probe 通过。

## [0.10.0] — 2027-01-01

### Added — 工作区区分

- **删除列表按工作区筛选**：当会话分布在多个工作区时，工具栏出现「工作区」下拉
  （`全部工作区（N） / dsh（8） / Desktop（1） / 未分组（N）`）；切换筛选会剪掉不在新视图里的已选会话，
  避免误删看不见的条目。只有一个工作区时不显示下拉。
- **每行显示所属工作区**：会话 meta 行新增 `工作区 · <标题>` 徽标（悬停看工作区路径），
  后接原目录；未登记在任何工作区的会话不显示徽标。
- **恢复列表显示原工作区**：`dsh · D:/dsh`（来自备份的 `workspace.json.bak` 快照），
  恢复后仍按快照回到原工作区。
- `/list` 的每行新增 `workspaceId` / `workspaceTitle` / `workspacePath` 字段（无归属时为 `null`）；
  `/backups` 的每条会话新增同样三个字段（来自备份快照）。

### Tests

- `host-e2e` 新增工作区字段断言（ws-1 行 / ws-2 行 / orphan 为 null）。
- `client-check` 新增 `(m)` 组 5 项：工作区筛选渲染、选项数量、行内徽标、筛选到单工作区、切回全部；
  `(l)` 新增恢复列表工作区标签断言。
- `host-e2e 42/42` · `http-routes 47/47` · `titles 11/11` · `restore-probe` · `restore-registry-probe` 通过。

## [0.9.2] — 2026-12-26

### Fixed — 恢复后的归属与恢复列表整理

- **恢复后工作区归属走官方写路径**：会话文件拷回后，先对原工作区调用
  `Workspace.attachSession(id)`（同时更新宿主内存、`workspace.json` 并派发 `domain/changed`，
  运行中的侧栏立刻认账，也不会被之后的内存写回覆盖）；原备份里归档/置顶的会话再经
  `archiveSession` / `pinSession` 恢复状态。软接口不可用时仍按文件对账兜底。
- **恢复失败回滚**：拷贝中途出错（或投影缓存写入失败）会删掉这次新建的会话目录，
  不再留下「半个会话」让重试卡在「目标会话已存在」。
- 备份列表的会话在 manifest 缺 `cwd` 时，从备份日志头部读 cwd（旧备份也能显示原目录）。
- 恢复结果条目显示会话名称（不再只有截断 id）；成功提示带原目录（`已恢复 → D:/dsh`）。

### Changed — 恢复列表更好读

- 同一会话出现在多个备份里只显示一条，取**最新**可恢复的备份，并标注「另有 N 个较早备份」。
- 没有任何可恢复会话的备份（失败删除留下的空壳，只有 manifest）不再列出。
- 当前已存在的会话显示「已存在」并禁用勾选，避免重复恢复报错。
- 排序按 `deletedAt` 时间，不再依赖目录名字典序。

### Tests

- `restore-registry-probe.mjs` 新增：确认恢复时调用 `Workspace.attachSession`（`workspace:attached`）。
- `client-check` (l) 新增分组/较早备份计数/隐藏空备份断言；`restore-probe` 通过；`host-e2e 42/42`、
  `http-routes 47/47`、`titles 11/11`、`core-probe` 通过。

## [0.9.1] — 2026-12-20

### Fixed — 恢复列表显示会话名

- 「从备份恢复」列表每行现在以 **会话名称** 为主（未命名会话显示「（未命名会话）」占位），
  后面跟等宽 id 与原目录。
- 标题来源：新备份的 `manifest.json`（删除时记录 `title`）→ 备份的投影缓存快照
  `storages/session_projcache/<id>.json` 的 `rows.title` / `rows.titleSnapshot` → 旧式整份缓存 `.bak`。
  **旧备份（没有 title 字段）也能显示出名称**，比如本机已有的 14:52:03 备份显示为 `Acknowledged`。

### Tests

- `restore-probe` 新增：manifest 标题、投影缓存标题两种来源均能列出。
- `client-check` (l) 新增一条：备份行显示会话标题。
- `host-e2e 42/42` · `http-routes 47/47` · `titles 11/11` · `core-probe` 通过。

## [0.9.0] — 2026-12-20

### Added — 从备份恢复

- 对话框底部新增 **「⟲ 从备份恢复」** 入口：打开后列出 `session-delete-backup/*` 的每个备份
  （删除时间、条数、大小），逐条勾选要恢复的会话 → 一键写回。
- 恢复内容：
  - `sessions/<id>/…` 会话目录（放回由会话 cwd 推导出的原项目目录）；
  - `storages/session_projcache/<id>.json` 投影缓存；
  - `workspace.json` 里的工作区归属（`sessionIds` / archived / pinned —— 只补缺失引用，不覆盖其它改动，写前留 `.bak-<时间戳>`）。
- 安全：备份目录名与 id 严格校验（拒绝路径穿越）；**不覆盖已存在的会话**（报「目标会话已存在」）；
  已删除的备份目录/缺失文件单条报错，不影响其它条目。
- 新接口：`GET /dsh-session-manager/backups`、`POST /dsh-session-manager/restore`（同一套回环/同源/口令栅栏）。
- 备份清单 `manifest.json` 现在额外记录 `cwd` 与 `dir`；旧备份没有记录时从会话日志头部读 cwd 兜底。

### Tests

- `restore-probe.mjs`：备份列表、恢复（目录+缓存+工作区归属）、拒绝覆盖、拒绝路径穿越 全部通过。
- `client-check` 新增 `(l)` 组 6 项（入口按钮 → 列表 → 勾选 → POST /restore → 结果面板）。
- `host-e2e 42/42`、`http-routes 47/47`（端点数 7→9）、`titles 11/11`、`core-probe` 通过。

## [0.8.0] — 2026-12-12

### Added

- **Rust 原生核心**（可选）：备份与删除会话目录的破坏性操作可以交给 Rust 实现，
  `lib/index.js` 按 `bin/<platform>-<arch>/dsh-session-manager-core[.exe]` →
  `bin/wasm32-wasip1/dsh-session-manager-core.wasm` → 原 JS 实现 三级回退，
  `DSM_CORE=0` 可强制关闭；核心失败自动退回 JS 并记录一条警告。
  - WASI 版由 Node 的 `node:wasi` 在宿主进程内执行，无需系统链接器；
    `npm run build:core` 自动挑选装了 `wasm32-wasip1` 的 toolchain。
  - 备份布局与 JS 版本完全一致，可互相还原。
- **运行中会话的小圆点**：会话名前面显示绿色圆点（2s 呼吸光晕，`prefers-reduced-motion` 时静止）。
- **进入动效**：遮罩淡入（160ms）、弹窗淡入+上移 6px+轻微缩放（200ms）、会话行逐行错峰
  （每行 30ms）、勾选弹跳；无结束动效；减少动效时全部关闭。

### Fixed

- 原生核心与 JS 一致：不再删除 DSH 自己管理的 `_no-cwd` 项目目录。

### Tests

- `host-e2e 42/42`（在 Rust 核心生效的路径下运行）、`http-routes 47/47`、`titles 11/11`、`client-check` 全绿。
- `research/core-probe.mjs`：确认删除确实由 Rust 核心执行（`scrubbed` 含 `core:rust`），
  以及核心缺席时回退 JS 仍能正确备份+删除。

## [0.3.0] — 2026-11-27

### Added

- **已删除会话计数**：插件现在记录**累计删除的会话数**，并显示在对话框标题下方
  （`已累计删除 N 个会话 · 最近 2026-11-27 19:52`）。删除结果面板同时给出
  「本次计入 N 个，累计 M 个」。
  - 计数文件：`<DSH_HOME>/dsh-session-manager/stats.json`（原子写入，可随时删除以清零）。
  - 只统计**真正删成功**的会话；跳过/失败/受保护的不计入。
  - 计数文件损坏或不可读时，列表与删除照常工作，界面会标注「计数文件不可读」。
  - `GET /status` 与 `GET /list` 也会返回 `deletedTotal`，方便外部脚本读取。

### Tests

- `host-e2e` **42/42**（新增 4 项：初始为 0、成功删除累加并落盘、失败不计、损坏文件自愈）。
- `client-check` 全绿（新增：计数器渲染与「本次计入 / 累计」结果文案）。

## [0.2.0] — 2026-11-21

### Added

- **「最后使用」时间**：每一行同时显示 **最后使用**（会话日志最后写入时间，取 `session.v4.jsonl.zstd`
  的 mtime）与 **创建于** 时间，都是本地绝对时间（`YYYY-MM-DD HH:mm`），悬停显示精确到秒；
  「最后使用」还带相对时间提示（`· 3 小时前`）。宿主侧 `list`/`resolve` 行新增 `updatedAt` 字段，
  列表也改为按最后使用排序（与侧边栏一致）。
- 搜索框现在也能匹配时间文本（例如输入 `2026-11`）。
- 会话标题为空时不再把 id 当标题显示，改为「未命名会话」占位 + 单独的等宽 id 徽标。

### Fixed

- **误删看不见的会话**：勾选「不在侧边栏」展开后选中的会话，在收起该作用域后仍留在选择集里，
  点删除会删掉**当前不可见**的会话。现在收起作用域会清理这些选择；若选择集里仍有被搜索条件
  隐藏的项，底部会显示「（N 项不在当前筛选）」提示。
- 提示条不再被随后的列表刷新立即抹掉（先 `load()` 再 `setNotice()`）。
- 空删除请求（`sessionIds: []`）不再创建一个只有 `manifest.json` 的空备份目录。
- 「找不到这个会话」的错误信息补充了可能原因（已删除 / 不属于当前 DSH_HOME）。

### Tests

- `host-e2e` **38/38**（新增：所有真实会话都必须带 `updatedAt`、列表按最后使用排序、空请求不建备份目录）。
- `client-check` 全绿（新增：最后使用时间渲染、作用域收起时清理选择）。

## [0.1.3] — 2026-11-15

### Fixed

- **强制刷新会话/工作区列表**：客户端插件 ctx 是**受限上下文**，直接 `ctx.get('sessions')`
  在真实客户端里拿不到会话服务，因此 0.1.1/0.1.2 的「删完自动刷新」可能被静默跳过，
  被删的会话就留在侧边栏的「未分组」里。现在改为官方注入方式
  `ctx.inject(['sessions'], …)` 取得刷新入口，删除后立即 `sessions.refresh()`
  （并再补一次 +700 ms 的延迟刷新），让被删会话从列表里彻底消失。
- 刷新不可用时不再静默：对话框会显示「（侧边栏刷新不可用，刷新页面即可）」。

### 测试

- 新增 `(h)` 组：在受限 ctx（`ctx.get('sessions')` 返回 undefined）下，刷新仍必须经
  `ctx.inject(['sessions'])` 成功执行。

## [0.1.2] — 2026-11-14

### Fixed

- **删除后的会话不再「暂存」到未分组（未设定工作区）。** 侧边栏把所有「不属于任何工作区」的会话
  收进未分组，而旧顺序是「先摘工作区、再删文件」：客户端缓存的列表还没刷新时，这条会话会先跳进
  未分组再消失。现在删除顺序改为
  **删磁盘 → 摘工作区 → 清 archived/pinned → 广播 `api-session/removed`**：
  - 文件先消失，宿主的会话清单（读取时实时扫描磁盘）不再包含它；
  - 再通过官方 `Workspace.detachSession()` 更新工作区（内存 + `workspace.json` + `domain/changed`）；
  - 最后广播 `api-session/removed`，所有已连接页面立即把该行从会话列表里删掉，
    不需要等刷新、更不需要重启。
- 前端在删除成功后额外做一次延迟刷新（+700ms），覆盖宿主索引/清单的异步收敛。

### 测试

- `host-e2e` 新增断言：删除后必须广播 `api-session/removed` 且携带被删 id（36/36）。

## [0.1.1] — 2026-11-14

### Added

- **删除后自动刷新会话列表。** 删除成功后：
  - 宿主通过官方的 `Workspace.detachSession()`（workspace domain 的写链）把会话从工作区摘掉，
    内存快照与 `workspace.json` 同步更新并派发 `domain/changed` —— 子会话/会话行**不需要重启**
    就会从侧边栏消失（之前只清磁盘文件，界面要等重启）。
  - 前端再主动调用客户端的 `sessions.refresh()` 拉一次列表（覆盖事件丢失、页面在后台等情况），
    弹窗内列表同样自动重载。
  - 对话框会显示「已刷新侧边栏会话列表」的状态提示；手动「刷新列表」按钮也会同时刷新侧边栏。
  - 删除结果里的 `scrubbed` 新增 `workspace:detached` / `registry-refreshed` 标记。

### Fixed

- 刷新助手早期在模块作用域里引用了 `hostCtx()`（那只在对话框作用域内可用），导致自动刷新静默
  失效；现在由调用方传入当前插件上下文。

## [0.1.0] — 2026-11-14

First public release. A DeepSeek Harness plugin that permanently deletes chat
sessions, with backup-first safety and a searchable multi-select UI.

### Added

- **Host half** (`lib/index.js`, `lib/store.js`)
  - Authoritative session listing from `sessionPersistence` (not `workspace.json`,
    which misses sessions that are not part of a workspace).
  - Real session titles resolved through `sessionTitle` → `sessionQuery.readTitleSnapshots`
    → projection-cache record → legacy unit file, with `titleSource` reported per row.
  - Id-driven `resolve(sessionIds)`: metadata for exactly the ids the page already knows
    (accepts an array, `{ sessionIds }`, `{ ids }`, or a comma-separated string; invalid ids
    are returned in `rejected[]` instead of failing the call; capped at 500 per call).
  - Backup-before-delete: session directory, projection-cache document (plus `.bak` siblings)
    and the two storage unit files are copied to
    `<DSH_HOME>/session-delete-backup/<timestamp>/` with a `manifest.json`.
    A failed backup aborts the deletion (fail-closed).
  - Deletion: whole session directory (both `session.v4.jsonl.zstd` and legacy
    `session.jsonl.zstd`), per-record projection cache, legacy `session_projcache.json`
    row, and every reference in `workspace.json` (`sessionIds`,
    `archivedSessionIds`, `pinnedSessionIds`) with a `.bak-<stamp>` kept before rewriting.
  - Guards: the current session, its descendants, and running sessions (unless
    `allowActive`) are refused; session ids are validated and every path is contained
    inside `<DSH_HOME>/sessions`.
  - Refuses to rewrite `workspace.json` while `global.pendingMutation` is set, and reports
    the skip honestly (`workspace:pending-mutation`).
  - HTTP endpoints registered through `ctx.webServer`: `GET /status`, `GET /token`,
    `GET /list`, `POST /resolve`, `POST /delete`, plus `GET /client.js` and `GET /boot.js`
    for the UI bundle. Registration waits for the `webServer` service with
    `ctx.inject(['webServer'], …)` — a plugin row mounts before the web server exists, and a
    one-shot `ctx.get('webServer')` at apply time is the race that used to leave the routes
    missing until a restart.
  - Security fence on every route: loopback/same-origin only, `application/json` required for
    writes, 64 KB body cap, CORS mirrored only for loopback origins, and — for the Electron
    desktop shell, whose `dsh-app://app` proxy strips `Origin`/`Sec-Fetch-Site` and re-injects
    the host cookie — the host cookie is accepted as same-origin evidence.
  - Optional, fail-soft Remote namespace (`ctx.remote.dshSessionManager.list/resolve/delete`)
    for builds where the typert protocol package is resolvable from the plugin.

- **Client half** (`client.js`)
  - A classic-script bundle (`window.__ModuleLoader__.load({ id, factory })`) that also works
    when loaded as a plain `<script src="…/boot.js">` (no module loader present).
  - Entry points: a session-row **“…” menu item** (`sidebar.workspaces.session.menu.item`,
    id `dsh-session-manager.delete`, order 500) and a **sidebar footer action** for bulk cleanup.
  - Dialog with search, multi-select, select-all, an “outside the sidebar” scope toggle, manual
    session-id entry, a backup switch, a “force delete running sessions” switch, per-id results,
    the backup directory, and a restart hint.
  - Rows show the **real session name**, a monospace session id, an absolute local timestamp
    (`YYYY-MM-DD HH:mm`, full timestamp in the tooltip), size, cwd, and badges for
    running / archived / orphan / protected / **child of a parent session** / **parent with N
    children**. Parents are listed immediately followed by their children.
  - Sessions that are not in the sidebar (sub-conversations and orphan records) are hidden by
    default and revealed by the scope toggle.
  - Transport chain: same-origin HTTP (the Electron proxy path) → neighbouring loopback ports →
    known loopback bases → a local listing file; no fabricated calls and no silent failures.
  - Automatic retry (4 × 400 ms) when the host is up but the plugin routes are not registered yet,
    so the first open after a restart no longer shows an error.

### Known limitations

- The running Host keeps `workspace` and `session_projcache` in memory, so the UI may need a
  refresh (or restart) before a deleted session disappears from the sidebar, even though the
  files are removed immediately. The delete result carries `restartRecommended: true`.
- Deleting a parent does not cascade to its children; they become individually deletable orphans.
- Backup directories are never pruned automatically.
- The Remote namespace is optional and experimental; the HTTP channel is the verified path.

[0.10.3]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.10.3
[0.10.2]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.10.2
[0.10.1]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.10.1
[0.10.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.10.0
[0.9.2]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.9.2
[0.9.1]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.9.1
[0.9.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.9.0
[0.8.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.8.0
[0.3.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.3.0
[0.2.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.2.0
[0.1.3]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.3
[0.1.2]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.2
[0.1.1]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.1
[0.1.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.0
