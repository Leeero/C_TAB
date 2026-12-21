import { useState } from 'react'
import type { DragEvent, FC } from 'react'
import { Icon, PopoverMenu } from '../../ui'
import type { MenuItem } from '../../ui'
import type { Category } from '../../types'
import { renderIcon } from '../../utils/iconUtils'
import './index.css'

interface CategoryDockProps {
  categories: Category[]
  activeCategoryId: string
  onSelectCategory: (id: string) => void
  onAddCategory: () => void
  getCategoryMenuItems: (category: Category) => MenuItem[]
  onDropLinkToCategory?: (linkId: string, targetCategoryId: string) => void
}

/**
 * 分类轨道：桌面端是整列高度的竖轨（图标 + 文字，选中态白底 + 左侧强调条）；
 * ≤900px 变成顶部横向 chips，可左右滚动。
 * 总览模式下 activeCategoryId 跟随滚动位置（scroll-spy）。
 */
const CategoryDock: FC<CategoryDockProps> = ({
  categories,
  activeCategoryId,
  onSelectCategory,
  onAddCategory,
  getCategoryMenuItems,
  onDropLinkToCategory,
}) => {
  const [dragOverCategoryId, setDragOverCategoryId] = useState<string | null>(null)

  const handleCategoryDragOver = (event: DragEvent<HTMLButtonElement>, categoryId: string) => {
    if (!onDropLinkToCategory) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDragOverCategoryId(categoryId)
  }

  const handleCategoryDrop = (event: DragEvent<HTMLButtonElement>, categoryId: string) => {
    if (!onDropLinkToCategory) return
    event.preventDefault()
    const linkId = event.dataTransfer.getData('text/plain')
    setDragOverCategoryId(null)
    if (linkId) onDropLinkToCategory(linkId, categoryId)
  }

  return (
    <nav className="category-dock" aria-label="分类导航">
      <div className="category-list">
        {categories.map(category => {
          const menuItems = getCategoryMenuItems(category)
          const isDragOver = dragOverCategoryId === category.id
          const active = activeCategoryId === category.id
          const button = (
            <button
              type="button"
              className={`category-item ${active ? 'active' : ''} ${isDragOver ? 'drag-over' : ''}`.trim()}
              onClick={() => onSelectCategory(category.id)}
              title={category.name}
              aria-current={active ? 'true' : undefined}
              onDragOver={event => handleCategoryDragOver(event, category.id)}
              onDragLeave={() => setDragOverCategoryId(null)}
              onDrop={event => handleCategoryDrop(event, category.id)}
            >
              <span
                className="category-item__icon"
                style={category.color ? { color: category.color } : undefined}
                aria-hidden="true"
              >
                {renderIcon(category.icon)}
              </span>
              <span className="category-item__name">{category.name}</span>
            </button>
          )

          return (
            <div key={category.id} className="category-slot">
              {menuItems && menuItems.length > 0 ? (
                <PopoverMenu items={menuItems} trigger="contextmenu">
                  {button}
                </PopoverMenu>
              ) : button}
            </div>
          )
        })}
      </div>

      <button
        type="button"
        className="category-add"
        onClick={onAddCategory}
        title="新建分类"
        aria-label="新建分类"
      >
        <Icon name="plus" size={14} />
        <span className="category-add__label">分类</span>
      </button>
    </nav>
  )
}

export default CategoryDock
