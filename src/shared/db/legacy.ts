import type { DbV3, Settings } from '../../types'
import { DEFAULT_SETTINGS, normalizeDb } from './schema'
import { dataUrlToBlob, putWallpaperBlob } from '../wallpaper/idb'

/**
 * 把旧版本分散在 storage.sync / storage.local 里的数据迁移为单一的 DbV3。
 * 只在本地没有 ctab:db 时执行一次。
 */
export async function loadLegacyDb(): Promise<DbV3> {
  let sync: Record<string, unknown> = {}
  let local: Record<string, unknown> = {}

  try {
    const countResult = (await chrome.storage.sync.get('links_count')) as Record<string, unknown>
    const count = typeof countResult.links_count === 'number' ? countResult.links_count : 0
    const keys = ['categories', 'searchEngine', 'openInNewTab', 'ctab_custom_engines', 'backgroundColor', 'links_backup']
    for (let i = 0; i < count; i++) keys.push(`links_${i}`)
    sync = (await chrome.storage.sync.get(keys)) as Record<string, unknown>
    local = (await chrome.storage.local.get([
      'ctab_sessions',
      'background_image',
      'background_opacity',
    ])) as Record<string, unknown>
  } catch (error) {
    console.warn('C_TAB: 读取旧数据失败，将创建空数据库', error)
  }

  const rawLinks: unknown[] = []
  const count = typeof sync.links_count === 'number' ? sync.links_count : 0
  for (let i = 0; i < count; i++) {
    const chunk = sync[`links_${i}`]
    if (Array.isArray(chunk)) rawLinks.push(...chunk)
  }
  if (rawLinks.length === 0 && Array.isArray(sync.links_backup)) {
    rawLinks.push(...(sync.links_backup as unknown[]))
  }

  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    background: { ...DEFAULT_SETTINGS.background },
    searchEngine: typeof sync.searchEngine === 'string' && sync.searchEngine
      ? sync.searchEngine
      : DEFAULT_SETTINGS.searchEngine,
    openInNewTab: typeof sync.openInNewTab === 'boolean' ? sync.openInNewTab : DEFAULT_SETTINGS.openInNewTab,
  }

  const legacyImage = typeof local.background_image === 'string' ? local.background_image : ''
  if (legacyImage.startsWith('data:image/')) {
    try {
      await putWallpaperBlob(dataUrlToBlob(legacyImage))
      settings.background = {
        ...DEFAULT_SETTINGS.background,
        kind: 'image',
        opacity: typeof local.background_opacity === 'number' ? local.background_opacity : 100,
        updatedAt: Date.now(),
      }
    } catch (error) {
      console.warn('C_TAB: 迁移背景图失败', error)
    }
  } else if (typeof sync.backgroundColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(sync.backgroundColor)) {
    settings.background.color = sync.backgroundColor
  }

  return normalizeDb({
    schemaVersion: 3,
    rev: 0,
    categories: sync.categories,
    links: rawLinks,
    engines: Array.isArray(sync.ctab_custom_engines) ? sync.ctab_custom_engines : [],
    sessions: Array.isArray(local.ctab_sessions) ? local.ctab_sessions : [],
    settings,
  })
}
