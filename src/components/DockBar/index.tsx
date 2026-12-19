import { useState } from 'react'
import type { FC, MouseEvent } from 'react'
import { Dropdown, Tooltip } from 'antd'
import type { MenuProps } from 'antd'
import { LinkOutlined } from '@ant-design/icons'
import type { SavedLink } from '../../types'
import { faviconUrlFor } from '../../utils/favicon'
import { isLegacyRemoteFavicon } from '../../shared/db/schema'
import './index.css'

interface DockBarProps {
  links: SavedLink[]
  openInNewTab: boolean
  getMenuItems: (link: SavedLink) => MenuProps['items']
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
    <Tooltip title={link.title} placement="top">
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
          <LinkOutlined className="dock-icon-fallback" />
        )}
      </a>
    </Tooltip>
  )
}

const DockBar: FC<DockBarProps> = ({ links, openInNewTab, getMenuItems, onOpen }) => {
  return (
    <div className="dock-bar">
      <div className="dock-content">
        {links.map(link => (
          <Dropdown key={link.id} menu={{ items: getMenuItems(link) }} trigger={['contextMenu']}>
            <div className="dock-cell">
              <DockItem link={link} openInNewTab={openInNewTab} onOpen={onOpen} />
            </div>
          </Dropdown>
        ))}
      </div>
    </div>
  )
}

export default DockBar
