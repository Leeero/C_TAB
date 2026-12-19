import type { FC, ReactNode } from 'react'
import { AppstoreOutlined, SaveOutlined, SettingOutlined } from '@ant-design/icons'
import Clock from '../Clock'
import './index.css'

interface AppHeaderProps {
  showClock: boolean
  focusMode: boolean
  onToggleFocusMode: () => void
  onOpenSessions: () => void
  onOpenSettings: () => void
  children: ReactNode
}

/** 顶部三栏：左侧时钟 / 中间搜索（命令面板） / 右侧操作 */
const AppHeader: FC<AppHeaderProps> = ({
  showClock,
  focusMode,
  onToggleFocusMode,
  onOpenSessions,
  onOpenSettings,
  children,
}) => {
  return (
    <header className="app-header">
      <div className="app-header-clock">{showClock && <Clock />}</div>
      <div className="app-header-search">{children}</div>
      <div className="app-header-actions">
        <button
          type="button"
          className={`header-action ${focusMode ? 'active' : ''}`}
          onClick={onToggleFocusMode}
          aria-pressed={focusMode}
          title={focusMode ? '当前：专注模式（只显示选中分类）。点击切换到总览' : '当前：总览模式（显示全部分类）。点击切换到专注'}
          aria-label="切换总览或专注模式"
        >
          <AppstoreOutlined />
          <span className="header-action-label">{focusMode ? '专注' : '总览'}</span>
        </button>
        <button type="button" className="header-action" onClick={onOpenSessions} title="标签页会话" aria-label="标签页会话">
          <SaveOutlined />
          <span className="header-action-label">会话</span>
        </button>
        <button type="button" className="header-action" onClick={onOpenSettings} title="设置" aria-label="设置">
          <SettingOutlined />
          <span className="header-action-label">设置</span>
        </button>
      </div>
    </header>
  )
}

export default AppHeader
