import { useMemo, useState } from 'react'
import type { FC, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Input } from '../../ui'
import Icon from '../../ui/icons'
import { iconList } from '../../utils/iconUtils'
import './index.css'

interface IconSelectProps {
  value?: string
  onChange?: (value: string) => void
}

/**
 * 图标选择器：搜索 + 网格。
 * 图标名沿用历史 antd 名字（数据兼容），但渲染的是自研线性图标。
 */
const IconSelect: FC<IconSelectProps> = ({ value = 'AppstoreOutlined', onChange }) => {
  const [keyword, setKeyword] = useState('')

  const options = useMemo(() => {
    const query = keyword.trim().toLowerCase()
    if (!query) return iconList
    return iconList.filter(item => item.name.toLowerCase().includes(query))
  }, [keyword])

  const hasSelected = options.some(item => item.name === value)

  // 方向键在网格内移动焦点并同步选中（roving tabindex：整个网格只有一个 Tab 停靠点）
  const handleGridKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
    const cells = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.icon-cell'))
    const current = cells.indexOf(document.activeElement as HTMLButtonElement)
    if (current < 0) return
    event.preventDefault()
    let nextIndex = -1
    if (event.key === 'ArrowLeft') nextIndex = Math.max(0, current - 1)
    else if (event.key === 'ArrowRight') nextIndex = Math.min(cells.length - 1, current + 1)
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = cells.length - 1
    else {
      const direction = event.key === 'ArrowUp' ? -1 : 1
      const base = cells[current].getBoundingClientRect()
      let bestRow = Number.MAX_VALUE
      let bestDx = Number.MAX_VALUE
      cells.forEach((cell, index) => {
        if (index === current) return
        const rect = cell.getBoundingClientRect()
        const rowDelta = (rect.top - base.top) * direction
        if (rowDelta < base.height / 2) return
        const dx = Math.abs(rect.left - base.left)
        if (rowDelta < bestRow - 1 || (Math.abs(rowDelta - bestRow) <= 1 && dx < bestDx)) {
          bestRow = rowDelta
          bestDx = dx
          nextIndex = index
        }
      })
    }
    if (nextIndex < 0) return
    cells[nextIndex].focus()
    const option = options[nextIndex]
    if (option) onChange?.(option.name)
  }

  return (
    <div className="icon-select">
      <Input
        value={keyword}
        placeholder="搜索图标名，例如 home / code"
        aria-label="搜索图标"
        onChange={event => setKeyword(event.target.value)}
      />

      <div className="icon-grid" role="listbox" aria-label="分类图标" onKeyDown={handleGridKeyDown}>
        {options.map(({ name, component: IconComponent }) => (
          <button
            key={name}
            type="button"
            role="option"
            aria-selected={name === value}
            tabIndex={(hasSelected ? name === value : name === options[0]?.name) ? 0 : -1}
            className={`icon-cell ${name === value ? 'is-active' : ''}`.trim()}
            title={name.replace('Outlined', '')}
            onClick={() => onChange?.(name)}
          >
            <IconComponent size={18} />
          </button>
        ))}
        {options.length === 0 && (
          <div className="icon-empty">
            <Icon name="search" size={16} />
            没有匹配的图标
          </div>
        )}
      </div>
    </div>
  )
}

export default IconSelect
