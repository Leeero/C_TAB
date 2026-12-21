/* eslint-disable react-refresh/only-export-components -- Provider 与 useToast/useConfirm 放在同一入口，拆文件只会多一层间接。 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { FC, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { Dialog } from './Surfaces'

/* ── Toast：替代 antd message ─────────────────────────── */

interface ToastItem {
  id: number
  text: ReactNode
  actionLabel?: string
  onAction?: () => void
}

export interface ToastOptions {
  actionLabel?: string
  onAction?: () => void
  /** 默认 3600ms */
  duration?: number
}

interface ToastApi {
  show: (text: ReactNode, options?: ToastOptions) => void
}

const ToastContext = createContext<ToastApi | null>(null)

export const useToast = (): ToastApi => {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast 必须在 FeedbackProvider 内使用')
  return ctx
}

/* ── Confirm：替代 antd Popconfirm / Modal.confirm ────── */

export interface ConfirmOptions {
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

export const useConfirm = (): ConfirmFn => {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm 必须在 FeedbackProvider 内使用')
  return ctx
}

export const FeedbackProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts(list => list.filter(item => item.id !== id))
  }, [])

  const show = useCallback(
    (text: ReactNode, options: ToastOptions = {}) => {
      const id = ++seq.current
      setToasts(list => [...list.slice(-2), { id, text, ...options }])
      window.setTimeout(() => dismiss(id), options.duration ?? 3600)
    },
    [dismiss],
  )

  const toastApi = useMemo<ToastApi>(() => ({ show }), [show])

  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions
    resolve: (value: boolean) => void
  } | null>(null)

  const confirm = useCallback<ConfirmFn>(options => {
    return new Promise<boolean>(resolve => {
      setConfirmState({ options, resolve })
    })
  }, [])

  const settle = (value: boolean) => {
    confirmState?.resolve(value)
    setConfirmState(null)
  }

  return (
    <ToastContext.Provider value={toastApi}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        {toasts.length > 0 &&
          createPortal(
            <div className="ui-toast-host" role="status" aria-live="polite">
              {toasts.map(item => (
                <div key={item.id} className="ui-toast">
                  <span>{item.text}</span>
                  {item.actionLabel && (
                    <button
                      type="button"
                      className="ui-toast__action"
                      onClick={() => {
                        item.onAction?.()
                        dismiss(item.id)
                      }}
                    >
                      {item.actionLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>,
            document.body,
          )}

        <Dialog
          open={Boolean(confirmState)}
          onClose={() => settle(false)}
          title={confirmState?.options.title}
          width={420}
          footer={
            <>
              <span className="ui-spacer" />
              <Button onClick={() => settle(false)}>{confirmState?.options.cancelLabel ?? '取消'}</Button>
              <Button
                variant={confirmState?.options.danger ? 'danger-solid' : 'primary'}
                onClick={() => settle(true)}
              >
                {confirmState?.options.confirmLabel ?? '确定'}
              </Button>
            </>
          }
        >
          {confirmState?.options.description && (
            <div className="ui-dialog__desc">
              {confirmState.options.description}
            </div>
          )}
        </Dialog>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  )
}
