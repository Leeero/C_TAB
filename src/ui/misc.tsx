import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { FC, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from './icons'
import type { IconName } from './icons'

export const Tag: FC<{ children: ReactNode; tone?: 'default' | 'accent' | 'danger' | 'ok' | 'outline'; className?: string }> = ({
  children,
  tone = 'default',
  className = '',
}) => <span className={`ui-tag ${tone !== 'default' ? `ui-tag--${tone}` : ''} ${className}`.trim()}>{children}</span>

export const Kbd: FC<{ children: ReactNode }> = ({ children }) => <span className="ui-kbd">{children}</span>

export const Dot: FC<{ tone?: 'default' | 'ok' | 'warn' | 'danger' }> = ({ tone = 'default' }) => (
  <span className={`ui-dot ${tone !== 'default' ? `ui-dot--${tone}` : ''}`.trim()} aria-hidden="true" />
)

export interface BannerProps {
  tone?: 'info' | 'accent' | 'warn' | 'danger'
  icon?: IconName | null
  children: ReactNode
}

/** 信息条：替代 antd Alert（不含关闭按钮） */
export const Banner: FC<BannerProps> = ({ tone = 'info', icon, children }) => {
  const resolvedIcon: IconName | null =
    icon === null ? null : icon ?? (tone === 'danger' || tone === 'warn' ? 'warn' : 'info')
  return (
    <div className={`ui-banner ${tone !== 'info' ? `ui-banner--${tone}` : ''}`.trim()} role={tone === 'danger' ? 'alert' : 'status'}>
      {resolvedIcon && (
        <span className="ui-banner__icon">
          <Icon name={resolvedIcon} size={15} />
        </span>
      )}
      <div>{children}</div>
    </div>
  )
}

export interface EmptyProps {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  icon?: IconName
}

export const Empty: FC<EmptyProps> = ({ title, description, actions, icon = 'folder' }) => (
  <div className="ui-empty">
    <div className="ui-empty__art">
      <Icon name={icon} size={22} />
    </div>
    <div className="ui-empty__title">{title}</div>
    {description && <div className="ui-empty__desc">{description}</div>}
    {actions && <div className="ui-empty__actions">{actions}</div>}
  </div>
)

export const Skeleton: FC<{ height?: number; width?: number | string; radius?: number }> = ({
  height = 14,
  width = '100%',
  radius,
}) => (
  <div
    className="ui-skel"
    style={{ height, width, borderRadius: radius }}
    aria-hidden="true"
  />
)

/**
 * Tooltip：固定定位，悬停时按视口实时计算位置。
 * 顶栏按钮贴近视口上沿，绝对定位会把气泡顶出屏幕，所以这里做两件事：
 * 1) 上方空间不够时翻到下方；2) 水平方向夹在视口内（左右各留 8px）。
 */
export const Tooltip: FC<{ content: ReactNode; children: ReactNode }> = ({ content, children }) => {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const bubbleRef = useRef<HTMLSpanElement>(null)

  /* 气泡挂在 document.body 上：顶栏有 backdrop-filter 时会为 fixed 子元素
     创建新的包含块，如果留在原地，viewport 坐标会被解释成相对顶栏，右侧按钮必被裁。 */
  const place = useCallback(() => {
    const anchor = anchorRef.current
    const bubble = bubbleRef.current
    if (!anchor || !bubble) return
    const rect = anchor.getBoundingClientRect()
    const width = bubble.offsetWidth
    const height = bubble.offsetHeight
    const gap = 7
    const margin = 8

    const left = Math.min(
      Math.max(margin, rect.left + rect.width / 2 - width / 2),
      Math.max(margin, window.innerWidth - margin - width),
    )
    const top = rect.top - height - gap >= margin ? rect.top - height - gap : rect.bottom + gap

    bubble.style.left = `${Math.round(left)}px`
    bubble.style.top = `${Math.round(top)}px`
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    place()
    const onMove = () => place()
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [open, place])

  return (
    <span
      className="ui-tip"
      ref={anchorRef}
      style={{ display: 'inline-flex', verticalAlign: 'middle' }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open &&
        createPortal(
          <span className="ui-tip__bubble" ref={bubbleRef} role="tooltip">
            {content}
          </span>,
          document.body,
        )}
    </span>
  )
}
