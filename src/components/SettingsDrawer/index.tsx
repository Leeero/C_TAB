import { useCallback, useEffect, useRef, useState } from 'react'
import type { FC, ReactNode } from 'react'
import {
  Button, Dialog, Dot, Drawer, Icon, Input, Kbd, Segmented, Slider, Switch, Tag, Tooltip, useConfirm,
} from '../../ui'
import type { ConfirmOptions, IconName } from '../../ui'
import { builtinSearchEngines } from '../../config/searchEngines'
import { DEFAULT_SETTINGS, genId, isHttpUrl } from '../../shared/db/schema'
import { mutate, useDb } from '../../shared/db/client'
import type { SettingsPatch } from '../../shared/db/apply'
import type { ContentWidth, Density, ThemeMode, UiScale } from '../../types'
import { ACCENT_PRESETS } from '../../utils/theme'
import TrashPanel from './TrashPanel'
import './index.css'

export type SettingsTab = 'appearance' | 'search' | 'links' | 'data' | 'sessions' | 'about'

interface SettingsHealthProps {
  brokenCount: number
  checking: boolean
  checked: number
  total: number
  onlyBroken: boolean
  onToggleOnlyBroken: (value: boolean) => void
  onCheck: () => void
}

interface SettingsDrawerProps {
  open: boolean
  activeTab: SettingsTab
  onTabChange: (tab: SettingsTab) => void
  onClose: () => void
  wallpaperUrl: string
  health: SettingsHealthProps
  syncingBookmarks: boolean
  onImportBookmarks: () => void
  onExportBookmarks: () => void
  onExportData: () => void
  onPickImportFile: () => void
  onUploadBackground: (file: File) => void
  onSelectColor: (color: string) => void
  onRemoveBackground: () => void
  onOpenSessions: () => void
  notify: (type: 'success' | 'error', msg: string) => void
}

/** 左导航：key 与 SettingsTab 一一对应，图标只从 src/ui/icons 取 */
const NAV_ITEMS: ReadonlyArray<{ key: SettingsTab; label: string; icon: IconName }> = [
  { key: 'appearance', label: '外观', icon: 'sun' },
  { key: 'search', label: '搜索', icon: 'search' },
  { key: 'links', label: '链接', icon: 'link' },
  { key: 'data', label: '数据', icon: 'download' },
  { key: 'sessions', label: '会话', icon: 'history' },
  { key: 'about', label: '关于', icon: 'info' },
]

/** 背景预设：与暖白纸感中性色同一家族；选深色预设时界面会自动切到深色 token */
const PRESET_COLORS = [
  { value: '#ffffff', name: '纸白' },
  { value: '#f6f6f3', name: '暖白' },
  { value: '#eef0ea', name: '苔纸' },
  { value: '#e8eef7', name: '雾蓝' },
  { value: '#f4ede4', name: '米杏' },
  { value: '#f3e8ec', name: '藕粉' },
  { value: '#1c1e22', name: '石墨' },
  { value: '#0f1012', name: '墨黑' },
]

const WIDTH_OPTIONS: Array<{ value: ContentWidth; label: string }> = [
  { value: 'full', label: '全宽' },
  { value: 'wide', label: '适中' },
  { value: 'narrow', label: '窄' },
]

const SCALE_OPTIONS: Array<{ value: UiScale; label: string }> = [
  { value: 'sm', label: '小' },
  { value: 'md', label: '标准' },
  { value: 'lg', label: '大' },
]

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
  { value: 'system', label: '跟随系统' },
]

const DENSITY_OPTIONS: Array<{ value: Density; label: string }> = [
  { value: 'compact', label: '紧凑' },
  { value: 'standard', label: '标准' },
  { value: 'tile', label: '磁贴' },
  { value: 'list', label: '列表' },
]

/** 一行设置：左标题 + 说明，右侧控件右对齐（54px 行高由 .ui-panel__row 提供） */
const PanelRow: FC<{ name: ReactNode; desc?: ReactNode; children?: ReactNode }> = ({ name, desc, children }) => (
  <div className="ui-panel__row">
    <div className="ui-panel__text">
      <div className="ui-panel__name">{name}</div>
      {desc && <div className="ui-panel__desc">{desc}</div>}
    </div>
    {children}
  </div>
)

/**
 * 滑杆行：拖动时只更新本地值，松手（pointerup / 键盘 keyup / 失焦）才写库，
 * 避免一次拖动产生几十条 settings/update。
 */
const SliderRow: FC<{
  label: string
  min: number
  max: number
  value: number
  unit: string
  onCommit: (value: number) => void
}> = ({ label, min, max, value, unit, onCommit }) => {
  const [local, setLocal] = useState(value)
  useEffect(() => setLocal(value), [value])

  const commit = (): void => {
    if (local !== value) onCommit(local)
  }

  return (
    <div className="ui-panel__row ui-panel__row--stack" onPointerUp={commit} onKeyUp={commit} onBlur={commit}>
      <div className="ui-row ui-row--between">
        <span className="ui-panel__name">{label}</span>
        <span className="settings-value">
          {local}
          {unit}
        </span>
      </div>
      <Slider min={min} max={max} value={local} label={label} onChange={setLocal} />
    </div>
  )
}

const SettingsDrawer: FC<SettingsDrawerProps> = ({
  open,
  activeTab,
  onTabChange,
  onClose,
  wallpaperUrl,
  health,
  syncingBookmarks,
  onImportBookmarks,
  onExportBookmarks,
  onExportData,
  onPickImportFile,
  onUploadBackground,
  onSelectColor,
  onRemoveBackground,
  onOpenSessions,
  notify,
}) => {
  const db = useDb()
  const confirm = useConfirm()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [isEngineModalOpen, setIsEngineModalOpen] = useState(false)
  const [newEngineName, setNewEngineName] = useState('')
  const [newEngineUrl, setNewEngineUrl] = useState('')

  // 弹窗/确认框打开时，Esc 只关上层，不连抽屉一起关
  const dialogOpenRef = useRef(false)
  const askConfirm = useCallback(
    async (options: ConfirmOptions): Promise<boolean> => {
      dialogOpenRef.current = true
      try {
        return await confirm(options)
      } finally {
        dialogOpenRef.current = false
      }
    },
    [confirm],
  )

  const handleRequestClose = useCallback((): void => {
    if (dialogOpenRef.current || isEngineModalOpen) return
    onClose()
  }, [isEngineModalOpen, onClose])

  if (!db) return null

  const settings = db.settings
  const background = settings.background
  const allEngines = [...builtinSearchEngines, ...db.engines]
  const manifest = chrome.runtime.getManifest() as chrome.runtime.Manifest & { minimum_chrome_version?: string }

  const updateSettings = (patch: SettingsPatch): void => {
    void mutate({ type: 'settings/update', patch }).catch(error => {
      console.error('C_TAB: 保存设置失败', error)
      notify('error', '保存设置失败')
    })
  }

  const customColor = background.kind === 'color' && /^#[0-9a-fA-F]{6}$/.test(background.color)
    ? background.color
    : '#f6f6f3'
  const hasCustomBackground = background.kind === 'image' || Boolean(background.color)

  const handleAddEngine = (): void => {
    const name = newEngineName.trim()
    const searchUrl = newEngineUrl.trim()
    if (!name || !searchUrl) {
      notify('error', '请填写引擎名称和搜索 URL')
      return
    }
    if (!searchUrl.includes('{keyword}')) {
      notify('error', '搜索 URL 必须包含 {keyword} 占位符')
      return
    }
    if (!isHttpUrl(searchUrl.replace('{keyword}', 'test'))) {
      notify('error', '搜索 URL 只支持 http/https')
      return
    }
    void mutate({ type: 'engine/add', engine: { id: `custom_${genId()}`, name, searchUrl, isBuiltin: false } })
      .then(() => {
        notify('success', '搜索引擎已添加')
        setNewEngineName('')
        setNewEngineUrl('')
        setIsEngineModalOpen(false)
      })
      .catch(() => notify('error', '添加搜索引擎失败'))
  }

  const handleRemoveEngine = async (name: string, id: string): Promise<void> => {
    const ok = await askConfirm({
      title: `删除搜索引擎「${name}」？`,
      description: '删除后可以随时重新添加，不影响已保存的链接。',
      confirmLabel: '删除',
      danger: true,
    })
    if (!ok) return
    try {
      await mutate({ type: 'engine/remove', id })
      notify('success', '已删除引擎')
    } catch {
      notify('error', '删除引擎失败')
    }
  }

  const handleResetDefaults = (): void => {
    void (async () => {
      const ok = await askConfirm({
        title: '恢复默认设置？',
        description: '主题、强调色、密度、时钟、背景与默认搜索引擎都会回到初始值；分类、链接与会话不受影响。',
        confirmLabel: '恢复默认',
        danger: true,
      })
      if (!ok) return
      if (hasCustomBackground) onRemoveBackground()
      updateSettings({
        theme: DEFAULT_SETTINGS.theme,
        accent: DEFAULT_SETTINGS.accent,
        density: DEFAULT_SETTINGS.density,
        focusMode: DEFAULT_SETTINGS.focusMode,
        showClock: DEFAULT_SETTINGS.showClock,
        openInNewTab: DEFAULT_SETTINGS.openInNewTab,
        searchEngine: DEFAULT_SETTINGS.searchEngine,
        background: { ...DEFAULT_SETTINGS.background, updatedAt: Date.now() },
      })
      notify('success', '已恢复默认设置')
    })()
  }

  /* ── 外观 ─────────────────────────────────────────── */
  const appearanceTab = (
    <>
      <div className="ui-section-label">主题</div>
      <div className="ui-panel">
        <PanelRow name="外观模式" desc="跟随系统时，切换系统深浅色会自动同步。">
          <Segmented<ThemeMode>
            ariaLabel="外观模式"
            value={settings.theme}
            options={THEME_OPTIONS}
            onChange={theme => updateSettings({ theme })}
          />
        </PanelRow>

        <PanelRow name="强调色" desc="用于按钮、选中态与焦点环。">
          <div className="settings-swatches" role="radiogroup" aria-label="强调色">
            {!ACCENT_PRESETS.some(preset => preset.hex === settings.accent.toLowerCase()) && (
              <Tooltip content="当前颜色">
                <button
                  type="button"
                  role="radio"
                  className="settings-swatch"
                  aria-checked
                  aria-label="强调色 当前"
                  style={{ background: settings.accent }}
                  onClick={() => updateSettings({ accent: settings.accent })}
                />
              </Tooltip>
            )}
            {ACCENT_PRESETS.map(preset => (
              <Tooltip key={preset.id} content={preset.name}>
                <button
                  type="button"
                  role="radio"
                  className="settings-swatch"
                  aria-checked={settings.accent.toLowerCase() === preset.hex}
                  aria-label={`强调色 ${preset.name}`}
                  style={{ background: preset.hex }}
                  onClick={() => updateSettings({ accent: preset.hex })}
                />
              </Tooltip>
            ))}
          </div>
        </PanelRow>
      </div>

      <div className="ui-section-label">布局</div>
      <div className="ui-panel">
        <PanelRow name="卡片密度" desc="紧凑 / 标准为横向行卡，磁贴为大图标方格，列表为单行。">
          <Segmented<Density>
            ariaLabel="卡片密度"
            value={settings.density}
            options={DENSITY_OPTIONS}
            onChange={density => updateSettings({ density })}
          />
        </PanelRow>

        <PanelRow name="内容宽度" desc="全宽铺满窗口；「适中」「窄」会居中并留出两侧空间。">
          <Segmented<ContentWidth>
            ariaLabel="内容宽度"
            value={settings.contentWidth}
            options={WIDTH_OPTIONS}
            onChange={contentWidth => updateSettings({ contentWidth })}
          />
        </PanelRow>

        <PanelRow name="界面字号" desc="缩放正文与卡片，卡片随字号同步放大。">
          <Segmented<UiScale>
            ariaLabel="界面字号"
            value={settings.uiScale}
            options={SCALE_OPTIONS}
            onChange={uiScale => updateSettings({ uiScale })}
          />
        </PanelRow>
      </div>

      <div className="ui-section-label">页面</div>
      <div className="ui-panel">
        <PanelRow name="显示时钟" desc="在顶栏左侧显示当前时间与日期。">
          <Switch
            checked={settings.showClock}
            label="显示时钟"
            onChange={checked => updateSettings({ showClock: checked })}
          />
        </PanelRow>
        <PanelRow name="专注模式" desc="只显示当前分类，隐藏其余分类节。">
          <Switch
            checked={settings.focusMode}
            label="专注模式"
            onChange={checked => updateSettings({ focusMode: checked })}
          />
        </PanelRow>
        <PanelRow name="在后台标签页打开" desc="点击链接时保留当前页不跳走。">
          <Switch
            checked={settings.openInNewTab}
            label="在后台标签页打开"
            onChange={checked => updateSettings({ openInNewTab: checked })}
          />
        </PanelRow>
      </div>

      <div className="ui-section-label">背景</div>
      <div className="ui-panel">
        <div className="ui-panel__row">
          <div className="settings-bg-thumb">
            {wallpaperUrl ? (
              <img src={wallpaperUrl} alt="当前背景" />
            ) : (
              <span
                className="settings-bg-solid"
                style={{ background: background.kind === 'color' && background.color ? background.color : 'var(--bg)' }}
              />
            )}
          </div>
          <div className="ui-panel__text">
            <div className="ui-panel__name">自定义壁纸</div>
            <div className="ui-panel__desc">
              {background.kind === 'image' ? '已应用 · 以 Blob 形式保存在本机' : '未设置壁纸，使用纯色背景'}
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={event => {
              const file = event.target.files?.[0]
              if (file) onUploadBackground(file)
              event.target.value = ''
            }}
          />
          <Button size="sm" onClick={() => fileInputRef.current?.click()}>
            <Icon name="picture" size={13} />
            更换
          </Button>
          {hasCustomBackground && (
            <Button size="sm" variant="danger" onClick={onRemoveBackground}>
              移除
            </Button>
          )}
        </div>

        <div className="ui-panel__row ui-panel__row--stack">
          <div className="ui-row ui-row--between">
            <span className="ui-panel__name">纯色背景</span>
            <span className="settings-value">{background.kind === 'color' && background.color ? background.color : '跟随主题'}</span>
          </div>
          <div className="settings-swatches" role="radiogroup" aria-label="纯色背景">
            <button
              type="button"
              role="radio"
              className="settings-swatch settings-swatch--default"
              aria-checked={background.kind === 'color' && !background.color}
              aria-label="背景色 跟随主题"
              title="跟随主题"
              onClick={onRemoveBackground}
            />
            {PRESET_COLORS.map(({ value, name }) => (
              <button
                key={value}
                type="button"
                role="radio"
                className="settings-swatch"
                aria-checked={background.kind === 'color' && background.color === value}
                aria-label={`背景色 ${name}`}
                title={`${name} ${value}`}
                style={{ background: value }}
                onClick={() => onSelectColor(value)}
              />
            ))}
            <label className="settings-swatch settings-swatch--custom" title="自定义颜色">
              <input
                type="color"
                value={customColor}
                aria-label="自定义背景色"
                onChange={event => onSelectColor(event.target.value)}
              />
            </label>
          </div>
        </div>

        {background.kind === 'image' && (
          <>
            <SliderRow
              label="暗度"
              min={0}
              max={80}
              unit="%"
              value={background.dim}
              onCommit={value => updateSettings({ background: { dim: value, updatedAt: Date.now() } })}
            />
            <SliderRow
              label="模糊"
              min={0}
              max={40}
              unit="px"
              value={background.blur}
              onCommit={value => updateSettings({ background: { blur: value, updatedAt: Date.now() } })}
            />
            <SliderRow
              label="不透明度"
              min={10}
              max={100}
              unit="%"
              value={background.opacity}
              onCommit={value => updateSettings({ background: { opacity: value, updatedAt: Date.now() } })}
            />
          </>
        )}
      </div>
      <div className="settings-tip">背景图会先裁剪压缩，再以 Blob 形式保存在本机 IndexedDB，不会上传到任何服务器。选择深色纯色背景时，界面会自动切到深色配色以保证文字可读。</div>
    </>
  )

  /* ── 搜索 ─────────────────────────────────────────── */
  const searchTab = (
    <>
      <div className="ui-section-label">搜索引擎</div>
      <div className="ui-panel">
        <PanelRow name="默认搜索引擎" desc="搜索框里也可以用 !g !b !bd !gh !yt 临时切换。">
          <Button size="sm" onClick={() => setIsEngineModalOpen(true)}>
            <Icon name="plus" size={13} />
            管理引擎
          </Button>
        </PanelRow>
        <div className="ui-panel__row ui-panel__row--stack">
          <div className="settings-chips" role="radiogroup" aria-label="默认搜索引擎">
            {allEngines.map(engine => (
              <button
                key={engine.id}
                type="button"
                role="radio"
                className="settings-chip"
                aria-checked={settings.searchEngine === engine.id}
                onClick={() => updateSettings({ searchEngine: engine.id })}
              >
                {engine.name}
              </button>
            ))}
          </div>
          <div className="ui-panel__desc">点击搜索框右侧的引擎名也可以切换。</div>
        </div>
      </div>
    </>
  )

  /* ── 链接 ─────────────────────────────────────────── */
  const linksTab = (
    <>
      <div className="ui-section-label">可达性</div>
      <div className="ui-panel">
        <PanelRow
          name="链接健康检查"
          desc={
            health.checking
              ? `正在检测 ${health.checked}/${health.total}，请稍候…`
              : `最近一次检测 ${health.checked}/${health.total} 条 · ${health.brokenCount} 条不可达`
          }
        >
          <Button size="sm" onClick={health.onCheck} disabled={health.checking}>
            <Icon name="bolt" size={13} />
            {health.checking ? '检测中…' : '立即检查'}
          </Button>
        </PanelRow>
        <div className="ui-panel__row">
          <button
            type="button"
            role="checkbox"
            className="ui-check settings-check"
            aria-checked={health.onlyBroken}
            disabled={health.brokenCount === 0 && !health.onlyBroken}
            onClick={() => health.onToggleOnlyBroken(!health.onlyBroken)}
          >
            <span className="ui-check__box" aria-hidden="true">
              <Icon name="check" size={11} />
            </span>
            仅显示不可达（{health.brokenCount}）
          </button>
        </div>
      </div>
      <div className="settings-tip">仅判断网络是否可达（24 小时内检测过的链接会跳过）；不可达链接会在卡片左上角显示红色标记。</div>

      <div className="ui-section-label">书签同步</div>
      <div className="ui-panel">
        <PanelRow name="Chrome 书签" desc="导入时书签栏文件夹会转为分类，已存在的 URL 不会重复导入；导出是幂等的。">
          <div className="ui-row">
            <Button size="sm" onClick={onImportBookmarks} disabled={syncingBookmarks}>
              <Icon name="cloud-down" size={13} />
              {syncingBookmarks ? '导入中…' : '导入'}
            </Button>
            <Button size="sm" onClick={onExportBookmarks}>
              <Icon name="cloud-up" size={13} />
              导出
            </Button>
          </div>
        </PanelRow>
      </div>
    </>
  )

  /* ── 数据 ─────────────────────────────────────────── */
  const dataTab = (
    <>
      <div className="ui-section-label">数据管理</div>
      <div className="ui-panel">
        <PanelRow name="备份与恢复" desc="导出包含分类、链接、标签、自定义引擎、会话、设置和背景图；导入前会先预览影响。">
          <div className="ui-row">
            <Button size="sm" onClick={onExportData}>
              <Icon name="download" size={13} />
              导出
            </Button>
            <Button size="sm" onClick={onPickImportFile}>
              <Icon name="upload" size={13} />
              导入…
            </Button>
          </div>
        </PanelRow>
      </div>

      <div className="ui-section-label">回收站</div>
      <div className="ui-panel">
        <div className="ui-panel__row ui-panel__row--stack">
          <TrashPanel notify={notify} />
        </div>
      </div>
    </>
  )

  /* ── 会话 ─────────────────────────────────────────── */
  const sessionsTab = (
    <>
      <div className="ui-section-label">标签页会话</div>
      <div className="ui-panel">
        <PanelRow name="会话管理" desc="保存当前窗口的网页标签页（含固定状态与标签组），需要时在新窗口中恢复。">
          <Button size="sm" onClick={onOpenSessions}>
            <Icon name="external" size={13} />
            打开会话管理
          </Button>
        </PanelRow>
      </div>
    </>
  )

  /* ── 关于 ─────────────────────────────────────────── */
  const aboutTab = (
    <>
      <div className="ui-section-label">关于 C_TAB</div>
      <div className="ui-panel">
        <PanelRow name="版本">
          <span className="settings-about-value">{manifest.version}</span>
        </PanelRow>
        <PanelRow name="Chrome 要求">
          <span className="settings-about-value">{manifest.minimum_chrome_version ?? '104'}+</span>
        </PanelRow>
        <PanelRow name="数据存储">
          <span className="settings-about-value">本机（chrome.storage.local + IndexedDB）</span>
        </PanelRow>
      </div>

      <div className="ui-section-label">快捷键</div>
      <div className="ui-panel">
        <PanelRow name="打开 C_TAB 并搜索">
          <Kbd>Alt+Shift+S</Kbd>
        </PanelRow>
        <PanelRow name="收藏当前页面">
          <Kbd>Alt+Shift+D</Kbd>
        </PanelRow>
        <PanelRow name="聚焦搜索 / 命令面板">
          <Kbd>⌘K / Ctrl+K / /</Kbd>
        </PanelRow>
        <PanelRow name="打开前 9 个链接">
          <Kbd>Alt+1…9</Kbd>
        </PanelRow>
      </div>
      <div className="settings-tip">全局快捷键可在 chrome://extensions/shortcuts 中修改。</div>

      <div className="ui-section-label">隐私</div>
      <div className="ui-panel">
        <div className="ui-panel__row ui-panel__row--stack">
          <div className="ui-panel__desc">
            所有数据只保存在本机；图标使用 Chrome 内置缓存，不会把书签域名发送给第三方；扩展没有注入任何网页的内容脚本。
          </div>
        </div>
      </div>
    </>
  )

  const panels: Record<SettingsTab, ReactNode> = {
    appearance: appearanceTab,
    search: searchTab,
    links: linksTab,
    data: dataTab,
    sessions: sessionsTab,
    about: aboutTab,
  }

  return (
    <>
      <Drawer
        open={open}
        onClose={handleRequestClose}
        title="设置"
        width={760}
        titleExtra={<Tag tone="outline">C_TAB {manifest.version}</Tag>}
        footer={
          <>
            <Dot tone="ok" />
            <span>所有改动自动保存</span>
            <span className="ui-spacer" />
            <Tooltip content="恢复主题、强调色、密度与背景的初始值">
              <Button variant="ghost" size="sm" onClick={handleResetDefaults}>
                恢复默认设置
              </Button>
            </Tooltip>
          </>
        }
      >
        <nav className="ui-drawer__nav settings-nav" aria-label="设置分组">
          {NAV_ITEMS.map(item => (
            <button
              key={item.key}
              type="button"
              className="ui-nav-item settings-nav-item"
              aria-current={item.key === activeTab ? 'page' : undefined}
              onClick={() => onTabChange(item.key)}
            >
              <Icon name={item.icon} size={15} />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="ui-drawer__content">{panels[activeTab]}</div>
      </Drawer>

      <Dialog
        open={isEngineModalOpen}
        onClose={() => setIsEngineModalOpen(false)}
        title="管理搜索引擎"
        subtitle="内置引擎不可删除，自定义引擎可随时增删。"
        width={520}
        footer={
          <>
            <span className="ui-spacer" />
            <Button onClick={() => setIsEngineModalOpen(false)}>关闭</Button>
            <Button variant="primary" onClick={handleAddEngine}>
              添加
            </Button>
          </>
        }
      >
        <div className="settings-engine-form">
          <Input
            placeholder="引擎名称"
            aria-label="引擎名称"
            value={newEngineName}
            maxLength={20}
            onChange={event => setNewEngineName(event.target.value)}
          />
          <Input
            placeholder="搜索 URL（含 {keyword}）"
            aria-label="搜索 URL"
            value={newEngineUrl}
            onChange={event => setNewEngineUrl(event.target.value)}
          />
        </div>
        <div className="settings-tip">
          示例: https://github.com/search?q={'{keyword}'}（仅支持 http/https，必须包含 {'{keyword}'}）
        </div>
        <div className="engine-list">
          {builtinSearchEngines.map(engine => (
            <div key={engine.id} className="engine-item">
              <Tag>{engine.name}</Tag>
              <span className="engine-builtin">内置</span>
            </div>
          ))}
          {db.engines.map(engine => (
            <div key={engine.id} className="engine-item">
              <Tag tone="accent">{engine.name}</Tag>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={`删除搜索引擎 ${engine.name}`}
                onClick={() => { void handleRemoveEngine(engine.name, engine.id) }}
              >
                <Icon name="trash" size={14} />
              </Button>
            </div>
          ))}
        </div>
      </Dialog>
    </>
  )
}

export default SettingsDrawer
