import { useEffect, useState } from 'react'
import type { FC } from 'react'
import './PopupComponent.css'
import type { Category } from '../types'
import { getDbSnapshot, mutate, refreshDb } from '../shared/db/client'
import { LAST_CATEGORY_KEY, genId, normalizeUrl, titleFromUrl, urlKey } from '../shared/db/schema'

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
      <h3 className="popup-title">保存到 C_TAB</h3>

      {notice && (
        <div className={`popup-notice popup-notice-${notice.type}`} role="status">
          {notice.text}
        </div>
      )}

      <label className="popup-label" htmlFor="popup-title">标题</label>
      <input
        id="popup-title"
        className="popup-input"
        value={title}
        onChange={event => setTitle(event.target.value)}
        placeholder="输入标题"
        maxLength={80}
        disabled={loading}
      />

      <label className="popup-label" htmlFor="popup-url">网址</label>
      <input
        id="popup-url"
        className="popup-input"
        value={url}
        onChange={event => setUrl(event.target.value)}
        placeholder="https://example.com"
        disabled={loading}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) void handleSave()
        }}
      />

      <label className="popup-label" htmlFor="popup-category">分类</label>
      {isAddingCategory ? (
        <div className="popup-row">
          <input
            id="popup-category"
            className="popup-input"
            value={newCategoryName}
            onChange={event => setNewCategoryName(event.target.value)}
            placeholder="新分类名称"
            maxLength={10}
            autoFocus
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) void handleAddCategory()
            }}
          />
          <button type="button" className="popup-btn popup-btn-primary" onClick={() => { void handleAddCategory() }}>确定</button>
          <button
            type="button"
            className="popup-btn"
            onClick={() => {
              setIsAddingCategory(false)
              setNewCategoryName('')
            }}
          >
            取消
          </button>
        </div>
      ) : (
        <div className="popup-row">
          <select
            id="popup-category"
            className="popup-input popup-select"
            value={selectedCategory}
            onChange={event => setSelectedCategory(event.target.value)}
            disabled={loading || categories.length === 0}
          >
            {categories.map(category => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
          <button
            type="button"
            className="popup-btn popup-btn-icon"
            aria-label="新建分类"
            title="新建分类"
            onClick={() => setIsAddingCategory(true)}
          >
            ＋
          </button>
        </div>
      )}

      <button
        type="button"
        className="popup-btn popup-btn-primary popup-btn-block"
        onClick={() => { void handleSave() }}
        disabled={isAddingCategory || loading || saving}
      >
        {saving ? '保存中…' : '保存'}
      </button>
    </div>
  )
}

export default PopupComponent
