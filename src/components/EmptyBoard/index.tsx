import type { FC } from 'react'
import { AppstoreOutlined, PlusOutlined } from '@ant-design/icons'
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

/** 空状态引导卡片 */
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
      <div className="empty-board-icon"><AppstoreOutlined /></div>
      <div className="empty-board-title">{title}</div>
      <div className="empty-board-desc">{description}</div>
      <div className="empty-board-actions">
        <button type="button" className="empty-action empty-action-primary" onClick={onPrimary}>
          <PlusOutlined /> {primaryLabel}
        </button>
        {secondaryLabel && onSecondary && (
          <button type="button" className="empty-action" onClick={onSecondary} disabled={busy}>
            {busy ? '读取书签中…' : secondaryLabel}
          </button>
        )}
      </div>
      {tip && <div className="empty-board-tip">{tip}</div>}
    </div>
  )
}

export default EmptyBoard
