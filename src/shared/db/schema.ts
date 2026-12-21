import { DEFAULT_ACCENT } from '../../utils/theme'
import type {
  BackgroundSettings,
  ContentWidth,
  UiScale,
  Category,
  DbV3,
  Density,
  SavedLink,
  SearchEngine,
  Settings,
  TabSession,
  TabSessionTab,
  ThemeMode,
  TrashEntry,
} from '../../types'

export const SCHEMA_VERSION = 3 as const
export const DB_KEY = 'ctab:db'
export const SESSION_PENDING_KEY = 'ctab_pending_save'
export const HEALTH_KEY = 'ctab_link_health'
export const LAST_CATEGORY_KEY = 'ctab_last_category'
export const TRASH_TTL = 30 * 24 * 60 * 60 * 1000
export const MAX_TRASH_ENTRIES = 300

/* 强调色默认值只在 utils/theme 里定义一次，避免两处漂移 */
export { DEFAULT_ACCENT } from '../../utils/theme'

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

export const createHomeCategory = (): Category => ({
  id: 'home',
  name: '首页',
  icon: 'HomeOutlined',
  isHome: true,
  order: 0,
})

export const DEFAULT_SETTINGS: Settings = {
  searchEngine: 'google',
  openInNewTab: true,
  background: { kind: 'color', color: '', opacity: 100, dim: 20, blur: 0, updatedAt: 0 },
  theme: 'system',
  accent: DEFAULT_ACCENT,
  density: 'standard',
  contentWidth: 'full',
  uiScale: 'md',
  focusMode: false,
  showClock: false,
}

export const createEmptyDb = (): DbV3 => ({
  schemaVersion: SCHEMA_VERSION,
  rev: 0,
  categories: [createHomeCategory()],
  links: [],
  sessions: [],
  engines: [],
  settings: {
    ...DEFAULT_SETTINGS,
    background: { ...DEFAULT_SETTINGS.background },
  },
  trash: [],
})

export function genId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
  } catch {
    // fall through
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * 规范化用户输入的链接：
 * - 无协议时补 https://
 * - 只接受 http / https
 */
export function normalizeUrl(input: string): string | null {
  let value = input.trim()
  if (!value) return null
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) value = `https://${value}`
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function urlKey(url: string): string {
  return normalizeUrl(url) ?? url.trim()
}

export function titleFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '') || url
  } catch {
    return url
  }
}

/** 历史版本把 favicon 存成了 Google s2 的远程地址，这里统一丢弃 */
export function isLegacyRemoteFavicon(icon: string): boolean {
  return /^https?:\/\/(www\.)?google\.com\/s2\/favicons/i.test(icon)
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 清洗单条链接（不做分类回退，分类回退由调用方处理） */
export function sanitizeLink(raw: unknown): SavedLink | null {
  if (!isRecord(raw)) return null
  const url = normalizeUrl(typeof raw.url === 'string' ? raw.url : '')
  if (!url) return null
  const rawIcon = typeof raw.icon === 'string' ? raw.icon.trim() : ''
  const tags = Array.isArray(raw.tags)
    ? Array.from(new Set(
      raw.tags
        .filter((tag): tag is string => typeof tag === 'string')
        .map(tag => tag.trim())
        .filter(Boolean)
    )).slice(0, 20)
    : []
  const description = typeof raw.description === 'string' && raw.description.trim()
    ? raw.description.trim()
    : undefined
  const uses = finiteNumber(raw.uses)
  const lastUsedAt = finiteNumber(raw.lastUsedAt)
  const order = finiteNumber(raw.order)

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : genId(),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : titleFromUrl(url),
    url,
    categoryId: typeof raw.categoryId === 'string' && raw.categoryId ? raw.categoryId : 'home',
    timestamp: finiteNumber(raw.timestamp) ?? Date.now(),
    isDocked: Boolean(raw.isDocked),
    icon: rawIcon && !isLegacyRemoteFavicon(rawIcon) ? rawIcon : undefined,
    order: order === null ? undefined : order,
    description,
    tags: tags.length > 0 ? tags : undefined,
    uses: uses !== null && uses > 0 ? Math.floor(uses) : undefined,
    lastUsedAt: lastUsedAt ?? undefined,
  }
}

function sanitizeCategory(raw: unknown): Category | null {
  if (!isRecord(raw)) return null
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : ''
  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  if (!id || !name) return null
  const rawColor = typeof raw.color === 'string' ? raw.color.trim() : ''
  const order = finiteNumber(raw.order)
  return {
    id,
    name,
    icon: typeof raw.icon === 'string' && raw.icon ? raw.icon : 'FolderOutlined',
    isHome: id === 'home',
    color: HEX_RE.test(rawColor) ? rawColor : undefined,
    order: order ?? undefined,
    collapsed: Boolean(raw.collapsed),
  }
}

function normalizeBackground(raw: unknown): BackgroundSettings {
  const source = isRecord(raw) ? raw : {}
  const rawColor = typeof source.color === 'string' ? source.color.trim() : ''
  const opacity = finiteNumber(source.opacity)
  const dim = finiteNumber(source.dim)
  const blur = finiteNumber(source.blur)
  return {
    kind: source.kind === 'image' ? 'image' : 'color',
    color: HEX_RE.test(rawColor) ? rawColor : '',
    opacity: opacity === null ? 100 : clamp(Math.round(opacity), 0, 100),
    dim: dim === null ? DEFAULT_SETTINGS.background.dim : clamp(Math.round(dim), 0, 100),
    blur: blur === null ? 0 : clamp(Math.round(blur), 0, 40),
    updatedAt: finiteNumber(source.updatedAt) ?? 0,
  }
}

export function normalizeSettings(raw: unknown): Settings {
  const source = isRecord(raw) ? raw : {}
  const theme: ThemeMode = source.theme === 'light' || source.theme === 'dark' ? source.theme : 'system'
  const density: Density =
    source.density === 'compact' || source.density === 'tile' || source.density === 'list'
      ? source.density
      : 'standard'
  const contentWidth: ContentWidth =
    source.contentWidth === 'wide' || source.contentWidth === 'narrow' ? source.contentWidth : 'full'
  const uiScale: UiScale = source.uiScale === 'sm' || source.uiScale === 'lg' ? source.uiScale : 'md'
  const rawAccent = typeof source.accent === 'string' ? source.accent.trim() : ''
  return {
    searchEngine: typeof source.searchEngine === 'string' && source.searchEngine.trim()
      ? source.searchEngine.trim()
      : DEFAULT_SETTINGS.searchEngine,
    openInNewTab: typeof source.openInNewTab === 'boolean' ? source.openInNewTab : DEFAULT_SETTINGS.openInNewTab,
    background: normalizeBackground(source.background),
    theme,
    accent: HEX_RE.test(rawAccent) ? rawAccent : DEFAULT_ACCENT,
    density,
    contentWidth,
    uiScale,
    focusMode: Boolean(source.focusMode),
    showClock: Boolean(source.showClock),
  }
}

export function normalizeCategories(raw: unknown): Category[] {
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set<string>()
  const parsed: Category[] = []
  list.forEach((item, index) => {
    const category = sanitizeCategory(item)
    if (!category || seen.has(category.id)) return
    seen.add(category.id)
    parsed.push({ ...category, order: category.order ?? index })
  })

  if (!seen.has('home')) parsed.unshift(createHomeCategory())

  return parsed
    .map((category, index) => ({ category, index }))
    .sort((a, b) => (a.category.order ?? a.index) - (b.category.order ?? b.index) || a.index - b.index)
    .map(({ category }, index) => ({ ...category, order: index }))
}

export function normalizeLinks(raw: unknown, categories: Category[]): SavedLink[] {
  const list = Array.isArray(raw) ? raw : []
  const categoryIds = new Set(categories.map(c => c.id))
  const fallbackCategory = categoryIds.has('home') ? 'home' : categories[0]?.id ?? 'home'
  const seenIds = new Set<string>()
  const entries: Array<{ link: SavedLink; index: number }> = []

  list.forEach((item, index) => {
    const link = sanitizeLink(item)
    if (!link) return
    let id = link.id
    if (seenIds.has(id)) id = genId()
    seenIds.add(id)
    entries.push({
      link: {
        ...link,
        id,
        categoryId: categoryIds.has(link.categoryId) ? link.categoryId : fallbackCategory,
      },
      index,
    })
  })

  const byCategory = new Map<string, Array<{ link: SavedLink; index: number }>>()
  for (const entry of entries) {
    const group = byCategory.get(entry.link.categoryId) ?? []
    group.push(entry)
    byCategory.set(entry.link.categoryId, group)
  }

  const result: SavedLink[] = []
  for (const category of categories) {
    const group = byCategory.get(category.id) ?? []
    group.sort((a, b) => {
      const orderA = a.link.order ?? Number.MAX_SAFE_INTEGER
      const orderB = b.link.order ?? Number.MAX_SAFE_INTEGER
      return orderA - orderB || a.index - b.index
    })
    group.forEach((entry, index) => {
      result.push({ ...entry.link, order: index })
    })
  }
  return result
}

export function normalizeEngines(raw: unknown): SearchEngine[] {
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set<string>()
  const result: SearchEngine[] = []
  for (const item of list) {
    if (!isRecord(item)) continue
    const name = typeof item.name === 'string' ? item.name.trim() : ''
    const searchUrl = typeof item.searchUrl === 'string' ? item.searchUrl.trim() : ''
    if (!name || !searchUrl || !searchUrl.includes('{keyword}')) continue
    if (!isHttpUrl(searchUrl.replace('{keyword}', 'test'))) continue
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `custom_${genId()}`
    if (id === 'google' || id === 'baidu' || id === 'bing' || seen.has(id)) id = `custom_${genId()}`
    seen.add(id)
    result.push({ id, name, searchUrl, isBuiltin: false })
  }
  return result
}

function normalizeSessionTabs(raw: unknown): TabSessionTab[] {
  const list = Array.isArray(raw) ? raw : []
  const tabs: TabSessionTab[] = []
  for (const item of list) {
    if (!isRecord(item)) continue
    const url = typeof item.url === 'string' ? normalizeUrl(item.url) : null
    if (!url) continue
    const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : titleFromUrl(url)
    let group: TabSessionTab['group'] = null
    if (isRecord(item.group) && typeof item.group.title === 'string' && item.group.title.trim()) {
      group = {
        title: item.group.title.trim(),
        color: typeof item.group.color === 'string' && item.group.color ? item.group.color : 'blue',
      }
    }
    tabs.push({
      title,
      url,
      favIconUrl: typeof item.favIconUrl === 'string' && /^https?:\/\//.test(item.favIconUrl) ? item.favIconUrl : undefined,
      pinned: Boolean(item.pinned),
      group,
    })
  }
  return tabs
}

export function normalizeSessions(raw: unknown): TabSession[] {
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set<string>()
  const sessions: TabSession[] = []
  for (const item of list) {
    if (!isRecord(item)) continue
    const tabs = normalizeSessionTabs(item.tabs)
    if (tabs.length === 0) continue
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : genId()
    if (seen.has(id)) id = genId()
    seen.add(id)
    const createdAt = finiteNumber(item.createdAt) ?? Date.now()
    sessions.push({
      id,
      name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : '未命名会话',
      tabs,
      createdAt,
      updatedAt: finiteNumber(item.updatedAt) ?? createdAt,
    })
  }
  return sessions.sort((a, b) => b.createdAt - a.createdAt)
}

export function normalizeTrash(raw: unknown): TrashEntry[] {
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set<string>()
  const entries: TrashEntry[] = []
  for (const item of list) {
    if (!isRecord(item)) continue
    const kind = item.kind === 'category' ? 'category' : item.kind === 'link' ? 'link' : null
    if (!kind) continue
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : genId()
    if (seen.has(id)) continue
    const deletedAt = finiteNumber(item.deletedAt) ?? Date.now()

    if (kind === 'link') {
      const link = sanitizeLink(item.link)
      if (!link) continue
      seen.add(id)
      entries.push({ id, kind, deletedAt, link })
    } else {
      const category = sanitizeCategory(item.category)
      if (!category) continue
      const categoryLinks = Array.isArray(item.categoryLinks)
        ? item.categoryLinks.map(sanitizeLink).filter((link): link is SavedLink => link !== null)
        : []
      seen.add(id)
      entries.push({ id, kind, deletedAt, category, categoryLinks })
    }
  }
  return entries
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, MAX_TRASH_ENTRIES)
}

/** 清理超过保留期的回收站条目 */
export function purgeExpiredTrash(db: DbV3, now: number, ttl = TRASH_TTL): DbV3 {
  const trash = db.trash.filter(entry => now - entry.deletedAt <= ttl)
  return trash.length === db.trash.length ? db : { ...db, trash }
}

/** 把任意来源的数据清洗为合法的 DbV3（不抛异常） */
export function normalizeDb(raw: unknown): DbV3 {
  const source = isRecord(raw) ? raw : {}
  const categories = normalizeCategories(source.categories)
  const base = createEmptyDb()
  return {
    schemaVersion: SCHEMA_VERSION,
    rev: finiteNumber(source.rev) !== null ? Math.max(0, Math.floor(source.rev as number)) : 0,
    categories,
    links: normalizeLinks(source.links, categories),
    engines: normalizeEngines(source.engines),
    sessions: normalizeSessions(source.sessions),
    settings: normalizeSettings(source.settings ?? base.settings),
    trash: normalizeTrash(source.trash),
  }
}
