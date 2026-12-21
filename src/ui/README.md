# src/ui —— 自研控件层（替代 antd）

所有控件只依赖 `src/styles/variables.css` 的 token，状态由 `aria-*` / `data-*` 驱动。
**本项目不再引入 antd 与 @ant-design/icons**，需要新控件时先在这里加，不要在组件里写一次性样式。

```ts
import {
  Button, Input, Textarea, Field, Select,
  Switch, Slider, Segmented, RadioCard,
  Menu, PopoverMenu,
  Dialog, Drawer,
  FeedbackProvider, useToast, useConfirm,
  Tag, Kbd, Dot, Banner, Empty, Skeleton, Tooltip, Icon,
} from '../../ui'
```

## 组件速查

| 组件 | 关键 props | 说明 |
|---|---|---|
| `Button` | `variant: default\|primary\|ghost\|danger\|danger-solid`、`size: sm\|md\|lg`、`iconOnly` | 原生 button 属性透传 |
| `Input` | `icon`、`suffix`、`invalid`；forwardRef | 外壳负责描边与焦点环 |
| `Textarea` | `invalid`；forwardRef | 自动高度需自己监听 |
| `Field` | `label`、`hint`、`error`、`htmlFor` | 替代 Form.Item 的视觉部分 |
| `Select` | `value`、`onChange(value)`、`options: {value,label,disabled}[]`、`placeholder` | 原生 select 自定义外观 |
| `Switch` | `checked`、`onChange(next)`、`label` | `role="switch"` |
| `Slider` | `value`、`onChange(n)`、`min/max/step` | 原生 range，进度条用 `--pct` |
| `Segmented` | `value`、`options`、`onChange`、`block` | 2–4 档互斥 |
| `RadioCard` | `checked`、`title`、`description`、`tone: default\|danger`、`onSelect` | `role="radio"`，外层自己套 `role="radiogroup"` |
| `Menu` | `items: MenuItem[]`、`label` | `MenuItem` 含 `key/label/icon/hint/danger/disabled/type:'divider'/onClick` |
| `PopoverMenu` | `items`、`trigger: 'contextmenu'\|'click'`、`children`（单个元素） | 替代 Dropdown；右键或点击唤起 |
| `Dialog` | `open`、`onClose`、`title`、`subtitle`、`footer`、`width`、`bare` | 替代 Modal，Esc/遮罩关闭 |
| `Drawer` | `open`、`onClose`、`title`、`titleExtra`、`footer`、`width` | 替代 Drawer，主体默认双栏（`.ui-drawer__nav` + `.ui-drawer__content`） |
| `useToast()` | `show(text, { actionLabel, onAction })` | 替代 message；带撤销动作 |
| `useConfirm()` | `await confirm({ title, description, danger, confirmLabel })` | 替代 Popconfirm / Modal.confirm |
| `Banner` | `tone: info\|accent\|warn\|danger`、`icon` | 替代 Alert |
| `Empty` | `title`、`description`、`actions`、`icon` | 替代 Empty |
| `Tooltip` | `content`、`children` | 纯 CSS 浮层 |
| `Tag` / `Kbd` / `Dot` | `tone` | 标签 / 快捷键 / 状态点 |
| `Icon` | `name: IconName`、`size` | 见 `src/ui/icons.tsx` 的名字表 |

## 约定

1. **不要再 import antd**，也不要写 `className="ant-*"` 的覆盖样式。
2. 颜色只用 token：`--text / --text-secondary / --text-tertiary / --text-faint`、`--border / --border-strong`、
   `--surface / --surface-2 / --surface-3`、`--accent / --accent-soft / --accent-ink`、`--danger / --danger-soft`。
   不要写死 `#fff`（除 `--surface`）。
3. 圆角只用 `--radius-xs/sm/md/lg/xl`；静止表面不加阴影，浮层才用 `--shadow-md/lg`。
4. 过渡统一 `var(--dur-1) var(--ease)` / `var(--dur-2)`，只动 `transform`、`opacity`、`background`、`border-color`。
5. 密度由 `[data-density]` 提供的 `--card-min / --card-h / --grid-gap` 驱动，不要在组件里另写 `[data-density=...]` 分支。
6. 图标只从 `src/ui/icons` 取；分类图标的历史数据仍用 antd 名字，走 `renderIcon()` 映射。
