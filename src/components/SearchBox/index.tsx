/*
 * 搜索框 / 命令面板
 * - 直接回车：用当前引擎搜索网页（输入看起来像网址时直接打开）
 * - ↑/↓ 或 Tab 选中条目后回车：执行该条目（打开本地链接 / 执行操作）
 * - ⌘/Ctrl+Enter：后台打开链接；Shift+Tab：切换搜索引擎；Esc：收起
 * - `!g` `!b` `!bd` `!gh` `!yt` 前缀临时切换搜索引擎；`tag:xxx` 按标签过滤
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FC, KeyboardEvent, ReactNode } from 'react'
import { Dropdown, Input } from 'antd'
import type { InputRef } from 'antd'
import {
  BaiduOutlined,
  GlobalOutlined,
  GoogleOutlined,
  LinkOutlined,
  PlusOutlined,
  SearchOutlined,
  StarFilled,
  StarOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import type { Category, SavedLink, SearchEngine } from '../../types'
import { builtinSearchEngines, resolveEngineForQuery } from '../../config/searchEngines'
import { looksLikeUrl, matchLinks, parseQuery, recentLinks, splitHighlight } from '../../utils/search'
import { faviconUrlFor } from '../../utils/favicon'
import { normalizeUrl } from '../../shared/db/schema'
import './index.css'

export interface PaletteAction {
  key: string
  label: string
  keywords?: string
  icon?: ReactNode
  run: () => void
}

interface SearchBoxProps {
  searchText: string
  onSearchTextChange: (value: string) => void
  onWebSearch: (keyword: string, bang?: string) => void
  onSelectEngine: (engineId: string) => void
  engineId: string
  customEngines: SearchEngine[]
  links: SavedLink[]
  categories?: Category[]
  actions?: PaletteAction[]
  onOpenLink: (link: SavedLink, options?: { background?: boolean }) => void
  onOpenUrl?: (url: string) => void
  onSaveUrl?: (url: string) => void
  onToggleDock?: (link: SavedLink) => void
  /** 每次变化都会聚焦输入框并展开面板（用于点击标签等外部触发） */
  focusSignal?: number
}

type PaletteItem =
  | { kind: 'link'; key: string; group: string; link: SavedLink }
  | { kind: 'web'; key: string; group: string; keyword: string; engine: SearchEngine }
  | { kind: 'open-url'; key: string; group: string; url: string }
  | { kind: 'save-url'; key: string; group: string; url: string }
  | { kind: 'action'; key: string; group: string; action: PaletteAction }

const Highlight: FC<{ text: string; query: string }> = ({ text, query }) => {
  const segments = splitHighlight(text, query)
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? <mark key={index} className="search-highlight">{segment.text}</mark> : <span key={index}>{segment.text}</span>
      )}
    </>
  )
}

const SearchBox: FC<SearchBoxProps> = ({
  searchText,
  onSearchTextChange,
  onWebSearch,
  onSelectEngine,
  engineId,
  customEngines,
  links,
  categories,
  actions = [],
  onOpenLink,
  onOpenUrl,
  onSaveUrl,
  onToggleDock,
  focusSignal = 0,
}) => {
  const [focused, setFocused] = useState(false)
  const [openedExplicitly, setOpenedExplicitly] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<InputRef>(null)

  const parsed = useMemo(() => parseQuery(searchText), [searchText])
  const hasQuery = parsed.raw.length > 0
  const allEngines = useMemo(() => [...builtinSearchEngines, ...customEngines], [customEngines])
  const engine = resolveEngineForQuery(engineId, customEngines, parsed.bang)
  const categoryNames = useMemo(() => {
    const map = new Map<string, string>()
    for (const category of categories ?? []) map.set(category.id, category.name)
    return map
  }, [categories])

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = []
    if (!hasQuery) {
      for (const link of recentLinks(links, 6)) {
        list.push({ kind: 'link', key: `recent:${link.id}`, group: '最近使用', link })
      }
      for (const action of actions) list.push({ kind: 'action', key: `action:${action.key}`, group: '操作', action })
      return list
    }

    const url = looksLikeUrl(parsed.text) ? normalizeUrl(parsed.text) : null
    if (url) {
      list.push({ kind: 'open-url', key: `open:${url}`, group: '链接', url })
      if (onSaveUrl) list.push({ kind: 'save-url', key: `save:${url}`, group: '链接', url })
    }
    for (const { link } of matchLinks(links, searchText, 8)) {
      list.push({ kind: 'link', key: `link:${link.id}`, group: parsed.tag ? `标签：${parsed.tag}` : '匹配链接', link })
    }
    if (parsed.text) {
      list.push({ kind: 'web', key: 'web', group: '搜索网页', keyword: parsed.text, engine })
    }
    const q = parsed.text.toLowerCase()
    for (const action of actions) {
      const haystack = `${action.label} ${action.keywords ?? ''}`.toLowerCase()
      if (!q || haystack.includes(q)) {
        list.push({ kind: 'action', key: `action:${action.key}`, group: '操作', action })
      }
    }
    return list
  }, [hasQuery, links, actions, parsed, searchText, engine, onSaveUrl])

  const show = focused && !dismissed && (hasQuery || openedExplicitly)

  useEffect(() => {
    setActiveIndex(-1)
  }, [searchText])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (activeIndex >= items.length) setActiveIndex(items.length > 0 ? 0 : -1)
  }, [items, activeIndex])

  const close = useCallback(() => {
    setOpenedExplicitly(false)
    setDismissed(true)
    setActiveIndex(-1)
  }, [])

  const openPalette = useCallback(() => {
    inputRef.current?.focus()
    setFocused(true)
    setDismissed(false)
    setOpenedExplicitly(true)
  }, [])

  useEffect(() => {
    if (focusSignal > 0) openPalette()
  }, [focusSignal, openPalette])

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setFocused(false)
        setOpenedExplicitly(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    const handler = (event: globalThis.KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        openPalette()
        return
      }
      if (event.key === '/' && !mod && !event.altKey) {
        const target = event.target as HTMLElement | null
        if (target && (
          target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' || target.isContentEditable
        )) return
        event.preventDefault()
        openPalette()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [openPalette])

  const openUrl = useCallback((url: string) => {
    if (onOpenUrl) onOpenUrl(url)
    else window.open(url, '_blank', 'noopener,noreferrer')
  }, [onOpenUrl])

  const activate = useCallback((item: PaletteItem | null, options?: { background?: boolean }) => {
    if (!item) {
      if (!parsed.text) return
      const url = looksLikeUrl(parsed.text) ? normalizeUrl(parsed.text) : null
      if (url) openUrl(url)
      else onWebSearch(parsed.text, parsed.bang)
      close()
      return
    }
    switch (item.kind) {
      case 'link':
        onOpenLink(item.link, options)
        break
      case 'web':
        onWebSearch(item.keyword, parsed.bang)
        break
      case 'open-url':
        openUrl(item.url)
        break
      case 'save-url':
        onSaveUrl?.(item.url)
        break
      case 'action':
        item.action.run()
        break
    }
    close()
  }, [close, onOpenLink, onSaveUrl, onWebSearch, openUrl, parsed])

  const cycleEngine = useCallback(() => {
    if (allEngines.length === 0) return
    const index = allEngines.findIndex(item => item.id === engineId)
    const next = allEngines[(index + 1) % allEngines.length]
    onSelectEngine(next.id)
  }, [allEngines, engineId, onSelectEngine])

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // 中文输入法组词阶段按 Enter 是在确认候选词，不能触发搜索
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    const mod = event.metaKey || event.ctrlKey

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (items.length === 0) return
      setDismissed(false)
      setActiveIndex(index => (index + 1) % items.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (items.length === 0) return
      setDismissed(false)
      setActiveIndex(index => (index <= 0 ? items.length - 1 : index - 1))
    } else if (event.key === 'Tab' && !event.shiftKey) {
      if (items.length === 0) return
      event.preventDefault()
      setDismissed(false)
      setActiveIndex(index => (index < 0 ? 0 : index))
    } else if (event.key === 'Tab' && event.shiftKey) {
      event.preventDefault()
      cycleEngine()
    } else if (event.key === 'Escape') {
      close()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      activate(activeIndex >= 0 ? items[activeIndex] ?? null : null, { background: mod })
    }
  }

  const engineIconMap: Record<string, ReactNode> = {
    google: <GoogleOutlined />,
    baidu: <BaiduOutlined />,
    bing: <img src={chrome.runtime.getURL('icons/bing.svg')} alt="" className="search-engine-img" />,
  }
  const engineIcon = engineIconMap[engine.id] ?? <SearchOutlined />

  const renderItem = (item: PaletteItem): ReactNode => {
    switch (item.kind) {
      case 'link': {
        const { link } = item
        return (
          <>
            <span className="suggestion-icon">
              <img
                src={faviconUrlFor(link.url, 32)}
                alt=""
                onError={event => {
                  event.currentTarget.style.visibility = 'hidden'
                }}
              />
            </span>
            <span className="suggestion-info">
              <span className="suggestion-title"><Highlight text={link.title} query={parsed.text} /></span>
              <span className="suggestion-url"><Highlight text={link.url} query={parsed.text} /></span>
            </span>
            {categoryNames.get(link.categoryId) && (
              <span className="suggestion-category">{categoryNames.get(link.categoryId)}</span>
            )}
            {onToggleDock && (
              <button
                type="button"
                className="suggestion-dock-btn"
                title={link.isDocked ? '取消固定' : '固定到底栏'}
                aria-label={link.isDocked ? `取消固定 ${link.title}` : `固定 ${link.title} 到底栏`}
                onClick={event => {
                  event.stopPropagation()
                  onToggleDock(link)
                }}
              >
                {link.isDocked ? <StarFilled /> : <StarOutlined />}
              </button>
            )}
          </>
        )
      }
      case 'web':
        return (
          <>
            <span className="suggestion-icon suggestion-icon--plain"><SearchOutlined /></span>
            <span className="suggestion-info">
              <span className="suggestion-title">用 {item.engine.name} 搜索 “{item.keyword}”</span>
            </span>
          </>
        )
      case 'open-url':
        return (
          <>
            <span className="suggestion-icon suggestion-icon--plain"><GlobalOutlined /></span>
            <span className="suggestion-info">
              <span className="suggestion-title">打开 {item.url}</span>
            </span>
          </>
        )
      case 'save-url':
        return (
          <>
            <span className="suggestion-icon suggestion-icon--plain"><PlusOutlined /></span>
            <span className="suggestion-info">
              <span className="suggestion-title">保存到 C_TAB：{item.url}</span>
            </span>
          </>
        )
      case 'action':
        return (
          <>
            <span className="suggestion-icon suggestion-icon--plain">{item.action.icon ?? <ThunderboltOutlined />}</span>
            <span className="suggestion-info">
              <span className="suggestion-title">{item.action.label}</span>
            </span>
          </>
        )
    }
  }

  return (
    <div className="search-container">
      <div className={`search-box ${focused ? 'search-box--focused' : ''}`} ref={wrapperRef}>
        <Input
          ref={inputRef}
          className="search-input"
          prefix={<span className="search-engine-icon">{engineIcon}</span>}
          suffix={
            <Dropdown
              menu={{
                items: allEngines.map(item => ({ key: item.id, label: item.name })),
                selectedKeys: [engineId],
                onClick: ({ key }) => {
                  onSelectEngine(key)
                  inputRef.current?.focus()
                },
              }}
              trigger={['click']}
              placement="bottomRight"
            >
              <button
                type="button"
                className="search-engine-tag"
                onMouseDown={event => event.preventDefault()}
                aria-label={`当前搜索引擎 ${engine.name}，点击切换`}
                title="点击切换搜索引擎（Shift+Tab 轮换，或输入 !g / !b / !bd / !gh / !yt）"
              >
                {engine.name}
              </button>
            </Dropdown>
          }
          placeholder="搜索网页，或输入关键词查找本地链接（⌘K / /）"
          value={searchText}
          onChange={event => {
            onSearchTextChange(event.target.value)
            setFocused(true)
            setDismissed(false)
          }}
          onClick={() => {
            setDismissed(false)
            setOpenedExplicitly(true)
          }}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          allowClear
          autoFocus
          aria-label="搜索"
        />

        {show && (
          <div className="search-suggestions" role="listbox" aria-label="搜索建议">
            {items.length === 0 ? (
              <div className="search-group-header"><LinkOutlined /> 没有匹配项</div>
            ) : (
              items.map((item, index) => (
                <Fragment key={item.key}>
                  {(index === 0 || items[index - 1].group !== item.group) && (
                    <div className="search-group-header" role="presentation">{item.group}</div>
                  )}
                  <div
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`search-suggestion-item ${index === activeIndex ? 'active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => activate(item)}
                  >
                    {renderItem(item)}
                  </div>
                </Fragment>
              ))
            )}
            <div className="search-suggestions-footer">
              ↑↓ 选择 · Enter 打开 · ⌘/Ctrl+Enter 后台打开 · Shift+Tab 换引擎 · Esc 关闭
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default SearchBox
