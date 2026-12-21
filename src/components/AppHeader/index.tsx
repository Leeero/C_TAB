import type { FC, ReactNode } from 'react'
import { Button, Icon, Tooltip } from '../../ui'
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

/** 顶栏：时钟 / 搜索（命令面板） / 图标动作 */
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
        <Tooltip content={focusMode ? '专注模式' : '总览模式'}>
          <Button
            variant="ghost"
            iconOnly
            onClick={onToggleFocusMode}
            aria-pressed={focusMode}
            aria-label="切换总览或专注模式"
            className={focusMode ? 'is-active' : undefined}
          >
            <Icon name="focus" size={17} />
          </Button>
        </Tooltip>

        <Tooltip content="标签页会话">
          <Button variant="ghost" iconOnly onClick={onOpenSessions} aria-label="标签页会话">
            <Icon name="history" size={17} />
          </Button>
        </Tooltip>

        <Tooltip content="设置">
          <Button variant="ghost" iconOnly onClick={onOpenSettings} aria-label="设置">
            <Icon name="gear" size={17} />
          </Button>
        </Tooltip>
      </div>
    </header>
  )
}

export default AppHeader
