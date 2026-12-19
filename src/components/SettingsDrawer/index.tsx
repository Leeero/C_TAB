import { useEffect, useRef, useState } from 'react'
import type { FC } from 'react'
import {
  Button, Checkbox, Drawer, Input, Modal, Popconfirm, Radio, Slider, Space, Switch, Tabs, Tag,
} from 'antd'
import { DeleteOutlined, PictureOutlined, PlusOutlined } from '@ant-design/icons'
import { builtinSearchEngines } from '../../config/searchEngines'
import { genId, isHttpUrl } from '../../shared/db/schema'
import { mutate, useDb } from '../../shared/db/client'
import type { SettingsPatch } from '../../shared/db/apply'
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

const PRESET_COLORS = ['#f0f2f5', '#ffffff', '#141414', '#e6f4ff', '#f6ffed', '#fff7e6', '#fff1f0', '#f9f0ff']

const LabeledSlider: FC<{
  label: string
  min: number
  max: number
  value: number
  unit?: string
  onCommit: (value: number) => void
}> = ({ label, min, max, value, unit = '', onCommit }) => {
  const [local, setLocal] = useState(value)
  useEffect(() => setLocal(value), [value])
  return (
    <div className="settings-slider">
      <span className="settings-slider-label">{label}</span>
      <Slider
        min={min}
        max={max}
        value={local}
        onChange={setLocal}
        onChangeComplete={onCommit}
        tooltip={{ formatter: v => `${v}${unit}` }}
        style={{ flex: 1 }}
      />
      <span className="settings-slider-value">{local}{unit}</span>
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
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [isEngineModalOpen, setIsEngineModalOpen] = useState(false)
  const [newEngineName, setNewEngineName] = useState('')
  const [newEngineUrl, setNewEngineUrl] = useState('')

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

  const handleRemoveEngine = (id: string): void => {
    void mutate({ type: 'engine/remove', id })
      .then(() => notify('success', '已删除引擎'))
      .catch(() => notify('error', '删除引擎失败'))
  }

  const customColor = background.kind === 'color' && /^#[0-9a-fA-F]{6}$/.test(background.color)
    ? background.color
    : '#f0f2f5'
  const hasCustomBackground = background.kind === 'image' || Boolean(background.color)

  const appearanceTab = (
    <>
      <div className="settings-section">
        <h3>主题</h3>
        <Radio.Group
          value={settings.theme}
          onChange={event => updateSettings({ theme: event.target.value })}
          optionType="button"
          buttonStyle="solid"
        >
          <Radio.Button value="system">跟随系统</Radio.Button>
          <Radio.Button value="light">浅色</Radio.Button>
          <Radio.Button value="dark">深色</Radio.Button>
        </Radio.Group>
      </div>

      <div className="settings-section">
        <h3>强调色</h3>
        <div className="accent-presets">
          {ACCENT_PRESETS.map(preset => (
            <button
              type="button"
              key={preset.id}
              className={`accent-preset ${settings.accent.toLowerCase() === preset.hex ? 'active' : ''}`}
              style={{ background: preset.hex }}
              title={preset.name}
              aria-label={`强调色 ${preset.name}`}
              onClick={() => updateSettings({ accent: preset.hex })}
            />
          ))}
        </div>
      </div>

      <div className="settings-section">
        <h3>布局</h3>
        <Radio.Group
          value={settings.focusMode ? 'focus' : 'overview'}
          onChange={event => updateSettings({ focusMode: event.target.value === 'focus' })}
          optionType="button"
          buttonStyle="solid"
        >
          <Radio.Button value="overview">总览（全部分类）</Radio.Button>
          <Radio.Button value="focus">专注（单个分类）</Radio.Button>
        </Radio.Group>
        <div className="settings-tip">总览模式一页展示所有分类，左侧分类栏随滚动高亮；专注模式只显示选中的分类。</div>
      </div>

      <div className="settings-section">
        <h3>卡片密度</h3>
        <Radio.Group
          value={settings.density}
          onChange={event => updateSettings({ density: event.target.value })}
          optionType="button"
          buttonStyle="solid"
        >
          <Radio.Button value="compact">紧凑</Radio.Button>
          <Radio.Button value="standard">标准</Radio.Button>
          <Radio.Button value="list">列表</Radio.Button>
        </Radio.Group>
      </div>

      <div className="settings-section">
        <h3>时钟</h3>
        <Switch
          checked={settings.showClock}
          onChange={checked => updateSettings({ showClock: checked })}
          checkedChildren="显示"
          unCheckedChildren="隐藏"
        />
        <div className="settings-tip">在搜索框左侧显示当前时间与日期。</div>
      </div>

      <div className="settings-section">
        <h3>背景</h3>
        <div className="background-preview">
          {wallpaperUrl ? (
            <div className="current-background"><img src={wallpaperUrl} alt="当前背景" /></div>
          ) : (
            <div
              className="current-background solid-background"
              style={{ backgroundColor: background.kind === 'color' && background.color ? background.color : 'var(--bg)' }}
            />
          )}
          <div className="background-actions">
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
            <Button icon={<PictureOutlined />} onClick={() => fileInputRef.current?.click()}>上传背景图</Button>
            {hasCustomBackground && <Button onClick={onRemoveBackground}>恢复默认</Button>}
          </div>
          <div className="color-presets">
            {PRESET_COLORS.map(color => (
              <button
                type="button"
                key={color}
                className={`color-preset ${background.kind === 'color' && background.color === color ? 'active' : ''}`}
                style={{ backgroundColor: color }}
                onClick={() => onSelectColor(color)}
                title={color}
                aria-label={`背景色 ${color}`}
              />
            ))}
            <label className="color-preset color-preset-custom" title="自定义颜色">
              <input type="color" value={customColor} onChange={event => onSelectColor(event.target.value)} aria-label="自定义背景色" />
            </label>
          </div>
          {background.kind === 'image' && (
            <div className="background-sliders">
              <LabeledSlider
                label="暗度"
                min={0}
                max={80}
                unit="%"
                value={background.dim}
                onCommit={value => updateSettings({ background: { dim: value, updatedAt: Date.now() } })}
              />
              <LabeledSlider
                label="模糊"
                min={0}
                max={40}
                unit="px"
                value={background.blur}
                onCommit={value => updateSettings({ background: { blur: value, updatedAt: Date.now() } })}
              />
              <LabeledSlider
                label="不透明度"
                min={10}
                max={100}
                unit="%"
                value={background.opacity}
                onCommit={value => updateSettings({ background: { opacity: value, updatedAt: Date.now() } })}
              />
            </div>
          )}
          <div className="settings-tip">背景图会先裁剪压缩，再以 Blob 形式保存在本机 IndexedDB，不会上传到任何服务器。</div>
        </div>
      </div>
    </>
  )

  const searchTab = (
    <>
      <div className="settings-section">
        <div className="settings-section-head">
          <h3>默认搜索引擎</h3>
          <Button size="small" type="link" onClick={() => setIsEngineModalOpen(true)}>
            <PlusOutlined /> 管理引擎
          </Button>
        </div>
        <Radio.Group
          value={settings.searchEngine}
          onChange={event => updateSettings({ searchEngine: event.target.value })}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
        >
          {allEngines.map(engine => (
            <Radio.Button key={engine.id} value={engine.id}>{engine.name}</Radio.Button>
          ))}
        </Radio.Group>
        <div className="settings-tip">
          搜索框里也可以用 <code>!g</code> <code>!b</code> <code>!bd</code> <code>!gh</code> <code>!yt</code> 临时切换引擎，或点击搜索框右侧的引擎名切换。
        </div>
      </div>

      <div className="settings-section">
        <h3>页面打开方式</h3>
        <Switch
          checked={settings.openInNewTab}
          onChange={checked => updateSettings({ openInNewTab: checked })}
          checkedChildren="新标签页打开"
          unCheckedChildren="当前页打开"
        />
      </div>
    </>
  )

  const linksTab = (
    <>
      <div className="settings-section">
        <h3>链接可达性检测</h3>
        <Space wrap>
          <Button onClick={health.onCheck} loading={health.checking}>
            {health.checking ? `检测中 ${health.checked}/${health.total}` : '检查链接可达性'}
          </Button>
          <Checkbox
            checked={health.onlyBroken}
            disabled={health.brokenCount === 0 && !health.onlyBroken}
            onChange={event => health.onToggleOnlyBroken(event.target.checked)}
          >
            仅显示不可达（{health.brokenCount}）
          </Checkbox>
        </Space>
        <div className="settings-tip">仅判断网络是否可达（24 小时内检测过的链接会跳过）；不可达链接会在卡片左上角显示红色标记。</div>
      </div>

      <div className="settings-section">
        <h3>书签同步</h3>
        <Space wrap>
          <Button onClick={onImportBookmarks} loading={syncingBookmarks}>从 Chrome 书签导入</Button>
          <Button onClick={onExportBookmarks}>导出到 Chrome 书签</Button>
        </Space>
        <div className="settings-tip">导入时书签栏文件夹会转为分类，已存在的 URL 不会重复导入；导出是幂等的，可重复点击。</div>
      </div>
    </>
  )

  const dataTab = (
    <>
      <div className="settings-section">
        <h3>数据管理</h3>
        <Space wrap>
          <Button onClick={onExportData}>导出数据</Button>
          <Button onClick={onPickImportFile}>导入数据…</Button>
        </Space>
        <div className="settings-tip">导出包含分类、链接、标签、自定义引擎、会话、设置和背景图；导入前会先预览影响。</div>
      </div>

      <div className="settings-section">
        <h3>回收站</h3>
        <TrashPanel notify={notify} />
      </div>
    </>
  )

  const sessionsTab = (
    <div className="settings-section">
      <h3>标签页会话</h3>
      <div className="settings-tip" style={{ marginTop: 0 }}>
        保存当前窗口的网页标签页（含固定状态与标签组），需要时在新窗口中恢复。
      </div>
      <Button onClick={onOpenSessions}>打开会话管理</Button>
    </div>
  )

  const aboutTab = (
    <>
      <div className="settings-section">
        <h3>关于 C_TAB</h3>
        <div className="about-list">
          <div><span>版本</span><b>{manifest.version}</b></div>
          <div><span>Chrome 要求</span><b>{manifest.minimum_chrome_version ?? '104'}+</b></div>
          <div><span>数据存储</span><b>本机（chrome.storage.local + IndexedDB）</b></div>
        </div>
      </div>

      <div className="settings-section">
        <h3>快捷键</h3>
        <div className="about-list">
          <div><span>打开 C_TAB 并搜索</span><code>Alt+Shift+S</code></div>
          <div><span>收藏当前页面</span><code>Alt+Shift+D</code></div>
          <div><span>聚焦搜索 / 命令面板</span><code>⌘K / Ctrl+K / /</code></div>
          <div><span>打开前 9 个链接</span><code>Alt+1…9</code></div>
        </div>
        <div className="settings-tip">全局快捷键可在 chrome://extensions/shortcuts 中修改。</div>
      </div>

      <div className="settings-section">
        <h3>隐私</h3>
        <div className="settings-tip" style={{ marginTop: 0 }}>
          所有数据只保存在本机；图标使用 Chrome 内置缓存，不会把书签域名发送给第三方；扩展没有注入任何网页的内容脚本。
        </div>
      </div>
    </>
  )

  return (
    <>
      <Drawer
        title="设置"
        placement="right"
        width={620}
        className="settings-drawer"
        open={open}
        onClose={onClose}
        extra={<Button type="primary" onClick={onClose}>完成</Button>}
        styles={{ body: { overflowY: 'auto', padding: '8px 20px 20px' } }}
      >
        <div className="settings-tip settings-autosave-tip">所有修改立即生效并同步到其他标签页。</div>
        <Tabs
          tabPosition="left"
          activeKey={activeTab}
          onChange={key => onTabChange(key as SettingsTab)}
          items={[
            { key: 'appearance', label: '外观', children: appearanceTab },
            { key: 'search', label: '搜索', children: searchTab },
            { key: 'links', label: '链接', children: linksTab },
            { key: 'data', label: '数据', children: dataTab },
            { key: 'sessions', label: '会话', children: sessionsTab },
            { key: 'about', label: '关于', children: aboutTab },
          ]}
        />
      </Drawer>

      <Modal
        title="管理搜索引擎"
        open={isEngineModalOpen}
        onCancel={() => setIsEngineModalOpen(false)}
        footer={null}
        width={480}
      >
        <div style={{ marginBottom: 16 }}>
          <Space.Compact style={{ width: '100%' }}>
            <Input
              placeholder="引擎名称"
              value={newEngineName}
              onChange={event => setNewEngineName(event.target.value)}
              style={{ width: 120 }}
              maxLength={20}
            />
            <Input
              placeholder="搜索 URL（含 {keyword}）"
              value={newEngineUrl}
              onChange={event => setNewEngineUrl(event.target.value)}
              style={{ flex: 1 }}
            />
            <Button type="primary" onClick={handleAddEngine}>添加</Button>
          </Space.Compact>
          <div className="settings-tip">
            示例: https://github.com/search?q={'{keyword}'}（仅支持 http/https，必须包含 {'{keyword}'}）
          </div>
        </div>
        <div className="engine-list">
          {builtinSearchEngines.map(engine => (
            <div key={engine.id} className="engine-item">
              <Tag color="blue" style={{ margin: 0 }}>{engine.name}</Tag>
              <span className="engine-builtin">内置</span>
            </div>
          ))}
          {db.engines.map(engine => (
            <div key={engine.id} className="engine-item">
              <Tag style={{ margin: 0 }}>{engine.name}</Tag>
              <Popconfirm title="确认删除该搜索引擎？" onConfirm={() => handleRemoveEngine(engine.id)} okText="删除" cancelText="取消">
                <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`删除搜索引擎 ${engine.name}`} />
              </Popconfirm>
            </div>
          ))}
        </div>
      </Modal>
    </>
  )
}

export default SettingsDrawer
