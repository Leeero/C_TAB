import { useState } from 'react'
import type { FC, MouseEvent } from 'react'
import { Icon, PopoverMenu, Tooltip } from '../../ui'
import type { MenuItem } from '../../ui'
import type { SavedLink } from '../../types'
import { faviconUrlFor } from '../../utils/favicon'
import { isLegacyRemoteFavicon } from '../../shared/db/schema'
import './index.css'

interface DockBarProps {
  links: SavedLink[]
  openInNewTab: boolean
  getMenuItems: (link: SavedLink) => MenuItem[]
  onOpen?: (link: SavedLink) => void
}

const DockItem: FC<{ link: SavedLink; openInNewTab: boolean; onOpen?: (link: SavedLink) => void }> = ({
  link,
  openInNewTab,
  onOpen,
}) => {
  const src = link.icon && !isLegacyRemoteFavicon(link.icon) ? link.icon : faviconUrlFor(link.url, 32)
  const [failed, setFailed] = useState(false)

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    onOpen?.(link)
  }

  return (
    <Tooltip content={link.title}>
      <a
        href={link.url}
        className="dock-item"
        target={openInNewTab ? '_blank' : '_self'}
        rel={openInNewTab ? 'noopener noreferrer' : undefined}
        aria-label={link.title}
        onClick={handleClick}
      >
        {src && !failed ? (
          <img src={src} alt="" className="dock-icon" onError={() => setFailed(true)} />
        ) : (
          <Icon name="link" size={18} className="dock-icon-fallback" />
        )}
      </a>
    </Tooltip>
  )
}

/** 居中浮动胶囊：42×42 图标按钮（超宽屏 46×46），悬停上浮 */
const DockBar: FC<DockBarProps> = ({ links, openInNewTab, getMenuItems, onOpen }) => {
  return (
    <div className="dock-bar">
      <div className="dock-content">
        {links.map(link => (
          <PopoverMenu key={link.id} items={getMenuItems(link)} trigger="contextmenu">
            <div className="dock-cell">
              <DockItem link={link} openInNewTab={openInNewTab} onOpen={onOpen} />
            </div>
          </PopoverMenu>
        ))}
      </div>
    </div>
  )
}

export default DockBar
