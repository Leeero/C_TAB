import type { FC } from 'react'
import { Button, Icon } from '../../ui'
import './index.css'

interface EmptyBoardProps {
  title: string
  description: string
  primaryLabel: string
  onPrimary: () => void
  secondaryLabel?: string
  onSecondary?: () => void
  busy?: boolean
  tip?: string
}

/** 空状态引导卡片：图标瓦片 + 一句解释 + 两个动作 */
const EmptyBoard: FC<EmptyBoardProps> = ({
  title,
  description,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  busy = false,
  tip,
}) => {
  return (
    <div className="empty-board">
      <div className="empty-board-icon">
        <Icon name="folder" size={22} />
      </div>
      <div className="empty-board-title">{title}</div>
      <div className="empty-board-desc">{description}</div>
      <div className="empty-board-actions">
        <Button variant="primary" onClick={onPrimary}>
          <Icon name="plus" size={14} />
          {primaryLabel}
        </Button>
        {secondaryLabel && onSecondary && (
          <Button onClick={onSecondary} disabled={busy}>
            {busy ? '读取书签中…' : secondaryLabel}
          </Button>
        )}
      </div>
      {tip && <div className="empty-board-tip">{tip}</div>}
    </div>
  )
}

export default EmptyBoard
