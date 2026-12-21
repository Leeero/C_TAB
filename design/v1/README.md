# C_TAB 视觉稿 v1 · 静默工作台

> 目标：在**完全移除 antd**的前提下，重新设计插件的整体视觉与交互。
> 本目录是纯静态视觉稿（HTML + 手写 CSS + 少量演示脚本），不含任何组件库依赖，也不改动 `src/` 一行代码。

## 怎么打开

```bash
cd design/v1 && python3 -m http.server 5202
```

| 页面 | URL | 内容 |
|---|---|---|
| 设计语言 | `http://127.0.0.1:5202/01-system.html` | 色彩 / 字体 / 间距 / 图标 / 18 种控件 |
| 新标签页 | `http://127.0.0.1:5202/02-newtab.html` | 主界面（浅色） |
| 同上 · 深色 | `…/02-newtab.html?theme=dark` | 主界面（深色） |
| 命令面板 | `…/02-newtab.html?overlay=palette` | ⌘K 面板展开态 |
| 设置抽屉 | `…/02-newtab.html?overlay=settings` | 双栏 Inspector |
| 导入数据 | `…/02-newtab.html?overlay=import` | 导入弹窗（含新旧格式提示） |
| 交互状态板 | `http://127.0.0.1:5202/03-states.html` | 9 组状态与细节 |

不开服务器也可以直接看 `screens/` 下的静态截图：

`01-design-system.png` · `02-newtab-light.png` · `03-newtab-dark.png` ·
`04-command-palette.png` · `05-settings-light.png` · `06-settings-dark.png` ·
`07-import-dialog.png` · `08-states.png`

## 设计方向：静默工作台

现有界面是 antd 默认外观 + 自定义变量：白色卡片浮在灰底上、圆角阴影堆叠、控件语言来自组件库而不是产品本身。
新方向反过来——**内容承担视觉重量，界面尽量消失**：

- **纸感中性色**：底色 `#f6f6f3`（暖白，不是纯白），表面纯白。深浅色之间只靠一条 1px 发丝线分层，不用阴影做分隔。
- **一个强调色**：墨蓝 `#3a5bc7`，只出现在选中态、主按钮、焦点环和少量图标上。其余全部是中性灰阶。
- **阴影只给浮层**：卡片静止时零阴影，悬停抬升 1px + 一级阴影；弹窗/抽屉/菜单才用 `sh-2`/`sh-3`。
- **字号收窄到 5 档**：20（时钟）/ 16（标题）/ 13（控件与正文）/ 12（元信息）/ 11（分组标签）。现有 antd 的 14px 正文偏大、层级偏平。
- **圆角收敛**：卡片 14px、控件 10px、标签 6px、浮层 18px。现状 6/10/14/20 混用，同一屏里出现 4 种圆角。
- **动效只动 transform/opacity**：110ms 悬停、170ms 浮层、240ms 抽屉，统一 `cubic-bezier(.2,.7,.3,1)`。

## 交互改动（对照现状）

| # | 现状 | 新方案 | 理由 |
|---|---|---|---|
| 1 | 搜索框在顶栏中间，行为已升级为命令面板 | **保留，并把它做成唯一入口**：顶栏是一颗 "搜索胶囊"，⌘K 聚焦，面板分为「本地链接 / 搜索 / 操作」三组 | 用户路径只有一个起点，减少“去哪儿点”的犹豫 |
| 2 | 编辑链接 = 弹 Modal 填 5 个字段 | **双击卡片就地编辑**标题与网址，`⌘↵` 保存、`esc` 取消；“更多字段”（分类/备注/标签）才进二级面板 | 90% 的编辑只改标题或网址，Modal 是过度打断 |
| 3 | 分类/链接操作用 hover 浮现的按钮 + Dropdown | **右键菜单**（分类与卡片都是），菜单里带快捷键提示 | 操作集中在一处，卡片视觉更干净；hover 按钮在触控板上难命中 |
| 4 | 设置抽屉是 6 个 Tabs 纵向堆叠 | **双栏 Inspector**：左侧固定导航（外观/搜索/链接/数据/会话/关于），右侧分组 Panel，底部常驻“自动保存”状态 | 现在是 760px 宽的单列滚动，分组切换要回顶部；双栏让长内容可定位 |
| 5 | 删除/导入等破坏性操作用 Modal 确认 | **原地执行 + 可撤销 Toast**（删除类）；**覆盖导入**仍保留确认，但用 RadioCard 把三种模式的影响写清楚 | 撤销比确认更省事，也更容易补救误操作 |
| 6 | 分类导航是 108px 宽图标+文字竖栏 | 收窄为 **78px 轨道**，主区多出 30px；选中态用 3px 强调色竖条 + 白底，信息层级更清楚 | 与卡片密度配合，可视列数 +1 |
| 7 | 密度三档（紧凑/标准/列表） | 保留，改为**只改卡片网格的三个 CSS 变量**（`--card-min/--card-h/--gap`），字号不变 | 现在是散布各处的 `[data-density]` 覆盖规则，容易漏改 |
| 8 | 焦点样式依赖 antd 默认 | 全站统一 `2px accent + 2px offset` 焦点环，卡片与按钮都可见 | 键盘导航是这类工具的高频路径（⌥1-9 切分类） |
| 9 | 空状态是 antd Empty | 自绘 Empty：图标瓦片 + 一句解释 + 两个动作 | antd Empty 的插画风格与产品调性冲突 |
| 10 | 壁纸设置是滑条组 | 保留滑条，但增加**缩略图 + 更新时间**，并把不透明度/模糊做成带数值的行 | 用户需要知道“现在用的是哪张图” |

## 组件实现（全部自研）

现有 antd 用量与替代方案：

| antd | 替代 | 备注 |
|---|---|---|
| `Button` / `Space` | `.btn` + `.row/.stack` | 5 个变体：primary/default/ghost/danger/icon |
| `Input` / `Input.TextArea` / 表单校验 | `.field` + `.input` | 错误态用 `.input--invalid` + `.field__hint--error`，不再需要 Form 实例 |
| `Modal` | 原生 `<dialog>` + `.overlay/.dialog` | 焦点捕获用 `<dialog>` 自带能力；本项目只需 3 处弹窗 |
| `Drawer` | `.overlay--drawer + .drawer` | 同样的双栏结构，纯 CSS 布局 |
| `Dropdown` / `Menu` | `.menu` | 定位用 Popover API 或一个 40 行的定位 hook |
| `Radio` / `Radio.Group` | `.radio-card`（视觉）+ 原生 `<input type=radio>`（语义） | 导入模式这种“带解释的选择”必须卡片化 |
| `Switch` / `Checkbox` | `.switch` / `.check` | 用 `role="switch"` + `aria-checked`，无受控组件负担 |
| `Slider` | `.range`（原生 `input[type=range]` + `--pct`） | 去掉 antd Slider 的鼠标拖拽逻辑，改原生 |
| `Tabs` | `.seg`（分段控件）/ `.nav-item` | 设置页两处 Tabs 全部换成左侧导航 |
| `Tag` / `Badge` / `Tooltip` | `.tag` / `.dot` / `.tip` | Tooltip 用 `title` + 自绘浮层，或 CSS `attr()` |
| `message` / `notification` | `.toast` | 单例队列 + 3.2s 自动消失，支持撤销回调 |
| `Empty` / `Skeleton` | `.empty` / `.skel` | — |
| `App` / `ConfigProvider`（主题） | CSS 变量 + `<html data-theme>` | 现有 `applyTheme` 逻辑可直接复用，删掉 `ConfigProvider` 包装 |
| `@ant-design/icons` | 24 个内联 SVG symbol | 现约 20 处图标引用，1.6px 描边统一 |

## 迁移计划（建议分 3 个 PR）

1. **基础设施**（半天）：落地 `tokens.css`；把 `variables.css` 的旧变量映射到新 token；`applyTheme` 改为写 `data-theme`/`data-density`。此时 antd 仍在，界面不变。
2. **换控件**（1–2 天）：按“引用最多的优先”——Button/Input/Modal/Dropdown 先换，再换 Switch/Slider/Radio/Tabs；每换一个删掉对应的 antd import 与 CSS 覆盖（`App.css` 里约 40 条 `ant-*` 覆盖会逐条消失）。
3. **调交互**（1–2 天）：就地编辑、右键菜单、Toast 撤销、设置抽屉双栏。这一步动的是 `App.tsx` 与 `SettingsDrawer`，需要补 5–8 个测试（现有 `ui.test.tsx` 已覆盖导入弹窗，可平移）。

## 体积与风险

- 当前产物：`main` 832 kB（gzip 270 kB）、`theme` 147 kB（gzip 48 kB），其中 antd + `@ant-design/icons` 占主要部分。
- **预估**（未实测）：移除后主包 gzip 约 110–130 kB。真正收益在启动解析时间，而不是下载。
- 风险 1：antd 的 `App`/`ConfigProvider` 还承担了暗色算法与部分弹层容器，替换时要注意 `<html>` 主题属性与 React 渲染顺序（现有 `applyTheme` 已在 bootstrap 里先跑，可直接沿用）。
- 风险 2：`Modal`/`Drawer` 的焦点捕获与滚动锁定要自己处理，建议直接用原生 `<dialog>` + `showModal()`，不要手写 trap。
- 风险 3：现有 8 个测试文件里有用 `getByRole`/`aria-*` 的断言，自研控件必须保持同样的语义属性（本稿的类名已按 `aria-selected`/`aria-checked`/`aria-current` 驱动样式，正是为了这一点）。

## 需要你拍板的 5 件事

1. **强调色**：默认从 `#1890ff`（antd 蓝）换成墨蓝 `#3a5bc7`？还是保留原蓝、只换中性色？
2. **左侧轨道**：78px 图标+文字（本稿）／56px 纯图标（更宽的内容区，但需要 tooltip）／顶部横向 chips（移动端友好，桌面端浪费纵向空间）。
3. **就地编辑**：是否接受“双击卡片即可改标题”，把完整编辑降级为二级入口？
4. **密度三档**：保留三档，还是砍成“标准 / 紧凑”两档降低维护面？
5. **落地顺序**：先只换视觉（保持 antd 控件外观自研化）跑一版，还是直接做完整替换（含交互改动）？

## 文件

```
design/v1/
├── tokens.css      设计 token（颜色/字体/间距/圆角/阴影/动效/密度）
├── ui.css          自研组件层（按钮到 Toast 共 13 类）
├── screens.css     界面骨架（轨道/顶栏/网格/底栏/面板/视觉稿排版）
├── mock.js         主题与状态切换（仅为演示，非产品代码）
├── 01-system.html  设计语言与组件库
├── 02-newtab.html  主界面 + 三个覆盖层（?overlay=palette|settings|import）
└── 03-states.html  9 组交互状态
```

---

## 已落地（2026-12）

本目录的五项决策已按选定方向实现：墨蓝强调色、78px 图标+文字轨道、就地编辑、三档密度、视觉与交互一起重构。
antd 与 @ant-design/icons 已移除，控件层在 `src/ui/`（见其 README）。实现后的真实界面截图：

`09-implemented-light.png` · `10-implemented-dark.png` · `11-implemented-settings.png` · `12-implemented-palette.png`
