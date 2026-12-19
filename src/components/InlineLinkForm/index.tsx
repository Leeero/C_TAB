import { useEffect, useRef, useState } from 'react'
import type { FC, KeyboardEvent } from 'react'
import { Button, Input } from 'antd'
import type { InputRef } from 'antd'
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
  const urlRef = useRef<InputRef>(null)
  const titleRef = useRef<InputRef>(null)

  useEffect(() => {
    if (mode === 'add') urlRef.current?.focus()
    else titleRef.current?.focus()
  }, [mode])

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
    <div className="inline-form-cell">
      <div className="inline-link-form" onKeyDown={handleKeyDown}>
        <Input
          ref={urlRef}
          size="small"
          placeholder="example.com 或 https://…"
          value={url}
          onChange={event => setUrl(event.target.value)}
          aria-label="链接地址"
        />
        <Input
          ref={titleRef}
          size="small"
          placeholder={mode === 'add' ? '标题（可选，留空使用域名）' : '标题'}
          value={title}
          onChange={event => setTitle(event.target.value)}
          maxLength={50}
          aria-label="链接标题"
        />
        {error && <div className="inline-form-error" role="alert">{error}</div>}
        <div className="inline-form-actions">
          <Button size="small" type="primary" loading={busy} onClick={() => { void submit() }}>保存</Button>
          <Button size="small" onClick={onCancel}>取消</Button>
          {onMore && <Button size="small" type="link" onClick={onMore}>更多选项…</Button>}
        </div>
      </div>
    </div>
  )
}

export default InlineLinkForm
