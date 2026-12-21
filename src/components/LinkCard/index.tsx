import { useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent, FC, MouseEvent } from 'react'
import { Icon, PopoverMenu } from '../../ui'
import type { MenuItem } from '../../ui'
import type { SavedLink } from '../../types'
import { faviconUrlFor } from '../../utils/favicon'
import { isLegacyRemoteFavicon } from '../../shared/db/schema'
import './index.css'

interface LinkCardProps {
  link: SavedLink
  menuItems: MenuItem[]
  openInNewTab: boolean
  draggable?: boolean
  isDragging?: boolean
  isDragOver?: boolean
  isJustDropped?: boolean
  health?: 'ok' | 'error' | 'unknown'
  /** 按住 Alt 时显示的数字角标 */
  hotkey?: number
  /** roving tabindex：整组卡片只有一张的标题链接是 Tab 停靠点 */
  titleTabIndex?: number
  onTitleFocus?: () => void
  onOpen?: (link: SavedLink) => void
  onTagClick?: (tag: string) => void
  onDoubleClick?: (link: SavedLink) => void
  onDragStart?: (event: DragEvent<HTMLDivElement>) => void
  onDragEnd?: (event: DragEvent<HTMLDivElement>) => void
}

/**
 * 链接卡：横向排布（30×30 图标瓦片 + 标题 + 域名）。
 * 整张卡片是一个点击热区（标题链接的 ::after 铺满），⋯ 按钮只在悬停/聚焦时出现。
 */
const LinkCard: FC<LinkCardProps> = ({
  link,
  menuItems,
  openInNewTab,
  draggable,
  isDragging,
  isDragOver,
  isJustDropped,
  health = 'unknown',
  hotkey,
  titleTabIndex = 0,
  onTitleFocus,
  onOpen,
  onTagClick,
  onDoubleClick,
  onDragStart,
  onDragEnd,
}) => {
  const favSrc = link.icon && !isLegacyRemoteFavicon(link.icon)
    ? link.icon
    : faviconUrlFor(link.url, 32)
  const [imgError, setImgError] = useState(false)
  const clickTimer = useRef<number | null>(null)

  useEffect(() => {
    setImgError(false)
  }, [favSrc])

  useEffect(() => () => {
    if (clickTimer.current) window.clearTimeout(clickTimer.current)
  }, [])

  const host = useMemo(() => {
    try {
      return new URL(link.url).hostname.replace(/^www\./, '')
    } catch {
      return link.url
    }
  }, [link.url])

  const letter = useMemo(() => {
    try {
      return new URL(link.url).hostname.replace(/^www\./, '').charAt(0).toUpperCase() || '?'
    } catch {
      return link.title.charAt(0).toUpperCase() || '?'
    }
  }, [link.title, link.url])

  const dragClasses = [
    isDragging ? 'dragging' : '',
    isDragOver ? 'drag-over' : '',
    isJustDropped ? 'just-dropped' : '',
  ].filter(Boolean).join(' ')

  const navigate = () => {
    if (openInNewTab) window.open(link.url, '_blank', 'noopener,noreferrer')
    else window.location.href = link.url
  }

  const cancelPendingClick = () => {
    if (clickTimer.current) {
      window.clearTimeout(clickTimer.current)
      clickTimer.current = null
    }
  }

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // 只拦截普通左键点击；⌘/Ctrl/Shift 点击保持浏览器原生行为
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    // 双击的第二下不排队打开，由 onDoubleClick 取消第一下并进入编辑
    if (event.detail >= 2) return
    cancelPendingClick()
    // 稍等片刻再打开：若紧接着是双击，则取消导航，避免"编辑前先跳走"
    clickTimer.current = window.setTimeout(() => {
      clickTimer.current = null
      onOpen?.(link)
      navigate()
    }, 220)
  }

  const handleCardDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    if (target?.closest('button')) return
    cancelPendingClick()
    onDoubleClick?.(link)
  }

  return (
    <div className="link-card-wrap">
      <div
        className={`link-card ${dragClasses}`.trim()}
        draggable={draggable}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDoubleClick={handleCardDoubleClick}
      >
        <span className="link-card__tile">
          {favSrc && !imgError ? (
            <img src={favSrc} alt="" className="link-card__favicon" onError={() => setImgError(true)} />
          ) : (
            <span className="link-card__letter" aria-hidden="true">{letter}</span>
          )}
        </span>

        <span className="link-card__body">
          <a
            href={link.url}
            className="link-card__title"
            data-link-id={link.id}
            target={openInNewTab ? '_blank' : '_self'}
            rel={openInNewTab ? 'noopener noreferrer' : undefined}
            title={[
              link.description || link.title,
              link.tags && link.tags.length > 0 ? `标签：${link.tags.join('、')}` : '',
            ].filter(Boolean).join('\n')}
            onClick={handleLinkClick}
            onKeyDown={event => {
              if (event.key === 'F2') {
                event.preventDefault()
                cancelPendingClick()
                onDoubleClick?.(link)
              }
            }}
            onFocus={onTitleFocus}
            tabIndex={titleTabIndex}
          >
            {link.title}
          </a>
          <span className="link-card__meta">
            <span className="link-card__host">{host}</span>
            {link.tags && link.tags.length > 0 && (
              <span className="link-card__tags">
                {link.tags.slice(0, 2).map(tag => (
                  <button
                    type="button"
                    key={tag}
                    className="link-card__tag"
                    aria-label={`筛选标签：${tag}`}
                    title={`筛选标签：${tag}`}
                    onClick={() => onTagClick?.(tag)}
                  >
                    {tag}
                  </button>
                ))}
                {link.tags.length > 2 && (
                  <span className="link-card__tag link-card__tag--more">+{link.tags.length - 2}</span>
                )}
              </span>
            )}
          </span>
        </span>

        {health === 'error' && (
          <span
            className="link-card__health"
            role="img"
            title="上次检测不可达（网络错误或超时）"
            aria-label="上次检测不可达"
          >
            !
          </span>
        )}
        {hotkey !== undefined && (
          <span className="link-card__hotkey" aria-hidden="true">{hotkey}</span>
        )}
      </div>

      <PopoverMenu items={menuItems} trigger="click">
        <button
          type="button"
          className="link-more-btn"
          aria-label={`更多操作：${link.title}`}
          title="更多操作"
          onClick={event => event.stopPropagation()}
        >
          <Icon name="more" size={15} />
        </button>
      </PopoverMenu>
    </div>
  )
}

export default LinkCard
