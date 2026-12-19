import { useState } from 'react'
import type { DragEvent, FC } from 'react'
import { Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import type { Category } from '../../types'
import { renderIcon } from '../../utils/iconUtils'
import './index.css'

interface CategoryDockProps {
  categories: Category[]
  activeCategoryId: string
  onSelectCategory: (id: string) => void
  onAddCategory: () => void
  getCategoryMenuItems: (category: Category) => MenuProps['items']
  onDropLinkToCategory?: (linkId: string, targetCategoryId: string) => void
}

/**
 * 左侧竖排导航（≥1025px 固定在视口左边缘）；窄屏自动变成顶部横向可滚动 chips。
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
      <div className="category-dock-content">
        <div className="category-list">
          {categories.map(category => {
            const menuItems = getCategoryMenuItems(category)
            const isDragOver = dragOverCategoryId === category.id
            const active = activeCategoryId === category.id
            const button = (
              <button
                type="button"
                className={`category-item ${active ? 'active' : ''} ${isDragOver ? 'drag-over' : ''}`}
                onClick={() => onSelectCategory(category.id)}
                title={category.name}
                aria-current={active ? 'true' : undefined}
                onDragOver={event => handleCategoryDragOver(event, category.id)}
                onDragLeave={() => setDragOverCategoryId(null)}
                onDrop={event => handleCategoryDrop(event, category.id)}
              >
                <span
                  className="category-icon"
                  style={category.color ? {
                    background: category.color,
                    boxShadow: `0 2px 8px ${category.color}40`,
                  } : undefined}
                >
                  {renderIcon(category.icon)}
                </span>
                <span className="category-name">{category.name}</span>
              </button>
            )

            return menuItems && menuItems.length > 0 ? (
              <Dropdown key={category.id} menu={{ items: menuItems }} trigger={['contextMenu']} placement="bottomLeft">
                {button}
              </Dropdown>
            ) : (
              <div key={category.id}>{button}</div>
            )
          })}
        </div>

        <button
          type="button"
          className="dock-action-btn add-category-btn"
          onClick={onAddCategory}
          title="新建分类"
          aria-label="新建分类"
        >
          <PlusOutlined />
          <span className="dock-action-label">分类</span>
        </button>
      </div>
    </nav>
  )
}

export default CategoryDock
