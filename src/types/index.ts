export type ThemeMode = 'system' | 'light' | 'dark'
export type Density = 'compact' | 'standard' | 'tile' | 'list'
/** 内容区最大宽度：full 跟随视口 / wide 1680 / narrow 1440 */
export type ContentWidth = 'full' | 'wide' | 'narrow'
/** 界面字号档位：sm 略小 / md 标准 / lg 大 */
export type UiScale = 'sm' | 'md' | 'lg'

export interface Category {
  id: string
  name: string
  icon: string
  isHome?: boolean
  color?: string
  order?: number
  /** 总览模式下该分区是否折叠 */
  collapsed?: boolean
}

export interface SavedLink {
  id: string
  title: string
  url: string
  categoryId: string
  timestamp: number
  isDocked: boolean
  icon?: string
  order?: number
  description?: string
  tags?: string[]
  /** 本地使用次数（仅用于“最近/常用”排序） */
  uses?: number
  lastUsedAt?: number
}

export interface SearchEngine {
  id: string
  name: string
  searchUrl: string
  icon?: string
  isBuiltin?: boolean
}

export interface TabSessionTab {
  title: string
  url: string
  favIconUrl?: string
  pinned?: boolean
  group?: { title: string; color: string } | null
}

export interface TabSession {
  id: string
  name: string
  tabs: TabSessionTab[]
  createdAt: number
  updatedAt: number
}

export interface BackgroundSettings {
  kind: 'color' | 'image'
  /** 空字符串表示跟随主题默认底色 */
  color: string
  /** 图片不透明度 0–100 */
  opacity: number
  /** 壁纸遮罩暗度 0–100 */
  dim: number
  /** 壁纸模糊 0–40 px */
  blur: number
  updatedAt: number
}

export interface Settings {
  searchEngine: string
  openInNewTab: boolean
  background: BackgroundSettings
  theme: ThemeMode
  /** 强调色（hex） */
  accent: string
  density: Density
  /** 内容区最大宽度，默认全宽 */
  contentWidth: ContentWidth
  /** 界面字号档位 */
  uiScale: UiScale
  /** true = 专注模式（只显示选中分类），false = 总览模式 */
  focusMode: boolean
  showClock: boolean
}

export interface TrashEntry {
  id: string
  kind: 'link' | 'category'
  deletedAt: number
  link?: SavedLink
  category?: Category
  categoryLinks?: SavedLink[]
}

/** 权威数据结构，只存放在 chrome.storage.local 的单个 key 中 */
export interface DbV3 {
  schemaVersion: 3
  rev: number
  categories: Category[]
  links: SavedLink[]
  sessions: TabSession[]
  engines: SearchEngine[]
  settings: Settings
  trash: TrashEntry[]
}

export type ImportMode = 'overwrite' | 'append' | 'merge'

export interface ImportPayload {
  categories: Category[]
  links: SavedLink[]
  engines: SearchEngine[]
  sessions: TabSession[]
  settings?: Partial<Settings>
}

export interface ImportSummary {
  addedLinks: number
  updatedLinks: number
  skippedLinks: number
  addedCategories: number
  updatedCategories: number
  addedSessions: number
}

export interface ExportFile {
  app: 'C_TAB'
  version: 3
  exportedAt: string
  data: {
    categories: Category[]
    links: SavedLink[]
    engines: SearchEngine[]
    sessions: TabSession[]
    settings: Settings
  }
  wallpaper?: { dataUrl: string; opacity: number }
}

export type HealthStatus = 'ok' | 'error'

export interface HealthRecord {
  url: string
  status: HealthStatus
  lastChecked: number
}
