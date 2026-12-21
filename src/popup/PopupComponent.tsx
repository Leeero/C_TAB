import { useEffect, useState } from 'react'
import type { FC } from 'react'
import { Button, Field, Icon, Input, Select } from '../ui'
import type { Category } from '../types'
import { getDbSnapshot, mutate, refreshDb } from '../shared/db/client'
import { LAST_CATEGORY_KEY, genId, normalizeUrl, titleFromUrl, urlKey } from '../shared/db/schema'
import './PopupComponent.css'

interface PendingSave {
  url: string
  title: string
}

interface ConsumeResponse {
  ok?: boolean
  data?: PendingSave | null
}

interface Notice {
  type: 'error' | 'success' | 'warning'
  text: string
}

const PopupComponent: FC = () => {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    let alive = true
    const init = async (): Promise<void> => {
      const db = await refreshDb()
      if (alive && db) {
        setCategories(db.categories)
        setSelectedCategory(db.categories[0]?.id ?? '')
      }

      // 记住上次使用的分类
      try {
        const stored = (await chrome.storage.local.get(LAST_CATEGORY_KEY)) as Record<string, unknown>
        const last = stored[LAST_CATEGORY_KEY]
        if (alive && typeof last === 'string' && db?.categories.some(category => category.id === last)) {
          setSelectedCategory(last)
        }
      } catch {
        // 忽略
      }

      // 右键菜单 / 快捷键触发的保存：数据来自 background
      let pending: PendingSave | null = null
      try {
        const response = (await chrome.runtime.sendMessage({ type: 'pending-save/consume' })) as ConsumeResponse | undefined
        if (response?.ok && response.data) pending = response.data
      } catch {
        // 忽略
      }

      if (pending) {
        if (alive) {
          const normalized = normalizeUrl(pending.url) ?? pending.url
          setUrl(normalized)
          setTitle(pending.title?.trim() || titleFromUrl(pending.url))
        }
      } else {
        try {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
          const tab = tabs[0]
          if (alive && tab) {
            setTitle(tab.title || '')
            setUrl(tab.url || '')
          }
        } catch {
          // 忽略
        }
      }
      if (alive) setLoading(false)
    }
    void init()
    return () => {
      alive = false
    }
  }, [])

  const handleSave = async (): Promise<void> => {
    if (!title.trim() || !url.trim()) {
      setNotice({ type: 'error', text: '请填写标题和网址' })
      return
    }
    if (!selectedCategory) {
      setNotice({ type: 'error', text: '请选择分类' })
      return
    }
    const normalized = normalizeUrl(url)
    if (!normalized) {
      setNotice({ type: 'error', text: '请输入合法的 http(s) 链接地址' })
      return
    }

    setSaving(true)
    setNotice(null)
    try {
      await refreshDb()
      const db = getDbSnapshot()
      if (!db) throw new Error('数据尚未加载')
      const key = urlKey(normalized)
      if (db.links.some(link => link.categoryId === selectedCategory && urlKey(link.url) === key)) {
        setNotice({ type: 'warning', text: '该链接已在当前分类中' })
        setSaving(false)
        return
      }
      await mutate({
        type: 'link/add',
        link: {
          id: genId(),
          title: title.trim() || titleFromUrl(normalized),
          url: normalized,
          categoryId: selectedCategory,
          timestamp: Date.now(),
          isDocked: false,
        },
      })
      try {
        await chrome.storage.local.set({ [LAST_CATEGORY_KEY]: selectedCategory })
      } catch {
        // 忽略
      }
      setNotice({ type: 'success', text: '保存成功' })
      window.setTimeout(() => window.close(), 600)
    } catch (error) {
      console.error('C_TAB: 保存链接失败', error)
      setNotice({ type: 'error', text: error instanceof Error ? error.message : '保存失败' })
      setSaving(false)
    }
  }

  const handleAddCategory = async (): Promise<void> => {
    const name = newCategoryName.trim()
    if (!name) {
      setNotice({ type: 'error', text: '请输入分类名称' })
      return
    }
    try {
      const before = new Set(categories.map(category => category.id))
      const next = await mutate({
        type: 'category/add',
        category: { id: genId(), name, icon: 'AppstoreOutlined', isHome: false },
      })
      const created = next.categories.find(category => !before.has(category.id))
      setCategories(next.categories)
      if (created) {
        setSelectedCategory(created.id)
        try {
          await chrome.storage.local.set({ [LAST_CATEGORY_KEY]: created.id })
        } catch {
          // 忽略
        }
      }
      setIsAddingCategory(false)
      setNewCategoryName('')
      setNotice({ type: 'success', text: '分类已添加' })
    } catch (error) {
      console.error('C_TAB: 添加分类失败', error)
      setNotice({ type: 'error', text: '添加分类失败' })
    }
  }

  return (
    <div className="popup-container">
      <h1 className="popup-title">保存到 C_TAB</h1>

      {notice && (
        <div className={`popup-notice popup-notice--${notice.type}`} role="status">
          {notice.text}
        </div>
      )}

      <div className="popup-form" aria-busy={loading || saving}>
        <Field label="标题" htmlFor="popup-title">
          <Input
            id="popup-title"
            value={title}
            onChange={event => setTitle(event.target.value)}
            placeholder="输入标题"
            maxLength={80}
            disabled={loading}
          />
        </Field>

        <Field label="网址" htmlFor="popup-url">
          <Input
            id="popup-url"
            value={url}
            onChange={event => setUrl(event.target.value)}
            placeholder="https://example.com"
            disabled={loading}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) void handleSave()
            }}
          />
        </Field>

        <Field label="分类" htmlFor="popup-category">
          {isAddingCategory ? (
            <div className="popup-row">
              <Input
                id="popup-category"
                value={newCategoryName}
                onChange={event => setNewCategoryName(event.target.value)}
                placeholder="新分类名称"
                maxLength={10}
                autoFocus
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) void handleAddCategory()
                }}
              />
              <Button variant="primary" onClick={() => { void handleAddCategory() }}>
                确定
              </Button>
              <Button
                onClick={() => {
                  setIsAddingCategory(false)
                  setNewCategoryName('')
                }}
              >
                取消
              </Button>
            </div>
          ) : (
            <div className="popup-row">
              <Select
                id="popup-category"
                className="popup-select"
                value={selectedCategory}
                onChange={setSelectedCategory}
                disabled={loading || categories.length === 0}
                options={categories.map(category => ({ value: category.id, label: category.name }))}
              />
              <Button
                iconOnly
                aria-label="新建分类"
                title="新建分类"
                disabled={loading}
                onClick={() => setIsAddingCategory(true)}
              >
                <Icon name="plus" size={14} />
              </Button>
            </div>
          )}
        </Field>
      </div>

      <Button
        variant="primary"
        block
        loading={saving}
        disabled={isAddingCategory || loading || saving}
        onClick={() => { void handleSave() }}
      >
        {saving ? '保存中…' : '保存'}
      </Button>
    </div>
  )
}

export default PopupComponent
