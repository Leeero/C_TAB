# C_TAB

一个 Chrome Manifest V3 新标签页扩展：把常用链接按分类整理成卡片网格，支持命令面板搜索、标签页会话、自定义背景与书签同步。数据只存在本机。

## 功能

### 布局
- **总览模式（默认）**：一页展示所有分类分区，左侧分类栏随滚动高亮（scroll-spy），点击分类滚动定位；分区可折叠，折叠状态会被记住。
- **专注模式**：只显示选中的分类（右上角一键切换，或在设置 → 外观里切换）。
- **四档密度**：紧凑 / 标准（横向行卡）/ 磁贴（约 132px 正方形大图标卡，标题最多两行、域名置底，标签收成小圆点并写入悬停提示）/ 列表（单行，标题左、域名右）。
- **响应式**：桌面端左侧 78px 图标+文字分类轨；≤900px 自动变成顶部横向可滚动 chips。
- **可选时钟**：搜索框左侧显示时间与日期（默认关闭）。

### 链接与分类
- 分类支持图标、颜色、重命名、删除；链接卡片支持拖拽排序、跨分区/拖到分类上移动、固定到底栏、备注与标签。
- **内联新增 / 快速编辑**：点击“添加链接”锚定单元格弹出表单（留空标题自动使用域名，不撑高网格行）；双击卡片、按 `F2` 或菜单“快速编辑”改标题和地址，“编辑全部字段…”打开完整弹窗。
- **标签可点击**：点击卡片上的标签即按 `tag:xxx` 过滤（只筛选，不展开命令面板）。
- **回收站**：删除的链接和分类进入回收站保留 30 天，可恢复 / 永久删除 / 清空；删除后 6 秒内也有“撤销”。
- **最近使用**：总览模式顶部显示最近打开过的链接（本地点击计数，不联网）。

### 搜索 / 命令面板
- 输入即匹配本地链接（标题 > 标签 > URL > 备注，关键词高亮）；结果里显示所属分类。
- 直接回车：用当前引擎搜索网页；输入看起来像网址时直接打开。
- `↑/↓` 或 `Tab` 选中条目后回车执行；`⌘/Ctrl+Enter` 后台打开；`Esc` 收起。
- 空查询时点击搜索框（或按 `⌘K` / `Ctrl+K` / `/`）展开面板，显示“最近使用”和“操作”（新建链接、新建分类、会话、设置、回收站、切换模式/主题、检测、导入导出）。
- 引擎切换：点击搜索框右侧引擎名、`Shift+Tab` 轮换，或 `!g` `!b` `!bd` `!gh` `!yt` 前缀。
- 粘贴网址时额外给出“打开”和“保存到 C_TAB”。

### 外观
- 主题：跟随系统 / 浅色 / 深色；6 个强调色预设（墨蓝 / 松绿 / 赭石 / 鸢尾紫 / 绛红 / 青碧）。
- 布局：**内容宽度**（全宽 · 适中 1680px · 窄 1440px，默认全宽）；**界面字号**（小 · 标准 · 大，缩放正文且卡片同步放大，控件尺寸不变）。
- 背景：纯色（预设 + 自定义取色）或上传背景图（裁剪 + 暗度 / 模糊 / 不透明度），图片以 Blob 存 IndexedDB。
- 所有颜色、圆角、阴影走 CSS token（`src/styles/variables.css`），主题由 `<html data-theme>` 驱动。

### 标签页会话
- 保存当前窗口的网页标签页（含固定状态与标签组），在新窗口中恢复。

### 其他
- **标签组打开**：把某个分类的全部链接一次性打开并按分类颜色归入同一 Chrome 标签组（可选权限 `tabGroups`）。
- **书签同步**：从 Chrome 书签栏导入（文件夹 → 分类，去重）；幂等导出到 `C_TAB Bookmarks`（可选权限 `bookmarks`）。
- **链接可达性检测**：手动触发、4 并发、24 小时内跳过已检测项；不可达链接卡片左上角显示红色标记，可切换“仅显示不可达”。
- **数据导入导出**：v3 JSON 备份包含分类、链接、标签、引擎、会话、设置和背景图；导入前可选择覆盖 / 追加 / 合并并预览影响，取消不会写入任何数据。
- **快速保存**：工具栏图标弹窗、页面/链接右键菜单“保存到 C_TAB”、快捷键 `Alt+Shift+D`。

### 键盘
| 操作 | 快捷键 |
|---|---|
| 聚焦搜索 / 打开命令面板 | `⌘K` / `Ctrl+K` / `/` |
| 打开当前分区前 9 个链接 | `Alt+1…9`（按住 Alt 显示角标） |
| 在卡片间移动焦点（roving tabindex，每张卡一个 Tab 停靠点） | 方向键 |
| 快速编辑当前卡片 | `F2` |
| 打开 C_TAB 并搜索 | `Alt+Shift+S` |
| 收藏当前页面 | `Alt+Shift+D` |

全局快捷键可在 `chrome://extensions/shortcuts` 修改。

## 架构

```
newtab / popup ──(chrome.runtime 消息)──▶ background service worker（唯一写入者）
                                                │ 串行队列 + 纯函数 applyCmd
                                                ▼
                                   chrome.storage.local['ctab:db']（权威数据）
                                                │ db/changed 广播（rev）
                                                ▼
                                  useSyncExternalStore → React 页面刷新
背景图 Blob：IndexedDB（ctab-wallpaper）
```

- **单一数据源**：所有数据在一个带 `schemaVersion` 与 `rev` 的 `DbV3` 对象中，存 `chrome.storage.local`；不使用 `storage.sync`。
- **单一写入者**：页面不直接写 storage，只通过 `db/dispatch` 提交命令（`link/add`、`link/move`、`link/use`、`category/remove`、`trash/restore`、`settings/update`、`session/save` …），由 background 的串行队列执行纯函数 `applyCmd` 并持久化，再广播新的 `rev`。
- **跨页面同步**：任意页面修改后，background 广播 `db/changed`，所有打开的 newtab/popup 自动拉取新快照。
- **旧数据自动迁移**：首次启动若本地没有 `ctab:db`，会从旧版的 `storage.sync` 分块和 `storage.local`（会话、背景图 data URL → IndexedDB）迁移一次。
- **最小权限**：常驻仅 `storage` / `tabs` / `activeTab` / `contextMenus` / `favicon`；`bookmarks`、`tabGroups` 为可选权限，在用户点击相关功能时申请。
- **不注入 content script**：右键菜单/快捷键的保存交互统一打开扩展自己的 popup（旧版 Chrome 走独立小窗口兜底）。
- **favicon 隐私**：使用 Chrome 内置 `_favicon` 接口，不再把域名发给第三方。

## 开发

环境要求：Node.js >= 18（CI 使用 Node 18）；目标浏览器 Chrome 111+（样式使用 `color-mix()`、`:has()`、`100dvh`）。

```bash
npm ci                   # 安装依赖
npm run dev:extension    # vite build --watch，输出到 dist/
npm run typecheck        # tsc -b（项目引用类型检查）
npm run lint             # ESLint
npm test                 # Vitest：9 个测试文件 / 87 个用例
npm run build:extension  # typecheck + vite build（自动复制 public/）
npm run test:build       # 构建并打成 c-tab.zip
```

安装到 Chrome：`chrome://extensions` → 开启开发者模式 → “加载已解压的扩展程序” → 选择 `dist/`。

> `npm run build` 使用项目引用（`tsconfig.json` 的 `references`），必须用 `tsc -b` 才能检查类型；单独的 `tsc` 是空操作。

## 目录结构

```
src/
├─ App.tsx                  # 新标签页装配：布局、分区、弹窗状态、事件编排
├─ main.tsx                 # newtab 入口（先取快照并应用主题，避免闪烁）
├─ background/background.ts # 唯一写入者 + 消息路由 + 右键/快捷键
├─ popup/                   # 轻量保存弹窗
├─ shared/db/               # schema / applyCmd（纯函数）/ import / legacy 迁移 / 页面客户端
├─ shared/wallpaper/idb.ts  # 背景图 Blob 存取（IndexedDB）
├─ ui/                      # 自研控件层（零组件库）：Button/Input/Select/Menu/Dialog/Drawer/Toast…
├─ components/
│  ├─ AppHeader/            # 时钟 + 搜索 + 操作
│  ├─ SearchBox/            # 搜索框 / 命令面板
│  ├─ CategoryDock/         # 分类导航（固定左栏 / 顶部 chips）
│  ├─ LinkSection/          # 分类分区（折叠、拖拽放置、内联新增）
│  ├─ LinkCard/             # 链接卡片（三种密度、标签、角标）
│  ├─ InlineLinkForm/       # 网格内联表单
│  ├─ SettingsDrawer/       # 标签页式设置 + 回收站
│  ├─ SessionManager/ BackgroundEditor/ ImportDialog/ EmptyBoard/ Clock/ …
├─ hooks/                   # useWallpaper（Blob → objectURL）、useSystemDark
├─ utils/                   # 搜索解析与排序、书签、会话、标签组、健康检测、favicon、权限、主题 token、图标映射
├─ config/searchEngines.ts  # 内置引擎、bang 快捷前缀、URL 生成
├─ styles/                  # reset / variables（设计 token）/ global / theme / animations
└─ test/                    # 单元、组件与 App 集成测试
public/
├─ manifest.json            # MV3 清单（唯一来源）
└─ icons/                   # 扩展图标 + bing.svg
```

## 设计系统

界面不依赖任何组件库（antd 已于 v2.1 移除），全部控件在 `src/ui/` 内自研：

- **token 唯一来源**：`src/styles/variables.css`。颜色、圆角、阴影、动效、密度都在这里；换肤只改 `<html data-theme>`，密度只改容器上的 `data-density`（三个变量 `--card-min` / `--card-h` / `--grid-gap` 驱动所有网格）。
- **控件**：`Button`（5 变体 × 3 尺寸 × loading）、`Input/Textarea/Field`、`Select`（原生 select 自定义外观）、`Switch/Slider/Segmented/RadioCard`、`Menu/PopoverMenu`（右键与 ⋯ 菜单，替代 Dropdown）、`Dialog/Drawer`（原生 portal + Esc/遮罩关闭）、`Toast/Confirm`（`useToast` / `useConfirm` 替代 message 与 Popconfirm）、`Banner/Empty/Tooltip/Tag/Kbd/Dot/Skeleton`。
- **图标**：`src/ui/icons.tsx` 的 60+ 个线性 SVG；分类图标的历史数据仍是 antd 图标名，`utils/iconUtils` 负责映射，**不需要迁移已有数据**。
- **约定**：状态由 `aria-*` / `data-*` 驱动样式；静止表面只用 1px 发丝线分层，阴影只给浮层；动效只动 `transform` / `opacity`。详见 `src/ui/README.md`。
- **收益**：产物 `dist/` 从 1.2 MB 降到 408 KB，主 chunk 从 832 KB（gzip 270 KB）降到 80 KB（gzip 27 KB）。

视觉稿与设计说明在 `design/v1/`（`README.md` + `screens/`）。

## 测试

`src/test/` 共 9 个测试文件、87 个用例：

- `db.test.ts`：URL 规范化、数据清洗、`applyCmd`（增删改移/排序/恢复/设置/会话）、回收站、使用计数、新字段默认值。
- `import.test.ts`：v3 与旧版导出解析、非法链接丢弃、追加/合并/覆盖语义、回收站不被改动、预览统计一致。
- `search.test.ts`：`!bang` / `tag:` 解析、网址识别、本地匹配排序、最近/常用、高亮切片。
- `searchEngines.test.ts`：引擎 URL 生成、bang 覆盖与回退、编码。
- `theme.test.ts`：强调色 token 推导、主题写入 `<html>`。
- `ui.test.tsx`：命令面板键盘行为（回车 / 输入法 / 方向键 / Esc / bang / 网址 / 操作项）；导入弹窗取消不触发导入。
- `app.test.tsx`：App 集成（总览/专注渲染、内联新增、标签筛选、删除撤销、Alt+数字快捷键），用内存版 background 消息驱动。
- `iconUtils.test.ts`：图标关键词映射。
- `settings.test.tsx`：设置抽屉的 6 个导航项、强调色选中态、主题与密度写入、回收站空态。

## 版本与发布

- `package.json`、`public/manifest.json` 版本保持同步（当前 2.1.0）。
- `.github/workflows/ci.yml`：`npm ci` → `typecheck` → `lint` → `test` → `build:extension`。
- `.github/workflows/release.yml`：使用 `npm ci`，tag 推送时构建并发布 `c-tab.zip`。
- `c-tab.zip`、`dist/` 不进版本库。
