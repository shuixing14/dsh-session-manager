# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.7.0] — 2026-12-05

### Changed — 回到最初的界面

按你的要求，界面**恢复到动手美化之前（0.3.0 时期）的原始外观**：

- 移除 shadcn/ui 与 Fluent 2 两套主题、主题切换按钮及 `localStorage` 主题记忆；
  回到最初的中性浅色外观：品牌蓝强调、扁平列表行、普通开启/关闭开关、纯红删除按钮。
- 对话框尺寸保持上一版的 `720px`（max-height `820px`）。
- 宿主端（`lib/`）自 0.3.0 起未改动，本次只回退 `client.js` 的样式与相关标记；
  计数、最后使用时间、父子标注、自动刷新等**功能全部保留**。
- 截图换回 0.3.0 时期的版本；删除仅用于主题校验的 `research/mock/` 与 `measure-themes.mjs`。

### Tests

- `client-check` 全绿（移除仅针对主题切换的 `(k)` 组 8 项，其余 160+ 断言保留）；
  `host-e2e 42/42`、`http-routes 47/47`、`titles 11/11`。

## [0.6.1] — 2026-12-05

### Fixed — 窗口尺寸

- **对话框恢复为改主题之前的尺寸**：宽度回到 `720px`（max-height `820px`）。
- **切换主题不再改变窗口大小**：两套主题此前有几处影响布局的差异，现在已统一——
  Fluent 标题字号 15px → 16px、Fluent 搜索框边框改为四边 1px（下划线用 `inset` 阴影绘制，
  聚焦时不再变成 2px 边框）、徽标字重统一为 500（避免换行差异）。
- 新增离线校验脚本 `research/measure-themes.mjs`：用 headless Edge 实测两套主题的
  `.dsm-modal` / 头部 / 列表 / 底部尺寸，要求逐项相等（当前 `720×786` 完全一致）。

### Tests

- `measure-themes` → `METRICS_EQUAL`（modal 720×786、head 678×42、list 678×403、foot 678×85，两主题一致）
- `client-check` 全绿；`host-e2e 42/42`、`http-routes 47/47`、`titles 11/11`。

## [0.6.0] — 2026-12-04

### Added — Fluent 2 主题 + 主题切换按钮

- 新增 **Fluent 2（Windows 11）主题**：亚克力半透明底、`#0f6cbd` 强调蓝、下划线搜索框、
  蓝色选中行（左侧 3px 强调条）、4px 控件圆角、Fluent 阴影。
- 对话框右上角新增 **主题切换按钮**（调色板图标，悬停显示当前主题名）：
  在 **shadcn/ui** 与 **Fluent 2** 之间切换，选择持久化到 `localStorage`
  （键 `dsh-session-manager:theme`），下次打开沿用；默认 shadcn/ui。
- 两套主题共用同一套 `--m-*` token 与 DOM，仅切换 token 值，不影响任何功能与测试。
- 暗色模式下两套主题各自有对应配色。

### Tests

- `client-check` 新增 `(k)` 组 8 项：按钮存在、默认主题、切换、持久化、再切回。
- `host-e2e 42/42`、`http-routes 47/47`、`titles 11/11`。

## [0.5.0] — 2026-12-04

### Changed — 界面改用 shadcn/ui 风格

按对比图选定的 **shadcn/ui（★129k，zinc + new-york 风格）** 重做整个对话框：

- **配色**：纯白底、`#e4e4e7` 细边框、`#09090b` 主文字；主按钮改为 **黑色（primary）**，
  删除按钮用 shadcn 的 **destructive 红**；不再使用品牌渐变与彩色强调。
- **圆角/阴影**：对话框 12px、按钮/输入框 8px、列表行 6px、徽标 6px；阴影收敛为 shadcn 的
  `shadow-lg` 级别，去掉发光与渐变描边。
- **字排**：标题 16px / 600 / tracking-tight；行标题 13px 600；元信息 11.5px muted。
- **列表**：外层 1px 边框容器 + 内边距 4px；行 hover /选中 使用 `#f4f4f5`（muted），
  选中不再有强调条；复选框为黑底白勾；id 为灰底等宽小胶囊。
- **徽标**：统一 6px 圆角灰底；运行中绿点、残留记录琥珀、受保护虚线描边。
- **底部**：Switch 为 zinc 风格（选中黑轨道），取消为 outline 按钮，删除为红底 + 数量徽标。
- **暗色**：整套 `--m-*` token 在 `body[data-ds-dark-theme]` 下切换为 zinc-950 底。
- 状态图标、结果面板、空状态同步换成中性灰风格；窄屏隐藏图标与 id。

### Tests

- `client-check` 全绿；`host-e2e 42/42`、`http-routes 47/47`、`titles 11/11`。

## [0.4.0] — 2026-12-04

### Changed — 界面重做

对话框整体换成与 DSH 一致的新视觉：

- **标题区**：渐变色图标块 + 标题 + 副标题（「删除前自动备份，一次清理多条会话」），顶部一条品牌渐变细线。
- **统计**：累计删除数改为 **胶囊 chip**（带品牌色圆点）+「最近一次」时间 chip；不可读时用警示色 chip。
- **搜索**：38px 圆角搜索框，聚焦时品牌色描边 + 3px 光晕。
- **列表**：每行变成独立卡片；选中行有左侧渐变强调条 + 淡蓝底 + 描边；悬停有轻微描边；
  子会话用 **L 形引导线** 缩进；自定义细滚动条。
- **徽标**：运行中带绿点、父/子会话、已归档、残留记录统一胶囊样式。
- **结果面板**：成功/失败用彩色数字，「✓ / ×」方形色块；备份目录等宽字体展示。
- **底部**：开关变成胶囊按钮（选中时有底色），主按钮为红色渐变 + 数量徽标（`删除 2`）。
- **空状态**：加载 / 空列表 / 无匹配都有图标占位。
- 细节：`prefers-reduced-motion` 时关闭动效、窄屏适配、暗色主题下阴影与底色单独调整。

### Tests

- `client-check` 全绿（新增结构不影响既有 160+ 断言）；`host-e2e 42/42`、`http-routes 47/47`、`titles 11/11`。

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

[0.7.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.7.0
[0.6.1]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.6.1
[0.6.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.6.0
[0.5.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.5.0
[0.4.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.4.0
[0.3.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.3.0
[0.2.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.2.0
[0.1.3]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.3
[0.1.2]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.2
[0.1.1]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.1
[0.1.0]: https://github.com/shuixing14/dsh-session-manager/releases/tag/v0.1.0
