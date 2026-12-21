import { Children, cloneElement, isValidElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FC, KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'

export interface MenuItem {
  key?: string
  /** 分隔线 */
  type?: 'divider'
  label?: ReactNode
  icon?: ReactNode
  hint?: ReactNode
  danger?: boolean
  disabled?: boolean
  onClick?: () => void
}

export interface MenuProps {
  items: MenuItem[]
  /** 菜单顶部的小标题 */
  label?: ReactNode
  className?: string
  onAction?: () => void
}

/** 菜单本体：右键菜单与 ⋯ 菜单共用 */
export const Menu: FC<MenuProps> = ({ items, label, className = '', onAction }) => (
  <div className={`ui-menu ${className}`.trim()} role="menu">
    {label && <div className="ui-menu__label">{label}</div>}
    {items.map((item, index) => {
      if (item.type === 'divider') {
        return <div key={`divider-${index}`} className="ui-menu__sep" role="separator" />
      }
      return (
        <button
          key={item.key ?? index}
          type="button"
          role="menuitem"
          className={`ui-menu__item ${item.danger ? 'ui-menu__item--danger' : ''}`.trim()}
          disabled={item.disabled}
          onClick={() => {
            item.onClick?.()
            onAction?.()
          }}
        >
          {item.icon}
          <span>{item.label}</span>
          {item.hint && <span className="ui-menu__hint">{item.hint}</span>}
        </button>
      )
    })}
  </div>
)

interface Position {
  x: number
  y: number
}

export interface PopoverMenuProps {
  items: MenuItem[]
  label?: ReactNode
  /** contextmenu = 右键唤起；click = 点击唤起（⋯ 按钮） */
  trigger?: 'contextmenu' | 'click'
  children: ReactNode
}

/**
 * 浮层菜单：替代 antd Dropdown。
 * 通过克隆子元素挂事件，避免额外包裹一层破坏布局。
 */
export const PopoverMenu: FC<PopoverMenuProps> = ({ items, label, trigger = 'contextmenu', children }) => {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<Position | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const close = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) previousFocusRef.current?.focus({ preventScroll: true })
  }, [])

  const openAt = useCallback((x: number, y: number) => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPos({ x, y })
    setOpen(true)
  }, [])

  // 打开后把焦点移入菜单第一项（role="menu" 的键盘约定）
  useEffect(() => {
    if (!open) return
    const first = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')
    first?.focus({ preventScroll: true })
  }, [open, pos])

  useLayoutEffect(() => {
    if (!open || !pos || !menuRef.current) return
    const rect = menuRef.current.getBoundingClientRect()
    const maxX = window.innerWidth - rect.width - 8
    const nextX = Math.max(8, Math.min(pos.x, maxX))
    const fitsBelow = pos.y + rect.height <= window.innerHeight - 8
    const nextY = fitsBelow ? pos.y : Math.max(8, pos.y - rect.height)
    if (nextX !== pos.x || nextY !== pos.y) setPos({ x: nextX, y: nextY })
  }, [open, pos])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: globalThis.MouseEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return
      close(false)
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close(true)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    const closeSilently = (): void => close(false)
    window.addEventListener('resize', closeSilently)
    window.addEventListener('scroll', closeSilently, true)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', closeSilently)
      window.removeEventListener('scroll', closeSilently, true)
    }
  }, [open, close])

  const handleMenuKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>): void => {
    const root = menuRef.current
    if (!root) return
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'))
    if (nodes.length === 0) return
    const index = nodes.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      nodes[(index + 1 + nodes.length) % nodes.length].focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      nodes[(index - 1 + nodes.length) % nodes.length].focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      nodes[0].focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      nodes[nodes.length - 1].focus()
    } else if (event.key === 'Tab') {
      // Tab 关闭菜单并把焦点交还给触发元素之后（或之前）的下一个可聚焦元素
      event.preventDefault()
      const trigger = previousFocusRef.current
      const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      const all = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
        element => element.getClientRects().length > 0 && !element.closest('.ui-popover'),
      )
      const at = trigger ? all.indexOf(trigger) : -1
      const next = at >= 0 ? all[at + (event.shiftKey ? -1 : 1)] : undefined
      close(false)
      next?.focus()
    }
  }, [close])

  if (items.length === 0) return <>{children}</>

  const child = Children.only(children) as ReactElement<{
    onClick?: (event: MouseEvent<HTMLElement>) => void
    onContextMenu?: (event: MouseEvent<HTMLElement>) => void
    'aria-haspopup'?: string
    'aria-expanded'?: boolean
  }>
  if (!isValidElement(child)) return <>{children}</>

  const anchored = cloneElement(child, {
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    onContextMenu: (event: MouseEvent<HTMLElement>) => {
      child.props.onContextMenu?.(event)
      if (trigger !== 'contextmenu') return
      event.preventDefault()
      openAt(event.clientX, event.clientY)
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      child.props.onClick?.(event)
      if (trigger !== 'click') return
      const rect = event.currentTarget.getBoundingClientRect()
      openAt(rect.right - 8, rect.bottom + 4)
    },
  })

  return (
    <>
      {anchored}
      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            className="ui-popover"
            style={{ left: pos.x, top: pos.y }}
            onKeyDown={handleMenuKeyDown}
            onContextMenu={event => event.preventDefault()}
          >
            <Menu items={items} label={label} onAction={() => close(true)} />
          </div>,
          document.body,
        )}
    </>
  )
}
