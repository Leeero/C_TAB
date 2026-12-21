import { useEffect, useRef } from 'react'
import type { FC, ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import Icon from './icons'
import { Button } from './Button'

/** 当前打开的模态层栈（最后一个是栈顶）；只有栈顶响应 Esc / Tab 焦点循环 */
const modalStack: symbol[] = []

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

const getFocusable = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    element => element.getClientRects().length > 0 && !element.hasAttribute('inert'),
  )

/**
 * 模态层通用行为：滚动锁（含 .app-content 滚动容器）、初始焦点、Tab 焦点陷阱、Esc 关闭、关闭后还原焦点。
 * 嵌套时只有栈顶响应键盘。
 */
const useModal = (open: boolean, onClose: () => void, containerRef: RefObject<HTMLElement | null>): void => {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    const id = Symbol('modal')
    modalStack.push(id)
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.classList.add('ui-scroll-locked')

    const focusTimer = window.setTimeout(() => {
      const root = containerRef.current
      if (!root || root.contains(document.activeElement)) return
      const autofocus = root.querySelector<HTMLElement>('[autofocus]')
      const bodyField = root.querySelector<HTMLElement>(
        '.ui-dialog__body input:not([disabled]):not([type="hidden"]), ' +
        '.ui-dialog__body textarea:not([disabled]), .ui-dialog__body select:not([disabled])',
      )
      const cancel = root.querySelector<HTMLElement>(
        '.ui-dialog__foot .ui-btn:not(.ui-btn--primary):not(.ui-btn--danger-solid)',
      )
      const target = autofocus ?? bodyField ?? cancel ?? getFocusable(root)[0] ?? root
      target.focus({ preventScroll: true })
    }, 0)

    const onKeyDown = (event: KeyboardEvent): void => {
      if (modalStack[modalStack.length - 1] !== id) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const root = containerRef.current
      if (!root) return
      const focusables = getFocusable(root)
      if (focusables.length === 0) {
        event.preventDefault()
        root.focus({ preventScroll: true })
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
      if (event.shiftKey) {
        if (!active || active === first || active === root || !root.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !active || !root.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown, true)
      const index = modalStack.indexOf(id)
      if (index >= 0) modalStack.splice(index, 1)
      if (modalStack.length === 0) document.body.classList.remove('ui-scroll-locked')
      // 还原焦点到打开前的元素（嵌套弹窗关闭时回到下层弹窗里的触发按钮）
      if (previous && previous.isConnected) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [open, containerRef])
}

export interface DialogProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  subtitle?: ReactNode
  footer?: ReactNode
  width?: number
  closeOnMask?: boolean
  /** 内容区不需要内边距时（例如自带列表）用 false */
  bare?: boolean
  children: ReactNode
}

/** 弹窗：遮罩 + 面板，Esc / 点击遮罩关闭，打开时锁定页面滚动并把焦点限制在弹窗内 */
export const Dialog: FC<DialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  footer,
  width,
  closeOnMask = true,
  bare = false,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null)
  useModal(open, onClose, panelRef)
  if (!open) return null

  return createPortal(
    <div
      className="ui-overlay"
      onMouseDown={event => {
        if (event.target === event.currentTarget && closeOnMask) onClose()
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="ui-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        style={width ? { width } : undefined}
      >
        <div className="ui-dialog__head">
          <div className="ui-row ui-row--between">
            <div>
              <h2 className="ui-dialog__title">{title}</h2>
              {subtitle && <div className="ui-dialog__sub">{subtitle}</div>}
            </div>
            <Button variant="ghost" size="sm" iconOnly onClick={onClose} aria-label="关闭">
              <Icon name="x" />
            </Button>
          </div>
        </div>
        <div className="ui-dialog__body" style={bare ? { padding: 0, gap: 0 } : undefined}>
          {children}
        </div>
        {footer && <div className="ui-dialog__foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  titleExtra?: ReactNode
  footer?: ReactNode
  width?: number
  children: ReactNode
}

/** 抽屉：从右侧滑入，结构上是「头部 + 双栏主体 + 页脚」 */
export const Drawer: FC<DrawerProps> = ({ open, onClose, title, titleExtra, footer, width, children }) => {
  const panelRef = useRef<HTMLElement>(null)
  useModal(open, onClose, panelRef)
  if (!open) return null

  return createPortal(
    <div
      className="ui-overlay ui-overlay--drawer"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="ui-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        style={width ? { width } : undefined}
      >
        <div className="ui-drawer__head">
          <span className="ui-drawer__title">{title}</span>
          {titleExtra}
          <span className="ui-spacer" />
          <Button variant="ghost" iconOnly onClick={onClose} aria-label="关闭">
            <Icon name="x" />
          </Button>
        </div>
        <div className="ui-drawer__body">{children}</div>
        {footer && <div className="ui-drawer__foot">{footer}</div>}
      </aside>
    </div>,
    document.body,
  )
}
