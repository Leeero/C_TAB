/*
 * 搜索框 / 命令面板
 * - 直接回车：用当前引擎搜索网页（输入看起来像网址时直接打开）
 * - ↑/↓ 或 Tab 选中条目后回车：执行该条目（打开本地链接 / 执行操作）
 * - ⌘/Ctrl+Enter：后台打开链接；Shift+Tab：切换搜索引擎；Esc：收起
 * - `!g` `!b` `!bd` `!gh` `!yt` 前缀临时切换搜索引擎；`tag:xxx` 按标签过滤
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FC, KeyboardEvent, ReactNode } from 'react'
import { Icon, Input, Kbd, PopoverMenu } from '../../ui'
import type { MenuItem } from '../../ui'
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
        segment.match ? <mark key={index}>{segment.text}</mark> : <span key={index}>{segment.text}</span>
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
}) => {
  const [focused, setFocused] = useState(false)
  const [openedExplicitly, setOpenedExplicitly] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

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
    const handler = (event: globalThis.MouseEvent) => {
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

  const groups = useMemo(() => {
    const out: Array<{ name: string; items: Array<{ item: PaletteItem; index: number }> }> = []
    items.forEach((item, index) => {
      const last = out[out.length - 1]
      if (last && last.name === item.group) last.items.push({ item, index })
      else out.push({ name: item.group, items: [{ item, index }] })
    })
    return out
  }, [items])

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')
  const modLabel = isMac ? '⌘' : 'Ctrl'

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

  const engineMenuItems: MenuItem[] = allEngines.map(item => ({
    key: item.id,
    label: item.name,
    icon: <Icon name="search" size={14} />,
    hint: item.id === engineId ? '当前' : undefined,
    onClick: () => {
      onSelectEngine(item.id)
      inputRef.current?.focus()
    },
  }))

  const renderItem = (item: PaletteItem): ReactNode => {
    switch (item.kind) {
      case 'link': {
        const { link } = item
        return (
          <>
            <span className="palette__favicon">
              <img
                src={faviconUrlFor(link.url, 32)}
                alt=""
                onError={event => {
                  event.currentTarget.style.visibility = 'hidden'
                }}
              />
            </span>
            <span className="palette__row-main">
              <span className="palette__row-title">
                <Highlight text={link.title} query={parsed.text} />
              </span>
              <span className="palette__row-sub">
                <Highlight text={link.url} query={parsed.text} />
              </span>
            </span>
            {categoryNames.get(link.categoryId) && (
              <span className="ui-tag">{categoryNames.get(link.categoryId)}</span>
            )}
          </>
        )
      }
      case 'web':
        return (
          <>
            <span className="palette__icon">
              <Icon name="search" size={15} />
            </span>
            <span className="palette__row-main">
              <span className="palette__row-title">
                用 {item.engine.name} 搜索 “{item.keyword}”
              </span>
              <span className="palette__row-sub">回车直接用默认引擎搜索</span>
            </span>
          </>
        )
      case 'open-url':
        return (
          <>
            <span className="palette__icon">
              <Icon name="external" size={15} />
            </span>
            <span className="palette__row-main">
              <span className="palette__row-title">打开 {item.url}</span>
            </span>
          </>
        )
      case 'save-url':
        return (
          <>
            <span className="palette__icon">
              <Icon name="plus" size={15} />
            </span>
            <span className="palette__row-main">
              <span className="palette__row-title">保存到 C_TAB：{item.url}</span>
            </span>
          </>
        )
      case 'action':
        return (
          <>
            <span className="palette__icon">{item.action.icon ?? <Icon name="bolt" size={15} />}</span>
            <span className="palette__row-main">
              <span className="palette__row-title">{item.action.label}</span>
            </span>
          </>
        )
    }
  }

  return (
    <div className="search-container">
      <div
        className={`search-box ${focused ? 'search-box--focused' : ''}`}
        ref={wrapperRef}
        onBlur={event => {
          const next = event.relatedTarget as HTMLElement | null
          // 焦点移到搜索引擎浮层时不收起；离开搜索区域（Tab 到页面其他控件）才收起
          if (next && (wrapperRef.current?.contains(next) || next.closest('.ui-popover'))) return
          setFocused(false)
          setOpenedExplicitly(false)
          setActiveIndex(-1)
        }}
      >
        <Input
          ref={inputRef}
          className="search-input"
          icon={<span className="engine-badge">{engine.name.slice(0, 1)}</span>}
          suffix={
            <span className="search-suffix">
              {searchText && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="清空搜索"
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => {
                    onSearchTextChange('')
                    inputRef.current?.focus()
                  }}
                >
                  <Icon name="x" size={12} />
                </button>
              )}
              <PopoverMenu trigger="click" items={engineMenuItems} label="搜索引擎">
                <button
                  type="button"
                  className="search-engine-tag"
                  onMouseDown={event => event.preventDefault()}
                  aria-label={`当前搜索引擎 ${engine.name}，点击切换`}
                  title="点击切换搜索引擎（Shift+Tab 轮换，或输入 !g / !b / !bd / !gh / !yt）"
                >
                  {engine.name}
                  <Icon name="chevron-down" size={12} />
                </button>
              </PopoverMenu>
              <Kbd>{isMac ? '⌘K' : 'Ctrl K'}</Kbd>
            </span>
          }
          placeholder="搜索网页，或输入关键词查找本地链接"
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
          autoFocus
          aria-label="搜索"
          role="combobox"
          aria-expanded={show}
          aria-controls="palette-list"
          aria-autocomplete="list"
          aria-activedescendant={show && activeIndex >= 0 ? `palette-opt-${activeIndex}` : undefined}
        />

        {show && (
          <div className="palette" id="palette-list" role="listbox" aria-label="搜索建议">
            <div className="palette__list">
            {items.length === 0 ? (
              <div className="palette__empty">
                <Icon name="search" size={15} />
                没有匹配项
              </div>
            ) : (
              groups.map(group => (
                <div key={group.name} className="palette__group-wrap" role="group" aria-label={group.name}>
                  <div className="palette__group" aria-hidden="true">
                    {group.name}
                  </div>
                  {group.items.map(({ item, index }) => (
                    <div key={item.key} className="palette__row-wrap">
                      <div
                        id={`palette-opt-${index}`}
                        role="option"
                        aria-selected={index === activeIndex}
                        className={`palette__row ${index === activeIndex ? 'is-active' : ''}`.trim()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => activate(item)}
                      >
                        {renderItem(item)}
                        <Kbd>↵</Kbd>
                      </div>
                      {item.kind === 'link' && onToggleDock && (
                        <button
                          type="button"
                          className={`palette__dock ${item.link.isDocked ? 'is-active' : ''}`.trim()}
                          title={item.link.isDocked ? '取消固定' : '固定到底栏'}
                          aria-label={item.link.isDocked ? `取消固定 ${item.link.title}` : `固定 ${item.link.title} 到底栏`}
                          onClick={() => onToggleDock(item.link)}
                        >
                          <Icon name="pin" size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))
            )}
            </div>
            <div className="palette__foot">
              <span className="palette__hint">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> 选择
              </span>
              <span className="palette__hint">
                <Kbd>↵</Kbd> 打开
              </span>
              <span className="palette__hint">
                <Kbd>{modLabel}</Kbd>
                <Kbd>↵</Kbd> 后台打开
              </span>
              <span className="palette__hint">
                <Kbd>⇥</Kbd> 换引擎
              </span>
              <span className="ui-spacer" />
              <span className="palette__hint">
                <Kbd>esc</Kbd> 关闭
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default SearchBox
