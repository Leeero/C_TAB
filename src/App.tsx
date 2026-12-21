/*
 * C_TAB 新标签页
 * 数据来自 background 的单写者数据库（useDb），所有修改通过 mutate(cmd) 提交。
 * 布局：总览模式（默认，一页显示全部分类，左侧分类栏随滚动高亮）/ 专注模式（只显示选中分类）。
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ChangeEvent, DragEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Button, Dialog, FeedbackProvider, Field, Icon, Input, Select, Textarea, useConfirm, useToast } from './ui'
import type { MenuItem } from './ui'
import AppHeader from './components/AppHeader'
import SearchBox from './components/SearchBox'
import type { PaletteAction } from './components/SearchBox'
import CategoryDock from './components/CategoryDock'
import LinkCard from './components/LinkCard'
import LinkSection from './components/LinkSection'
import type { SectionOps } from './components/LinkSection'
import InlineLinkForm from './components/InlineLinkForm'
import type { InlineLinkValues } from './components/InlineLinkForm'
import DockBar from './components/DockBar'
import CategoryForm from './components/CategoryForm'
import TagInput from './components/TagInput'
import EmptyBoard from './components/EmptyBoard'
import ErrorBoundary from './components/ErrorBoundary'
import type { SettingsTab } from './components/SettingsDrawer'
import type { Category, ContentWidth, DbV3, ImportMode, SavedLink } from './types'
import { getSearchUrl } from './config/searchEngines'
import {
  exportAll, getDbSnapshot, importDb, mutate, refreshDb, removeWallpaper, saveWallpaper, useDb,
} from './shared/db/client'
import type { Cmd, SettingsPatch } from './shared/db/apply'
import { DEFAULT_SETTINGS, genId, normalizeUrl, titleFromUrl, urlKey } from './shared/db/schema'
import { validateImportFile } from './shared/db/import'
import { exportToBookmarks, importFromBookmarks } from './utils/bookmarks'
import { checkAllLinks, loadHealthRecords } from './utils/linkHealth'
import type { HealthMap } from './utils/linkHealth'
import { openCategoryAsTabGroup } from './utils/tabGroups'
import { ensurePermission } from './utils/permissions'
import { parseQuery, recentLinks } from './utils/search'
import { applyTheme } from './utils/theme'
import { useWallpaper } from './hooks/useWallpaper'
import './App.css'

// 首次打开时才加载的重型面板，减少新标签页首屏 JS
const SettingsDrawer = lazy(() => import('./components/SettingsDrawer'))
const BackgroundEditor = lazy(() => import('./components/BackgroundEditor'))
const SessionManager = lazy(() => import('./components/SessionManager'))
const ImportDialog = lazy(() => import('./components/ImportDialog'))

interface ImportState {
  fileName: string
  payload: NonNullable<ReturnType<typeof validateImportFile>['payload']>
  wallpaperDataUrl?: string
  wallpaperOpacity?: number
  warnings: string[]
}

const MAX_ORDER = Number.MAX_SAFE_INTEGER

/** 内容区最大宽度：全宽 / 1680 / 1440，由设置控制 */
const CONTENT_MAX: Record<ContentWidth, string> = {
  full: 'none',
  wide: '1680px',
  narrow: '1440px',
}

function AppInner() {
  const toast = useToast()
  const confirm = useConfirm()
  const notify = useCallback((type: 'success' | 'error', msg: string) => {
    toast.show(msg, { duration: type === 'error' ? 5000 : 3000 })
  }, [toast])

  /* ── 数据库快照与派生数据 ─────────────────────────── */
  const db = useDb()
  const categories = useMemo(() => db?.categories ?? [], [db])
  const links = useMemo(() => db?.links ?? [], [db])
  const engines = useMemo(() => db?.engines ?? [], [db])
  const settings = db?.settings ?? DEFAULT_SETTINGS
  const focusMode = settings.focusMode
  const wallpaperUrl = useWallpaper(db?.settings.background)

  useEffect(() => {
    void refreshDb()
  }, [])

  /* ── 页面 UI 状态 ─────────────────────────────────── */
  const [activeCategoryId, setActiveCategoryId] = useState('')
  const [searchText, setSearchText] = useState('')
  const [rovingKey, setRovingKey] = useState('')
  const [onlyBroken, setOnlyBroken] = useState(false)
  const [altHeld, setAltHeld] = useState(false)
  const [isCategoryModalOpen, setCategoryModalOpen] = useState(false)
  const [isRenameOpen, setRenameOpen] = useState(false)
  const [renamingCategory, setRenamingCategory] = useState<Category | null>(null)

  const [editingLinkId, setEditingLinkId] = useState<string | null>(null)
  const [addingCategoryId, setAddingCategoryId] = useState<string | null>(null)
  const [pendingAddUrl, setPendingAddUrl] = useState('')

  const [isEditOpen, setEditOpen] = useState(false)
  const [editingLink, setEditingLink] = useState<SavedLink | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editUrl, setEditUrl] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editTags, setEditTags] = useState<string[]>([])

  const [isSettingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('appearance')
  const [isSessionOpen, setSessionOpen] = useState(false)
  const [bgEditor, setBgEditor] = useState<{ open: boolean; imageUrl: string }>({ open: false, imageUrl: '' })
  const [importState, setImportState] = useState<ImportState | null>(null)
  const [importing, setImporting] = useState(false)
  const [syncingBookmarks, setSyncingBookmarks] = useState(false)

  const importInputRef = useRef<HTMLInputElement>(null)
  const contentRef = useRef<HTMLElement>(null)
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({})
  // 点击分类后的平滑滚动期间暂停 scroll-spy，避免高亮被滚动过程中的分区抢走
  const spyPausedRef = useRef(false)
  const spyPauseTimerRef = useRef<number | null>(null)

  const [draggingLinkId, setDraggingLinkId] = useState<string | null>(null)
  const [justDroppedLinkId, setJustDroppedLinkId] = useState<string | null>(null)

  /* ── 链接健康检测 ─────────────────────────────────── */
  const [health, setHealth] = useState<HealthMap>({})
  const [checkingLinks, setCheckingLinks] = useState(false)
  const [checkProgress, setCheckProgress] = useState({ checked: 0, total: 0 })

  useEffect(() => {
    let alive = true
    loadHealthRecords().then(records => {
      if (alive) setHealth(records)
    }).catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  /* ── 过滤与分区 ───────────────────────────────────── */
  const parsedQuery = useMemo(() => parseQuery(searchText), [searchText])
  const tagFilter = parsedQuery.tag

  const linksByCategory = useMemo(() => {
    const groups: Record<string, SavedLink[]> = {}
    for (const link of links) (groups[link.categoryId] ??= []).push(link)
    for (const key of Object.keys(groups)) {
      groups[key].sort((a, b) => (a.order ?? MAX_ORDER) - (b.order ?? MAX_ORDER) || a.timestamp - b.timestamp)
    }
    return groups
  }, [links])

  const matchesFilter = useCallback((link: SavedLink) => {
    if (tagFilter && !link.tags?.some(tag => tag.toLowerCase() === tagFilter)) return false
    if (onlyBroken && health[link.url]?.status !== 'error') return false
    return true
  }, [tagFilter, onlyBroken, health])

  const sectionLinks = useMemo(() => {
    const result: Record<string, SavedLink[]> = {}
    for (const category of categories) result[category.id] = (linksByCategory[category.id] ?? []).filter(matchesFilter)
    return result
  }, [categories, linksByCategory, matchesFilter])

  const activeCategory = useMemo(
    () => categories.find(category => category.id === activeCategoryId) ?? categories[0],
    [categories, activeCategoryId]
  )

  const visibleCategories = useMemo(() => {
    if (focusMode) {
      if (!activeCategory) return []
      const hasContent = (sectionLinks[activeCategory.id]?.length ?? 0) > 0 || addingCategoryId === activeCategory.id
      return hasContent ? [activeCategory] : []
    }
    if (links.length === 0) return categories.filter(category => category.id === addingCategoryId)
    return categories.filter(category =>
      (sectionLinks[category.id]?.length ?? 0) > 0 ||
      category.id === activeCategoryId ||
      category.id === addingCategoryId
    )
  }, [focusMode, activeCategory, sectionLinks, addingCategoryId, links.length, categories, activeCategoryId])

  const totalVisible = useMemo(
    () => visibleCategories.reduce((sum, category) => sum + (sectionLinks[category.id]?.length ?? 0), 0),
    [visibleCategories, sectionLinks]
  )

  const hasFilter = Boolean(tagFilter) || onlyBroken
  const activeHasLinks = (linksByCategory[activeCategory?.id ?? '']?.length ?? 0) > 0
  const showEmptyBoard = !addingCategoryId && !editingLinkId && !hasFilter && (
    focusMode ? !activeHasLinks : links.length === 0
  )
  const showNoMatch = hasFilter && totalVisible === 0

  const recent = useMemo(
    () => (!focusMode && !tagFilter && !onlyBroken ? recentLinks(links, 8) : []),
    [focusMode, tagFilter, onlyBroken, links]
  )
  const hotkeyLinks = useMemo(() => (sectionLinks[activeCategoryId] ?? []).slice(0, 9), [sectionLinks, activeCategoryId])
  const dockedLinks = useMemo(() => links.filter(link => link.isDocked), [links])
  const brokenCount = useMemo(
    () => links.filter(link => health[link.url]?.status === 'error').length,
    [links, health]
  )
  const mainLinksFlat = useMemo(
    () => visibleCategories.flatMap(category => sectionLinks[category.id] ?? []),
    [visibleCategories, sectionLinks]
  )
  const mainRovingId = useMemo(() => {
    if (rovingKey.startsWith('main:')) {
      const id = rovingKey.slice(5)
      if (mainLinksFlat.some(link => link.id === id)) return id
    }
    return mainLinksFlat[0]?.id ?? ''
  }, [mainLinksFlat, rovingKey])

  /* ── 通用工具 ─────────────────────────────────────── */
  const run = useCallback(async (cmd: Cmd, failMessage = '操作失败'): Promise<DbV3 | null> => {
    try {
      return await mutate(cmd)
    } catch (error) {
      console.error('C_TAB:', error)
      notify('error', failMessage)
      return null
    }
  }, [notify])

  const updateSettings = useCallback((patch: SettingsPatch): void => {
    void run({ type: 'settings/update', patch }, '保存设置失败')
  }, [run])

  const showToast = useCallback((text: string, undo?: () => void) => {
    toast.show(text, {
      actionLabel: undo ? '撤销' : undefined,
      onAction: undo,
      duration: 6000,
    })
  }, [toast])

  const isDuplicateUrl = useCallback((url: string, categoryId: string, excludeId?: string): boolean => {
    const key = urlKey(url)
    return links.some(link => link.categoryId === categoryId && link.id !== excludeId && urlKey(link.url) === key)
  }, [links])

  const openSettings = useCallback((tab: SettingsTab) => {
    setSettingsTab(tab)
    setSettingsOpen(true)
  }, [])

  const cancelForm = useCallback(() => {
    setAddingCategoryId(null)
    setEditingLinkId(null)
    setPendingAddUrl('')
  }, [])

  /* ── 副作用：选中分类、主题、滚动高亮、快捷键 ─────── */
  useEffect(() => {
    if (!db) return
    if (!db.categories.some(category => category.id === activeCategoryId)) {
      setActiveCategoryId(db.categories[0]?.id ?? '')
    }
  }, [db, activeCategoryId])

  useEffect(() => {
    applyTheme(
      settings.theme,
      settings.accent,
      settings.background.kind === 'color' ? settings.background.color : undefined,
    )
  }, [settings.theme, settings.accent, settings.background.kind, settings.background.color])

  /* 字号档位写到 <html>，由 CSS 的 --ui-scale 统一放大/缩小正文 */
  useEffect(() => {
    document.documentElement.dataset.uiScale = settings.uiScale
  }, [settings.uiScale])

  const scrollToSection = useCallback((categoryId: string, block: ScrollLogicalPosition = 'start') => {
    spyPausedRef.current = true
    if (spyPauseTimerRef.current) window.clearTimeout(spyPauseTimerRef.current)
    spyPauseTimerRef.current = window.setTimeout(() => {
      spyPausedRef.current = false
      spyPauseTimerRef.current = null
    }, 1000)
    window.setTimeout(() => {
      sectionRefs.current[categoryId]?.scrollIntoView({ behavior: 'smooth', block })
    }, 0)
  }, [])

  useEffect(() => () => {
    if (spyPauseTimerRef.current) window.clearTimeout(spyPauseTimerRef.current)
  }, [])

  // 从专注模式切回总览时，滚动到当前分类
  const prevFocusMode = useRef(focusMode)
  useEffect(() => {
    if (prevFocusMode.current && !focusMode && activeCategoryId) scrollToSection(activeCategoryId)
    prevFocusMode.current = focusMode
  }, [focusMode, activeCategoryId, scrollToSection])

  // 总览模式：滚动时高亮当前分区
  useEffect(() => {
    if (focusMode) return
    const container = contentRef.current
    if (!container) return
    let frame = 0
    const onScroll = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        if (spyPausedRef.current) return
        const top = container.getBoundingClientRect().top
        let current = ''
        for (const category of visibleCategories) {
          const element = sectionRefs.current[category.id]
          if (!element) continue
          if (element.getBoundingClientRect().top - top <= 96) current = category.id
        }
        // 滚到底时最后几个分区永远够不到阈值：直接取最后一个实际渲染的分区
        const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 2
        if (atBottom) {
          const last = [...visibleCategories].reverse().find(category => sectionRefs.current[category.id])
          if (last) current = last.id
        }
        if (current) setActiveCategoryId(previous => (previous === current ? previous : current))
      })
    }
    container.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      container.removeEventListener('scroll', onScroll)
      window.cancelAnimationFrame(frame)
    }
  }, [focusMode, visibleCategories])

  /* ── 打开链接与使用计数 ───────────────────────────── */
  const openLink = useCallback((link: SavedLink, options?: { background?: boolean }) => {
    if (options?.background || settings.openInNewTab) window.open(link.url, '_blank', 'noopener,noreferrer')
    else window.location.href = link.url
    void run({ type: 'link/use', id: link.id })
  }, [run, settings.openInNewTab])

  const recordUse = useCallback((link: SavedLink) => {
    void run({ type: 'link/use', id: link.id })
  }, [run])

  // Alt+1…9 打开当前分区前 9 个链接
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Alt') {
        setAltHeld(true)
        return
      }
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      // 弹窗 / 抽屉打开时不响应全局数字热键
      if (document.querySelector('.ui-overlay')) return
      const match = /^Digit([1-9])$/.exec(event.code)
      if (!match) return
      const link = hotkeyLinks[Number(match[1]) - 1]
      if (!link) return
      event.preventDefault()
      openLink(link)
    }
    const onKeyUp = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Alt') setAltHeld(false)
    }
    const onBlur = () => setAltHeld(false)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [hotkeyLinks, openLink])

  /* ── 分类操作 ─────────────────────────────────────── */
  const handleSelectCategory = useCallback((id: string) => {
    setActiveCategoryId(id)
    const category = categories.find(item => item.id === id)
    if (category?.collapsed) void run({ type: 'category/update', id, patch: { collapsed: false } })
    if (!settings.focusMode) scrollToSection(id)
  }, [categories, run, scrollToSection, settings.focusMode])

  const handleToggleCollapse = useCallback((category: Category) => {
    void run({ type: 'category/update', id: category.id, patch: { collapsed: !category.collapsed } })
  }, [run])

  const handleAddCategory = useCallback(async (values: { name: string; icon: string; color?: string }) => {
    if (!values.name.trim()) {
      notify('error', '请输入分类名称')
      return
    }
    const result = await run({
      type: 'category/add',
      category: {
        id: genId(),
        name: values.name.trim(),
        icon: values.icon,
        color: values.color,
        isHome: false,
      },
    }, '添加分类失败')
    if (result) {
      setCategoryModalOpen(false)
    }
  }, [notify, run])

  const handleRenameCategory = useCallback(async (values: { name: string; icon: string; color?: string }) => {
    if (!renamingCategory) return
    if (!values.name.trim()) {
      notify('error', '请输入分类名称')
      return
    }
    const result = await run({
      type: 'category/update',
      id: renamingCategory.id,
      patch: { name: values.name.trim(), icon: values.icon, color: values.color },
    }, '修改分类失败')
    if (result) {
      setRenameOpen(false)
      setRenamingCategory(null)
    }
  }, [notify, renamingCategory, run])

  const confirmDeleteCategory = useCallback((category: Category) => {
    if (category.isHome) return
    const count = links.filter(link => link.categoryId === category.id).length
    void (async () => {
      // 删除分类与删除链接保持一致：原地执行 + 可撤销 Toast，不再弹确认框
      const result = await run({ type: 'category/remove', id: category.id, deleteLinks: true }, '删除分类失败')
      if (!result) return
      const entry = result.trash.find(item => item.kind === 'category' && item.category?.id === category.id)
      showToast(`已删除分类“${category.name}”${count > 0 ? `及 ${count} 个链接` : ''}，可在回收站恢复`, entry ? () => {
        void run({ type: 'trash/restore', id: entry.id }, '撤销失败').then(restored => {
          if (restored) notify('success', '已恢复分类与链接')
        })
      } : undefined)
    })()
  }, [links, notify, run, showToast])

  const handleOpenAsTabGroup = useCallback(async (category: Category) => {
    const categoryLinks = linksByCategory[category.id] ?? []
    if (categoryLinks.length === 0) {
      notify('error', '该分类下没有链接')
      return
    }
    await ensurePermission('tabGroups')
    try {
      const count = await openCategoryAsTabGroup(category, categoryLinks)
      notify('success', `已打开 ${count} 个标签页${count > 1 ? '并尝试归入同一标签组' : ''}`)
    } catch (error) {
      console.error('C_TAB: 打开标签组失败', error)
      notify('error', '打开标签组失败')
    }
  }, [linksByCategory, notify])

  /* ── 链接操作 ─────────────────────────────────────── */
  const toggleDock = useCallback(async (link: SavedLink) => {
    await run({ type: 'link/update', id: link.id, patch: { isDocked: !link.isDocked } }, '更新固定状态失败')
  }, [run])

  const handleInlineAdd = useCallback(async (categoryId: string, values: InlineLinkValues): Promise<boolean> => {
    if (isDuplicateUrl(values.url, categoryId)) {
      notify('error', '该分类中已存在相同地址的链接')
      return false
    }
    const result = await run({
      type: 'link/add',
      link: {
        id: genId(),
        title: values.title.trim() || titleFromUrl(values.url),
        url: values.url,
        categoryId,
        timestamp: Date.now(),
        isDocked: false,
      },
    }, '添加链接失败')
    if (!result) return false
    cancelForm()
    return true
  }, [cancelForm, isDuplicateUrl, notify, run])

  const handleInlineEdit = useCallback(async (link: SavedLink, values: InlineLinkValues): Promise<boolean> => {
    const title = values.title.trim()
    if (!title) {
      notify('error', '请填写标题')
      return false
    }
    if (isDuplicateUrl(values.url, link.categoryId, link.id)) {
      notify('error', '该分类中已存在相同地址的链接')
      return false
    }
    const result = await run({
      type: 'link/update',
      id: link.id,
      patch: { title, url: values.url, timestamp: Date.now() },
    }, '修改链接失败')
    if (!result) return false
    cancelForm()
    return true
  }, [cancelForm, isDuplicateUrl, notify, run])

  const openEditLink = useCallback((link: SavedLink) => {
    cancelForm()
    setEditingLink(link)
    setEditTitle(link.title)
    setEditUrl(link.url)
    setEditCategory(link.categoryId)
    setEditDescription(link.description ?? '')
    setEditTags(link.tags ?? [])
    setEditOpen(true)
  }, [cancelForm])

  const handleDeleteLink = useCallback(async (link: SavedLink) => {
    const result = await run({ type: 'link/remove', ids: [link.id] }, '删除链接失败')
    if (!result) return
    const entry = result.trash.find(item => item.kind === 'link' && item.link?.id === link.id)
    showToast(`已删除“${link.title}”，可在回收站恢复`, entry ? () => {
      void run({ type: 'trash/restore', id: entry.id }, '撤销失败').then(restored => {
        if (restored) notify('success', '已恢复链接')
      })
    } : undefined)
  }, [notify, run, showToast])

  const handleSaveEditedLink = useCallback(async () => {
    if (!editingLink) return
    const title = editTitle.trim()
    const url = normalizeUrl(editUrl)
    if (!title) {
      notify('error', '请填写链接标题')
      return
    }
    if (!url) {
      notify('error', '请输入合法的 http(s) 链接地址')
      return
    }
    if (!categories.some(category => category.id === editCategory)) {
      notify('error', '请选择分类')
      return
    }
    if (isDuplicateUrl(url, editCategory, editingLink.id)) {
      notify('error', '目标分类中已存在相同地址的链接')
      return
    }
    const result = await run({
      type: 'link/update',
      id: editingLink.id,
      patch: {
        title,
        url,
        categoryId: editCategory,
        description: editDescription.trim() || undefined,
        tags: editTags.length > 0 ? editTags : undefined,
        timestamp: Date.now(),
      },
    }, '修改链接失败')
    if (result) {
      setEditOpen(false)
      setEditingLink(null)
    }
  }, [categories, editCategory, editDescription, editTags, editTitle, editUrl, editingLink, isDuplicateUrl, notify, run])

  const moveLinkToCategory = useCallback(async (linkId: string, targetCategoryId: string) => {
    const link = links.find(item => item.id === linkId)
    if (!link || link.categoryId === targetCategoryId) return
    if (!categories.some(category => category.id === targetCategoryId)) return
    const result = await run({ type: 'link/move', id: linkId, categoryId: targetCategoryId, beforeId: null }, '移动链接失败')
    return result
  }, [categories, links, run])

  /** targetId 为 null 表示移动到该分类末尾（用于拖到分区空白处 / 添加链接卡上） */
  const reorderLink = useCallback(async (sourceId: string, targetId: string | null, categoryId: string) => {
    if (!sourceId || sourceId === targetId) return
    const result = await run({ type: 'link/move', id: sourceId, categoryId, beforeId: targetId }, '排序失败')
    if (!result) return
    setJustDroppedLinkId(sourceId)
    window.setTimeout(() => setJustDroppedLinkId(null), 400)
  }, [run])

  const startAddForCategory = useCallback((categoryId: string, initialUrl = '') => {
    setEditingLinkId(null)
    setPendingAddUrl(initialUrl)
    setAddingCategoryId(categoryId)
    if (!settings.focusMode) scrollToSection(categoryId, 'center')
  }, [scrollToSection, settings.focusMode])

  const startAddForActive = useCallback(() => {
    if (!activeCategory) return
    startAddForCategory(activeCategory.id)
  }, [activeCategory, startAddForCategory])

  /* ── 搜索 / 命令面板 ──────────────────────────────── */
  const handleWebSearch = useCallback((keyword: string, bang?: string) => {
    const url = getSearchUrl(settings.searchEngine, keyword, engines, bang)
    window.open(url, '_blank', 'noopener,noreferrer')
  }, [engines, settings.searchEngine])

  const handleTagClick = useCallback((tag: string) => {
    // 点标签只做筛选：如果焦点还在搜索框（如键盘激活标签），先移出焦点，面板就不会被展开盖住结果
    const active = document.activeElement
    if (active instanceof HTMLElement && active.closest('.search-box')) active.blur()
    setSearchText(`tag:${tag}`)
  }, [])

  const handleSaveUrl = useCallback((url: string) => {
    if (!activeCategory) return
    startAddForCategory(activeCategory.id, url)
  }, [activeCategory, startAddForCategory])

  const toggleFocusMode = useCallback(() => {
    updateSettings({ focusMode: !settings.focusMode })
  }, [settings.focusMode, updateSettings])

  const toggleTheme = useCallback(() => {
    const resolved = settings.theme === 'system'
      ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : settings.theme
    updateSettings({ theme: resolved === 'dark' ? 'light' : 'dark' })
  }, [settings.theme, updateSettings])

  /* ── 背景 / 设置 ──────────────────────────────────── */
  const handleSelectColor = useCallback(async (color: string) => {
    await run({
      type: 'settings/update',
      patch: { background: { kind: 'color', color, opacity: 100, updatedAt: Date.now() } },
    }, '设置背景失败')
  }, [run])

  const handleRemoveBackground = useCallback(async () => {
    try {
      await removeWallpaper()
      notify('success', '已恢复默认背景')
    } catch (error) {
      console.error('C_TAB: 恢复默认背景失败', error)
      notify('error', '恢复默认背景失败')
    }
  }, [notify])

  const handleUploadBackground = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      notify('error', '请选择图片文件')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('error', '图片不能超过 5MB')
      return
    }
    const reader = new FileReader()
    reader.onload = event => {
      const dataUrl = String(event.target?.result ?? '')
      if (dataUrl) setBgEditor({ open: true, imageUrl: dataUrl })
    }
    reader.onerror = () => notify('error', '读取图片失败')
    reader.readAsDataURL(file)
  }, [notify])

  const handleEditorSave = useCallback(async (dataUrl: string, opacity: number) => {
    try {
      await saveWallpaper(dataUrl, opacity)
      setBgEditor({ open: false, imageUrl: '' })
      notify('success', '背景设置成功')
    } catch (error) {
      console.error('C_TAB: 保存背景失败', error)
      notify('error', '保存背景失败')
    }
  }, [notify])

  /* ── 书签同步 ─────────────────────────────────────── */
  const handleImportFromBookmarks = useCallback(async () => {
    setSyncingBookmarks(true)
    try {
      const granted = await ensurePermission('bookmarks')
      if (!granted) {
        notify('error', '未获得书签权限，无法导入')
        return
      }
      const dbNow = getDbSnapshot() ?? db
      if (!dbNow) return
      const result = await importFromBookmarks(dbNow)
      if (result.categories.length === 0 && result.links.length === 0) {
        notify('success', '没有发现新的书签')
        return
      }
      const ok = await confirm({
        title: '导入 Chrome 书签',
        description: (
          <div className="bookmark-import-summary">
            <p>
              将新增 <b>{result.links.length}</b> 个书签链接
              {result.categories.length > 0 ? <>、<b>{result.categories.length}</b> 个文件夹分类</> : null}。
            </p>
            {result.categories.length > 0 && (
              <p>文件夹：{result.categories.map(c => c.name).join('、')}</p>
            )}
            <p>已存在的链接和分类会自动跳过。</p>
          </div>
        ),
        confirmLabel: '导入',
        cancelLabel: '取消',
      })
      if (!ok) return
      const restored = await run({ type: 'items/restore', categories: result.categories, links: result.links }, '导入书签失败')
      if (restored) notify('success', `已导入 ${result.links.length} 个书签、${result.categories.length} 个文件夹`)
    } catch (error) {
      console.error('C_TAB: 书签导入失败', error)
      notify('error', '书签导入失败')
    } finally {
      setSyncingBookmarks(false)
    }
  }, [confirm, db, notify, run])

  const handleExportToBookmarks = useCallback(async () => {
    try {
      const granted = await ensurePermission('bookmarks')
      if (!granted) {
        notify('error', '未获得书签权限，无法导出')
        return
      }
      const dbNow = getDbSnapshot() ?? db
      if (!dbNow) return
      const { created, skipped } = await exportToBookmarks(dbNow)
      notify('success', `已导出到书签栏 “C_TAB Bookmarks”：新增 ${created} 个${skipped > 0 ? `，跳过已存在 ${skipped} 个` : ''}`)
    } catch (error) {
      console.error('C_TAB: 书签导出失败', error)
      notify('error', '书签导出失败')
    }
  }, [db, notify])

  /* ── 数据导入导出 ─────────────────────────────────── */
  const handleExportData = useCallback(async () => {
    try {
      const file = await exportAll()
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `c-tab-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      notify('success', '导出成功')
    } catch (error) {
      console.error('C_TAB: 导出失败', error)
      notify('error', '导出失败')
    }
  }, [notify])

  const handleImportFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      const validated = validateImportFile(parsed)
      setImportState({
        fileName: file.name,
        payload: validated.payload,
        wallpaperDataUrl: validated.wallpaper?.dataUrl,
        wallpaperOpacity: validated.wallpaper?.opacity,
        warnings: validated.warnings,
      })
    } catch (error) {
      console.error('C_TAB: 解析导入文件失败', error)
      notify('error', `导入失败：${error instanceof Error ? error.message : '文件格式错误'}`)
    }
  }, [notify])

  const handleConfirmImport = useCallback(async (mode: ImportMode) => {
    if (!importState) return
    setImporting(true)
    try {
      const { summary } = await importDb(
        mode,
        importState.payload,
        importState.wallpaperDataUrl,
        importState.wallpaperOpacity
      )
      setImportState(null)
      const parts = [`新增 ${summary.addedLinks} 条链接`]
      if (summary.updatedLinks > 0) parts.push(`更新 ${summary.updatedLinks} 条`)
      if (summary.skippedLinks > 0) parts.push(`跳过 ${summary.skippedLinks} 条`)
      notify('success', `导入完成：${parts.join('，')}`)
    } catch (error) {
      console.error('C_TAB: 导入失败', error)
      notify('error', `导入失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setImporting(false)
    }
  }, [importState, notify])

  /* ── 链接可达性检测 ───────────────────────────────── */
  const handleCheckLinks = useCallback(async () => {
    if (links.length === 0) {
      notify('error', '还没有可检测的链接')
      return
    }
    setCheckingLinks(true)
    setCheckProgress({ checked: 0, total: 0 })
    try {
      const records = await checkAllLinks(links, {
        onProgress: (checked, total) => setCheckProgress({ checked, total }),
      })
      setHealth(records)
      notify('success', '检测完成（24 小时内检测过的链接会跳过）')
    } catch (error) {
      console.error('C_TAB: 链接检测失败', error)
      notify('error', '链接检测失败')
    } finally {
      setCheckingLinks(false)
    }
  }, [links, notify])

  /* ── 菜单项 ───────────────────────────────────────── */
  const getLinkMenuItems = useCallback((link: SavedLink): MenuItem[] => [
    {
      key: 'dock',
      label: link.isDocked ? '取消固定' : '固定到底栏',
      icon: <Icon name="pin" />,
      onClick: () => {
        void toggleDock(link)
      },
    },
      {
        key: 'edit',
        label: '快速编辑',
        icon: <Icon name="edit" />,
        hint: 'F2',
        onClick: () => {
          setAddingCategoryId(null)
          setEditingLinkId(link.id)
        },
      },
      {
        key: 'more',
        label: '编辑全部字段…',
        icon: <Icon name="form" />,
        onClick: () => openEditLink(link),
      },
    { type: 'divider' },
    {
      key: 'delete',
      label: '删除',
      icon: <Icon name="trash" />,
      danger: true,
      onClick: () => {
        void handleDeleteLink(link)
      },
    },
  ], [handleDeleteLink, openEditLink, toggleDock])

  const getCategoryMenuItems = useCallback((category: Category): MenuItem[] => {
    if (category.isHome) return []
    return [
      {
        key: 'rename',
        label: '重命名 / 编辑',
        icon: <Icon name="edit" />,
        onClick: () => {
          setRenamingCategory(category)
          setRenameOpen(true)
        },
      },
      {
        key: 'tabgroup',
        label: '在标签组中打开',
        icon: <Icon name="apps" />,
        onClick: () => {
          void handleOpenAsTabGroup(category)
        },
      },
      { type: 'divider' },
      {
        key: 'delete',
        label: '删除',
        icon: <Icon name="trash" />,
        danger: true,
        onClick: () => confirmDeleteCategory(category),
      },
    ]
  }, [confirmDeleteCategory, handleOpenAsTabGroup])

  /* ── 分区操作集合 ─────────────────────────────────── */
  const sectionOps: SectionOps = useMemo(() => ({
    openInNewTab: settings.openInNewTab,
    health,
    getLinkMenuItems,
    onOpenLink: recordUse,
    onTagClick: handleTagClick,
    onStartEdit: link => {
      setAddingCategoryId(null)
      setEditingLinkId(link.id)
    },
    onSubmitEdit: handleInlineEdit,
    onMoreEdit: openEditLink,
    onStartAdd: categoryId => startAddForCategory(categoryId),
    onSubmitAdd: handleInlineAdd,
    onCancelForm: cancelForm,
    onDropOnLink: (sourceId, targetId, categoryId) => {
      void reorderLink(sourceId, targetId, categoryId)
    },
    onDropOnSection: (sourceId, categoryId) => {
      const source = links.find(link => link.id === sourceId)
      // 拖回本分区的空白处 / 添加链接卡：追加到该分类末尾
      if (source && source.categoryId === categoryId) {
        void reorderLink(sourceId, null, categoryId)
      } else {
        void moveLinkToCategory(sourceId, categoryId)
      }
    },
    draggingLinkId,
    onDragStartLink: (link, event: DragEvent<HTMLDivElement>) => {
      event.dataTransfer.setData('text/plain', link.id)
      event.dataTransfer.effectAllowed = 'move'
      setDraggingLinkId(link.id)
    },
    onDragEndLink: () => setDraggingLinkId(null),
  }), [
    settings.openInNewTab, health, getLinkMenuItems, recordUse, handleTagClick, handleInlineEdit,
    openEditLink, startAddForCategory, handleInlineAdd, cancelForm, reorderLink, links,
    moveLinkToCategory, draggingLinkId,
  ])

  /* ── 命令面板动作 ─────────────────────────────────── */
  const paletteActions: PaletteAction[] = useMemo(() => [
    { key: 'add-link', label: '新建链接', keywords: 'add new link 新建 添加 链接', run: startAddForActive },
    { key: 'add-category', label: '新建分类', keywords: 'category 新建 分类', run: () => setCategoryModalOpen(true) },
    { key: 'sessions', label: '打开标签页会话', keywords: 'session tabs 会话 标签页', run: () => setSessionOpen(true) },
    { key: 'settings', label: '打开设置', keywords: 'settings 设置', run: () => openSettings('appearance') },
    { key: 'trash', label: '打开回收站', keywords: 'trash recycle 回收站 恢复 删除', run: () => openSettings('data') },
    {
      key: 'toggle-focus',
      label: focusMode ? '切换到总览模式' : '切换到专注模式',
      keywords: 'focus overview 专注 总览 布局',
      run: toggleFocusMode,
    },
    { key: 'toggle-theme', label: '切换深色 / 浅色主题', keywords: 'theme dark light 主题 深色 浅色', run: toggleTheme },
    { key: 'check-links', label: '检测链接可达性', keywords: 'check health 检测 可达', run: () => { void handleCheckLinks() } },
    { key: 'export', label: '导出数据', keywords: 'export backup 导出 备份', run: () => { void handleExportData() } },
    { key: 'import', label: '导入数据', keywords: 'import 导入', run: () => importInputRef.current?.click() },
  ], [focusMode, handleCheckLinks, handleExportData, openSettings, startAddForActive, toggleFocusMode, toggleTheme])

  /* ── 网格键盘导航（方向键在卡片间移动焦点） ───────── */
  const handleContentKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    const target = event.target as HTMLElement
    if (!target.classList.contains('link-card__title')) return
    const anchors = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('a.link-card__title'))
    const index = anchors.indexOf(target as HTMLAnchorElement)
    if (index < 0) return
    event.preventDefault()
    if (event.key === 'ArrowLeft') {
      anchors[index - 1]?.focus()
      return
    }
    if (event.key === 'ArrowRight') {
      anchors[index + 1]?.focus()
      return
    }
    const direction = event.key === 'ArrowUp' ? -1 : 1
    const base = target.getBoundingClientRect()
    let best: HTMLAnchorElement | null = null
    let bestRow = Number.MAX_SAFE_INTEGER
    let bestDx = Number.MAX_SAFE_INTEGER
    for (const anchor of anchors) {
      if (anchor === target) continue
      const rect = anchor.getBoundingClientRect()
      const rowDelta = (rect.top - base.top) * direction
      if (rowDelta <= 8) continue
      const dx = Math.abs(rect.left - base.left)
      if (rowDelta < bestRow - 1 || (Math.abs(rowDelta - bestRow) <= 1 && dx < bestDx)) {
        best = anchor
        bestRow = rowDelta
        bestDx = dx
      }
    }
    best?.focus()
  }, [])

  /* ── 加载中 ───────────────────────────────────────── */
  if (!db) {
    return (
      <div className="app-layout app-loading" aria-busy="true">
        <div className="app-loading-text">正在加载 C_TAB…</div>
      </div>
    )
  }

  const background = settings.background
  const pageBg = background.kind === 'color' && background.color ? background.color : 'var(--bg)'
  const showWallpaper = background.kind === 'image' && Boolean(wallpaperUrl)

  return (
    <div
      className="app-layout"
      data-density={settings.density}
      data-wallpaper={showWallpaper ? 'true' : undefined}
      style={{ '--page-bg': pageBg, '--content-max': CONTENT_MAX[settings.contentWidth] } as CSSProperties}
    >
      {showWallpaper && (
        <>
          <div
            className="wallpaper-layer"
            style={{
              backgroundImage: `url("${wallpaperUrl}")`,
              opacity: background.opacity / 100,
              filter: background.blur > 0 ? `blur(${background.blur}px)` : undefined,
              transform: background.blur > 0 ? 'scale(1.06)' : undefined,
            }}
            aria-hidden="true"
          />
          <div
            className="wallpaper-scrim"
            style={{ backgroundColor: `rgba(0, 0, 0, ${background.dim / 100})` }}
            aria-hidden="true"
          />
        </>
      )}

      <CategoryDock
        categories={categories}
        activeCategoryId={activeCategory?.id ?? ''}
        onSelectCategory={handleSelectCategory}
        onAddCategory={() => setCategoryModalOpen(true)}
        getCategoryMenuItems={getCategoryMenuItems}
        onDropLinkToCategory={(linkId, targetCategoryId) => {
          void moveLinkToCategory(linkId, targetCategoryId)
          setDraggingLinkId(null)
        }}
      />

      <div className="app-main">
        <AppHeader
        showClock={settings.showClock}
        focusMode={focusMode}
        onToggleFocusMode={toggleFocusMode}
        onOpenSessions={() => setSessionOpen(true)}
        onOpenSettings={() => openSettings('appearance')}
      >
        <SearchBox
          searchText={searchText}
          onSearchTextChange={setSearchText}
          onWebSearch={handleWebSearch}
          onSelectEngine={engineId => updateSettings({ searchEngine: engineId })}
          engineId={settings.searchEngine}
          customEngines={engines}
          links={links}
          categories={categories}
          actions={paletteActions}
          onOpenLink={openLink}
          onOpenUrl={url => window.open(url, '_blank', 'noopener,noreferrer')}
          onSaveUrl={handleSaveUrl}
          onToggleDock={link => {
            void toggleDock(link)
          }}
        />
      </AppHeader>

        <main
          className={`app-content ${focusMode ? 'app-content--focus' : ''} ${showEmptyBoard ? 'app-content--empty' : ''}`}
          ref={contentRef}
          onKeyDown={handleContentKeyDown}
        >
          <div className="app-content__inner">
            {hasFilter && (
              <div className="filter-bar">
                <span>
                  筛选：{tagFilter ? `标签 “${tagFilter}”` : ''}{tagFilter && onlyBroken ? ' · ' : ''}
                  {onlyBroken ? '仅不可达' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchText('')
                    setOnlyBroken(false)
                  }}
                >
                  清除筛选
                </button>
              </div>
            )}

            {recent.length > 0 && (
              <section className="link-section link-section--recent" aria-label="最近使用">
                <div className="link-section-header">
                  <div className="link-section-toggle link-section-toggle--static">
                    <Icon name="history" className="link-section-chevron" />
                    <span className="link-section-title">最近使用</span>
                  </div>
                </div>
                <div className="links-grid">
                  {recent.map(link => (
                    editingLinkId === link.id ? (
                      <InlineLinkForm
                        key={link.id}
                        mode="edit"
                        initialTitle={link.title}
                        initialUrl={link.url}
                        onSubmit={values => handleInlineEdit(link, values)}
                        onCancel={cancelForm}
                        onMore={() => openEditLink(link)}
                      />
                    ) : (
                      <div key={link.id} className="link-cell">
                        <LinkCard
                          link={link}
                          menuItems={getLinkMenuItems(link)}
                          openInNewTab={settings.openInNewTab}
                          health={health[link.url]?.status ?? 'unknown'}
                          titleTabIndex={rovingKey === `recent:${link.id}` ? 0 : -1}
                          onTitleFocus={() => setRovingKey(`recent:${link.id}`)}
                          onOpen={recordUse}
                          onTagClick={handleTagClick}
                          onDoubleClick={item => {
                            setAddingCategoryId(null)
                            setEditingLinkId(item.id)
                          }}
                        />
                      </div>
                    )
                  ))}
                </div>
              </section>
            )}

            {visibleCategories.map(category => (
              <LinkSection
                key={category.id}
                category={category}
                links={sectionLinks[category.id] ?? []}
                ops={sectionOps}
                editingLinkId={editingLinkId}
                addingCategoryId={addingCategoryId}
                initialAddUrl={pendingAddUrl}
                justDroppedLinkId={justDroppedLinkId}
                showHotkeys={altHeld && category.id === activeCategory?.id}
                hideHeader={focusMode}
                rovingLinkId={mainRovingId}
                onTitleFocus={linkId => setRovingKey(`main:${linkId}`)}
                headerMenuItems={getCategoryMenuItems(category)}
                onToggleCollapse={handleToggleCollapse}
                sectionRef={element => {
                  sectionRefs.current[category.id] = element
                }}
              />
            ))}

            {showNoMatch && <div className="empty-state">没有符合筛选条件的链接。</div>}

            {showEmptyBoard && (
              <EmptyBoard
                title={focusMode && activeCategory ? `“${activeCategory.name}”还没有链接` : '还没有任何链接'}
                description="把常用网站收进来，以后每次打开新标签页都能一键直达。"
                primaryLabel="添加第一个链接"
                onPrimary={startAddForActive}
                secondaryLabel="从 Chrome 书签导入"
                onSecondary={() => { void handleImportFromBookmarks() }}
                busy={syncingBookmarks}
                tip="也可以在任意网页右键选择“保存到 C_TAB”，或按 Alt+Shift+D 收藏当前页。"
              />
            )}
          </div>
        </main>

        {dockedLinks.length > 0 && (
        <footer className="app-footer">
          <DockBar
            links={dockedLinks}
            openInNewTab={settings.openInNewTab}
            getMenuItems={getLinkMenuItems}
            onOpen={recordUse}
          />
        </footer>
        )}
      </div>

      {/* ── 添加分类 ── */}
      <Dialog
        open={isCategoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="添加分类"
        subtitle="分类会同时出现在左侧轨道与内容分区。"
        width={520}
        footer={
          <>
            <span className="ui-spacer" />
            <Button onClick={() => setCategoryModalOpen(false)}>取消</Button>
            <Button variant="primary" type="submit" form="category-create-form">
              保存
            </Button>
          </>
        }
      >
        <CategoryForm
          formId="category-create-form"
          autoFocus
          onSubmit={values => {
            void handleAddCategory(values)
          }}
        />
      </Dialog>

      {/* ── 编辑分类 ── */}
      <Dialog
        open={isRenameOpen}
        onClose={() => {
          setRenameOpen(false)
          setRenamingCategory(null)
        }}
        title="编辑分类"
        subtitle={renamingCategory ? `正在编辑“${renamingCategory.name}”` : undefined}
        width={520}
        footer={
          <>
            <span className="ui-spacer" />
            <Button
              onClick={() => {
                setRenameOpen(false)
                setRenamingCategory(null)
              }}
            >
              取消
            </Button>
            <Button variant="primary" type="submit" form="category-edit-form">
              保存
            </Button>
          </>
        }
      >
        <CategoryForm
          key={renamingCategory?.id ?? 'rename'}
          formId="category-edit-form"
          initialValues={
            renamingCategory
              ? { name: renamingCategory.name, icon: renamingCategory.icon, color: renamingCategory.color }
              : undefined
          }
          onSubmit={values => {
            void handleRenameCategory(values)
          }}
        />
      </Dialog>

      {/* ── 编辑链接（完整字段） ── */}
      <Dialog
        open={isEditOpen}
        onClose={() => {
          setEditOpen(false)
          setEditingLink(null)
        }}
        title="编辑链接"
        width={480}
        footer={
          <>
            <span className="ui-spacer" />
            <Button
              onClick={() => {
                setEditOpen(false)
                setEditingLink(null)
              }}
            >
              取消
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                void handleSaveEditedLink()
              }}
            >
              保存
            </Button>
          </>
        }
      >
        <div className="edit-link-form">
          <Field label="标题" htmlFor="edit-link-title">
            <Input
              id="edit-link-title"
              value={editTitle}
              maxLength={50}
              onChange={event => setEditTitle(event.target.value)}
            />
          </Field>

          <Field label="链接地址" htmlFor="edit-link-url">
            <Input
              id="edit-link-url"
              value={editUrl}
              onChange={event => setEditUrl(event.target.value)}
            />
          </Field>

          <Field label="分类" htmlFor="edit-link-category">
            <Select
              id="edit-link-category"
              className="edit-link-select"
              value={editCategory}
              onChange={setEditCategory}
              placeholder="选择分类"
              options={categories.map(category => ({ label: category.name, value: category.id }))}
            />
          </Field>

          <Field label="备注（可选）" htmlFor="edit-link-description">
            <Textarea
              id="edit-link-description"
              placeholder="备注（可选）"
              value={editDescription}
              maxLength={200}
              rows={2}
              onChange={event => setEditDescription(event.target.value)}
            />
          </Field>

          <div className="ui-field">
            <span className="ui-field__label">标签（回车添加）</span>
            <TagInput tags={editTags} onChange={setEditTags} />
          </div>

          {editingLink && (
            <div className="edit-link-meta">
              使用 {editingLink.uses ?? 0} 次
              {editingLink.lastUsedAt
                ? ` · 最近使用 ${new Date(editingLink.lastUsedAt).toLocaleString('zh-CN')}`
                : ''}
            </div>
          )}
        </div>
      </Dialog>

      {/* ── 设置 ── */}
      {isSettingsOpen && (
        <Suspense fallback={null}>
          <SettingsDrawer
            open={isSettingsOpen}
            activeTab={settingsTab}
            onTabChange={setSettingsTab}
            onClose={() => setSettingsOpen(false)}
            wallpaperUrl={background.kind === 'image' ? wallpaperUrl : ''}
            health={{
              brokenCount,
              checking: checkingLinks,
              checked: checkProgress.checked,
              total: checkProgress.total,
              onlyBroken,
              onToggleOnlyBroken: setOnlyBroken,
              onCheck: () => { void handleCheckLinks() },
            }}
            syncingBookmarks={syncingBookmarks}
            onImportBookmarks={() => { void handleImportFromBookmarks() }}
            onExportBookmarks={() => { void handleExportToBookmarks() }}
            onExportData={() => { void handleExportData() }}
            onPickImportFile={() => importInputRef.current?.click()}
            onUploadBackground={handleUploadBackground}
            onSelectColor={color => { void handleSelectColor(color) }}
            onRemoveBackground={() => { void handleRemoveBackground() }}
            onOpenSessions={() => {
              setSettingsOpen(false)
              setSessionOpen(true)
            }}
            notify={notify}
          />
        </Suspense>
      )}

      {/* ── 背景图编辑器 ── */}
      {bgEditor.open && (
        <Suspense fallback={null}>
          <BackgroundEditor
            open={bgEditor.open}
            imageUrl={bgEditor.imageUrl}
            opacity={background.opacity}
            onSave={(dataUrl, opacity) => { void handleEditorSave(dataUrl, opacity) }}
            onCancel={() => setBgEditor({ open: false, imageUrl: '' })}
          />
        </Suspense>
      )}

      {/* ── 标签页会话 ── */}
      {isSessionOpen && (
        <Suspense fallback={null}>
          <SessionManager open={isSessionOpen} onClose={() => setSessionOpen(false)} />
        </Suspense>
      )}

      {/* ── 导入预览 ── */}
      {importState && (
        <Suspense fallback={null}>
          <ImportDialog
            open
            fileName={importState.fileName}
            payload={importState.payload}
            hasWallpaper={Boolean(importState.wallpaperDataUrl)}
            warnings={importState.warnings}
            db={db}
            busy={importing}
            onCancel={() => {
              if (!importing) setImportState(null)
            }}
            onConfirm={mode => { void handleConfirmImport(mode) }}
          />
        </Suspense>
      )}

      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={event => { void handleImportFileChange(event) }}
      />

    </div>
  )
}

function App() {
  return (
    <FeedbackProvider>
      <ErrorBoundary>
        <AppInner />
      </ErrorBoundary>
    </FeedbackProvider>
  )
}

export default App
