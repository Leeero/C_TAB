import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FC, KeyboardEvent } from 'react'
import { Button, Input } from '../../ui'
import { normalizeUrl } from '../../shared/db/schema'
import './index.css'

export interface InlineLinkValues {
  title: string
  url: string
}

interface InlineLinkFormProps {
  mode: 'add' | 'edit'
  initialTitle?: string
  initialUrl?: string
  /** 返回 false 表示校验/保存失败，表单保持打开 */
  onSubmit: (values: InlineLinkValues) => Promise<boolean> | boolean
  onCancel: () => void
  /** 编辑模式下打开完整弹窗 */
  onMore?: () => void
}

/** 网格内联表单：新增 / 快速编辑链接，不弹窗 */
const InlineLinkForm: FC<InlineLinkFormProps> = ({
  mode,
  initialTitle = '',
  initialUrl = '',
  onSubmit,
  onCancel,
  onMore,
}) => {
  const [url, setUrl] = useState(initialUrl)
  const [title, setTitle] = useState(initialTitle)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [place, setPlace] = useState<{ left: number; top: number; width: number } | null>(null)
  const urlRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const cellRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (mode === 'add') urlRef.current?.focus()
    else titleRef.current?.focus()
  }, [mode])

  // 以浮层形式锚定在占位单元格上方，不参与网格行高计算，避免把整行撑高
  const position = useCallback(() => {
    const cell = cellRef.current
    const form = formRef.current
    if (!cell || !form) return
    const rect = cell.getBoundingClientRect()
    const width = Math.min(300, window.innerWidth - 16)
    const height = form.offsetHeight || 140
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8))
    let top = rect.bottom + 6
    if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6)
    setPlace(previous => (
      previous && previous.left === left && previous.top === top && previous.width === width
        ? previous
        : { left, top, width }
    ))
  }, [])

  useLayoutEffect(() => {
    position()
  })

  useEffect(() => {
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [position])

  const submit = async (): Promise<void> => {
    const normalized = normalizeUrl(url)
    if (!normalized) {
      setError('请输入合法的 http(s) 链接地址')
      return
    }
    if (mode === 'edit' && !title.trim()) {
      setError('请填写标题')
      return
    }
    setBusy(true)
    setError('')
    try {
      const ok = await onSubmit({ title: title.trim(), url: normalized })
      if (!ok) setBusy(false)
    } catch {
      setBusy(false)
      setError('保存失败，请重试')
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    const target = event.target as HTMLElement
    if (target.tagName === 'BUTTON') return
    if (event.key === 'Enter') {
      event.preventDefault()
      void submit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    }
  }

  return (
    <div className="inline-form-cell" ref={cellRef}>
      <div
        ref={formRef}
        className="inline-link-form"
        onKeyDown={handleKeyDown}
        aria-busy={busy}
        style={{
          left: place?.left ?? 0,
          top: place?.top ?? 0,
          width: place?.width ?? 300,
        }}
      >
        <Input
          ref={urlRef}
          className="inline-link-form__input"
          placeholder="example.com 或 https://…"
          value={url}
          onChange={event => setUrl(event.target.value)}
          aria-label="链接地址"
        />
        <Input
          ref={titleRef}
          className="inline-link-form__input"
          placeholder={mode === 'add' ? '标题（可选，留空使用域名）' : '标题'}
          value={title}
          onChange={event => setTitle(event.target.value)}
          maxLength={50}
          aria-label="链接标题"
        />
        {error && <div className="inline-form-error" role="alert">{error}</div>}
        <div className="inline-form-actions">
          <Button
            size="sm"
            variant="primary"
            disabled={busy}
            onClick={() => { void submit() }}
          >
            {busy ? '保存中…' : '保存'}
          </Button>
          <Button size="sm" onClick={onCancel}>取消</Button>
          {onMore && <Button size="sm" variant="ghost" onClick={onMore}>更多选项…</Button>}
        </div>
      </div>
    </div>
  )
}

export default InlineLinkForm
