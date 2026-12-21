import { useState } from 'react'
import type { DragEvent, FC, Ref } from 'react'
import { Icon, PopoverMenu } from '../../ui'
import type { MenuItem } from '../../ui'
import type { Category, SavedLink } from '../../types'
import type { HealthMap } from '../../utils/linkHealth'
import { renderIcon } from '../../utils/iconUtils'
import LinkCard from '../LinkCard'
import InlineLinkForm from '../InlineLinkForm'
import type { InlineLinkValues } from '../InlineLinkForm'
import './index.css'

export interface SectionOps {
  openInNewTab: boolean
  health: HealthMap
  getLinkMenuItems: (link: SavedLink) => MenuItem[]
  onOpenLink: (link: SavedLink) => void
  onTagClick: (tag: string) => void
  onStartEdit: (link: SavedLink) => void
  onSubmitEdit: (link: SavedLink, values: InlineLinkValues) => Promise<boolean>
  onMoreEdit: (link: SavedLink) => void
  onStartAdd: (categoryId: string) => void
  onSubmitAdd: (categoryId: string, values: InlineLinkValues) => Promise<boolean>
  onCancelForm: () => void
  onDropOnLink: (sourceId: string, targetId: string, categoryId: string) => void
  onDropOnSection: (sourceId: string, categoryId: string) => void
  draggingLinkId: string | null
  onDragStartLink: (link: SavedLink, event: DragEvent<HTMLDivElement>) => void
  onDragEndLink: () => void
}

interface LinkSectionProps {
  category: Category
  links: SavedLink[]
  ops: SectionOps
  editingLinkId: string | null
  addingCategoryId: string | null
  initialAddUrl?: string
  justDroppedLinkId?: string | null
  showHotkeys?: boolean
  hideHeader?: boolean
  /** roving tabindex：当前分区里应作为 Tab 停靠点的那张卡片 */
  rovingLinkId?: string
  onTitleFocus?: (linkId: string) => void
  headerMenuItems?: MenuItem[]
  onToggleCollapse?: (category: Category) => void
  sectionRef?: Ref<HTMLElement>
}

/** 总览模式下的一个分类分区：标题（可折叠）+ 卡片网格 + 内联新增 */
const LinkSection: FC<LinkSectionProps> = ({
  category,
  links,
  ops,
  editingLinkId,
  addingCategoryId,
  initialAddUrl,
  justDroppedLinkId,
  showHotkeys = false,
  hideHeader = false,
  rovingLinkId,
  onTitleFocus,
  headerMenuItems,
  onToggleCollapse,
  sectionRef,
}) => {
  const [dragOverLinkId, setDragOverLinkId] = useState<string | null>(null)
  const [dragOverSection, setDragOverSection] = useState(false)
  // 专注模式只显示当前分类，不允许折叠成空白
  const collapsed = !hideHeader && Boolean(category.collapsed)
  const isAdding = addingCategoryId === category.id

  const handleSectionDragOver = (event: DragEvent<HTMLElement>) => {
    if (!ops.draggingLinkId) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDragOverSection(true)
  }

  const handleSectionDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverSection(false)
  }

  const handleSectionDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setDragOverSection(false)
    const sourceId = ops.draggingLinkId || event.dataTransfer.getData('text/plain')
    if (sourceId) ops.onDropOnSection(sourceId, category.id)
  }

  const titleBlock = (
    <>
      <span
        className="link-section-icon"
        style={category.color ? { color: category.color } : undefined}
        aria-hidden="true"
      >
        {renderIcon(category.icon)}
      </span>
      <span className="link-section-title">{category.name}</span>
      <span className="link-section-count">{links.length}</span>
    </>
  )

  const header = (
    <div className="link-section-header">
      <button
        type="button"
        className="link-section-toggle"
        onClick={() => onToggleCollapse?.(category)}
        aria-expanded={!collapsed}
        title={collapsed ? '展开' : '折叠'}
      >
        <Icon name="chevron-down" size={13} className="link-section-chevron" />
        {titleBlock}
      </button>

      <button
        type="button"
        className="link-section-action"
        onClick={() => ops.onStartAdd(category.id)}
        aria-label={`在“${category.name}”中新建链接`}
        title="新建链接"
      >
        <Icon name="plus" size={14} />
      </button>
    </div>
  )

  return (
    <section
      className={`link-section ${dragOverSection ? 'drag-over' : ''} ${collapsed ? 'collapsed' : ''}`.trim()}
      ref={sectionRef}
      data-category-id={category.id}
      aria-label={`分类 ${category.name}`}
      onDragOver={handleSectionDragOver}
      onDragLeave={handleSectionDragLeave}
      onDrop={handleSectionDrop}
    >
      {!hideHeader && (
        headerMenuItems && headerMenuItems.length > 0 ? (
          <PopoverMenu items={headerMenuItems} trigger="contextmenu">
            {header}
          </PopoverMenu>
        ) : header
      )}

      {!collapsed && (
        <div className="links-grid">
          {links.map((link, index) => (
            editingLinkId === link.id ? (
              <InlineLinkForm
                key={link.id}
                mode="edit"
                initialTitle={link.title}
                initialUrl={link.url}
                onSubmit={values => ops.onSubmitEdit(link, values)}
                onCancel={ops.onCancelForm}
                onMore={() => ops.onMoreEdit(link)}
              />
            ) : (
              <div
                key={link.id}
                className={`link-cell ${dragOverLinkId === link.id ? 'drag-over' : ''}`.trim()}
                onDragOver={event => {
                  event.preventDefault()
                  event.stopPropagation()
                  if (ops.draggingLinkId && ops.draggingLinkId !== link.id) setDragOverLinkId(link.id)
                  setDragOverSection(false)
                }}
                onDragLeave={() => setDragOverLinkId(current => (current === link.id ? null : current))}
                onDrop={event => {
                  event.preventDefault()
                  event.stopPropagation()
                  setDragOverLinkId(null)
                  setDragOverSection(false)
                  const sourceId = ops.draggingLinkId || event.dataTransfer.getData('text/plain')
                  if (sourceId && sourceId !== link.id) ops.onDropOnLink(sourceId, link.id, category.id)
                }}
              >
                <LinkCard
                  link={link}
                  menuItems={ops.getLinkMenuItems(link)}
                  openInNewTab={ops.openInNewTab}
                  draggable
                  isDragging={ops.draggingLinkId === link.id}
                  isDragOver={dragOverLinkId === link.id}
                  isJustDropped={justDroppedLinkId === link.id}
                  health={ops.health[link.url]?.status ?? 'unknown'}
                  hotkey={showHotkeys && index < 9 ? index + 1 : undefined}
                  titleTabIndex={rovingLinkId === undefined ? 0 : (rovingLinkId === link.id ? 0 : -1)}
                  onTitleFocus={() => onTitleFocus?.(link.id)}
                  onOpen={ops.onOpenLink}
                  onTagClick={ops.onTagClick}
                  onDoubleClick={ops.onStartEdit}
                  onDragStart={event => ops.onDragStartLink(link, event)}
                  onDragEnd={ops.onDragEndLink}
                />
              </div>
            )
          ))}

          {isAdding ? (
            <InlineLinkForm
              mode="add"
              initialUrl={initialAddUrl}
              onSubmit={values => ops.onSubmitAdd(category.id, values)}
              onCancel={ops.onCancelForm}
            />
          ) : (
            <button
              type="button"
              className="add-link-card"
              onClick={() => ops.onStartAdd(category.id)}
              aria-label={`向“${category.name}”添加链接`}
            >
              <span className="add-link-card__tile" aria-hidden="true">
                <Icon name="plus" size={13} />
              </span>
              <span className="add-link-card__label">添加链接</span>
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export default LinkSection
