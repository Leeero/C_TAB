import { useEffect, useMemo, useState } from 'react'
import type { DragEvent, FC, MouseEvent } from 'react'
import { Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { MoreOutlined } from '@ant-design/icons'
import type { SavedLink } from '../../types'
import { faviconUrlFor } from '../../utils/favicon'
import { isLegacyRemoteFavicon } from '../../shared/db/schema'
import './index.css'

interface LinkCardProps {
  link: SavedLink
  menuItems: MenuProps['items']
  openInNewTab: boolean
  draggable?: boolean
  isDragging?: boolean
  isDragOver?: boolean
  isJustDropped?: boolean
  health?: 'ok' | 'error' | 'unknown'
  /** 按住 Alt 时显示的数字角标 */
  hotkey?: number
  onOpen?: (link: SavedLink) => void
  onTagClick?: (tag: string) => void
  onDoubleClick?: (link: SavedLink) => void
  onDragStart?: (event: DragEvent<HTMLDivElement>) => void
  onDragEnd?: (event: DragEvent<HTMLDivElement>) => void
}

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

  useEffect(() => {
    setImgError(false)
  }, [favSrc])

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

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // 只记录普通左键点击；⌘/Ctrl/Shift 点击保持浏览器原生行为
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    onOpen?.(link)
  }

  return (
    <div className="link-card-wrap">
      <div
        className={`link-card ${dragClasses}`}
        draggable={draggable}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDoubleClick={() => onDoubleClick?.(link)}
      >
        <div className="link-content">
          <span className="link-icon">
            {favSrc && !imgError ? (
              <img src={favSrc} alt="" className="favicon" onError={() => setImgError(true)} />
            ) : (
              <span className="favicon-letter">{letter}</span>
            )}
          </span>
          <span className="link-body">
            <a
              href={link.url}
              className="link-title-link"
              target={openInNewTab ? '_blank' : '_self'}
              rel={openInNewTab ? 'noopener noreferrer' : undefined}
              title={link.description || link.title}
              onClick={handleLinkClick}
            >
              {link.title}
            </a>
            <span className="link-url">{host}</span>
          </span>
        </div>

        {link.tags && link.tags.length > 0 && (
          <div className="link-tags">
            {link.tags.slice(0, 2).map(tag => (
              <button
                type="button"
                key={tag}
                className="link-tag"
                title={`筛选标签：${tag}`}
                onClick={() => onTagClick?.(tag)}
              >
                {tag}
              </button>
            ))}
            {link.tags.length > 2 && (
              <span className="link-tag link-tag-more">+{link.tags.length - 2}</span>
            )}
          </div>
        )}

        {health === 'error' && (
          <span className="link-health-badge" title="上次检测不可达（网络错误或超时）" aria-label="上次检测不可达">!</span>
        )}
        {hotkey !== undefined && (
          <span className="link-hotkey-badge" aria-hidden="true">{hotkey}</span>
        )}
      </div>

      <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
        <button
          type="button"
          className="link-more-btn"
          aria-label={`更多操作：${link.title}`}
          title="更多操作"
          onClick={event => event.stopPropagation()}
        >
          <MoreOutlined />
        </button>
      </Dropdown>
    </div>
  )
}

export default LinkCard
