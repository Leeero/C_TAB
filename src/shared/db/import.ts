import type {
  Category,
  DbV3,
  ExportFile,
  ImportMode,
  ImportPayload,
  ImportSummary,
  SavedLink,
  TabSession,
} from '../../types'
import {
  createEmptyDb,
  isRecord,
  normalizeCategories,
  normalizeDb,
  normalizeEngines,
  normalizeLinks,
  normalizeSessions,
  normalizeSettings,
  urlKey,
} from './schema'

export interface ValidatedImport {
  payload: ImportPayload
  wallpaper?: { dataUrl: string; opacity: number }
  warnings: string[]
}

const MAX_WALLPAPER_CHARS = 14 * 1024 * 1024

function sanitizePayload(raw: unknown, warnings: string[]): ImportPayload {
  const data = isRecord(raw) ? raw : {}
  const categories = normalizeCategories(data.categories)
  const rawLinks = Array.isArray(data.links) ? data.links : []
  const links = normalizeLinks(rawLinks, categories)
  if (links.length < rawLinks.length) {
    warnings.push(`已忽略 ${rawLinks.length - links.length} 条无效或不支持的链接`)
  }
  const engines = normalizeEngines(data.engines)
  const sessions = normalizeSessions(data.sessions)
  const settings = isRecord(data.settings) ? normalizeSettings(data.settings) : undefined
  return { categories, links, engines, sessions, settings }
}

function legacySettingsToV3(raw: unknown): Record<string, unknown> | undefined {
  if (!isRecord(raw)) return undefined
  const rawColor = typeof raw.backgroundColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.backgroundColor)
    ? raw.backgroundColor
    : ''
  return {
    searchEngine: typeof raw.searchEngine === 'string' ? raw.searchEngine : 'google',
    openInNewTab: typeof raw.openInNewTab === 'boolean' ? raw.openInNewTab : true,
    background: {
      kind: 'color',
      color: rawColor,
      opacity: 100,
      updatedAt: 0,
    },
  }
}

/**
 * 解析并清洗导入文件。支持 v3 导出格式以及旧版导出的 {links, categories, settings}。
 * 无法识别时抛出 Error。
 */
export function validateImportFile(raw: unknown): ValidatedImport {
  if (!isRecord(raw)) throw new Error('无效的数据文件')

  const warnings: string[] = []
  let payloadRaw: unknown
  let wallpaper: ValidatedImport['wallpaper']

  if (raw.app === 'C_TAB' && raw.version === 3 && isRecord(raw.data)) {
    payloadRaw = raw.data
    if (isRecord(raw.wallpaper) && typeof raw.wallpaper.dataUrl === 'string') {
      const dataUrl = raw.wallpaper.dataUrl
      if (dataUrl.startsWith('data:image/') && dataUrl.length <= MAX_WALLPAPER_CHARS) {
        const opacity = typeof raw.wallpaper.opacity === 'number'
          ? Math.min(100, Math.max(0, Math.round(raw.wallpaper.opacity)))
          : 100
        wallpaper = { dataUrl, opacity }
      } else {
        warnings.push('背景图数据无效或过大，已跳过背景图')
      }
    }
  } else if (Array.isArray(raw.links) && Array.isArray(raw.categories)) {
    // 旧版导出：{ links, categories, settings, exportTime, version: '1.0.0' }
    payloadRaw = {
      categories: raw.categories,
      links: raw.links,
      engines: [],
      sessions: [],
      settings: legacySettingsToV3(raw.settings),
    }
    warnings.push('检测到旧版导出格式，已自动转换')
  } else {
    throw new Error('无法识别的数据格式，请选择 C_TAB 导出的 JSON 文件')
  }

  const payload = sanitizePayload(payloadRaw, warnings)
  return { payload, wallpaper, warnings }
}

function clonePayload(payload: ImportPayload): ImportPayload {
  return {
    categories: payload.categories.map(c => ({ ...c })),
    links: payload.links.map(l => ({ ...l, tags: l.tags ? [...l.tags] : undefined })),
    engines: payload.engines.map(e => ({ ...e })),
    sessions: payload.sessions.map(s => ({ ...s, tabs: s.tabs.map(t => ({ ...t })) })),
    settings: payload.settings ? normalizeSettings(payload.settings) : undefined,
  }
}

interface MergeResult {
  db: Omit<DbV3, 'rev' | 'schemaVersion'>
  summary: ImportSummary
}

function applyAppend(db: DbV3, payload: ImportPayload): MergeResult {
  const summary: ImportSummary = {
    addedLinks: 0, updatedLinks: 0, skippedLinks: 0, addedCategories: 0, updatedCategories: 0, addedSessions: 0,
  }
  const categories: Category[] = [...db.categories]
  const categoryIds = new Set(categories.map(c => c.id))
  for (const category of payload.categories) {
    if (categoryIds.has(category.id)) continue
    categories.push({ ...category, order: categories.length })
    categoryIds.add(category.id)
    summary.addedCategories++
  }

  const links: SavedLink[] = [...db.links]
  const linkIds = new Set(links.map(l => l.id))
  const linkKeys = new Set(links.map(l => `${l.categoryId}|${urlKey(l.url)}`))
  let order = links.reduce((max, l) => Math.max(max, l.order ?? -1), -1) + 1
  for (const link of payload.links) {
    const categoryId = categoryIds.has(link.categoryId) ? link.categoryId : 'home'
    const key = `${categoryId}|${urlKey(link.url)}`
    if (linkIds.has(link.id) || linkKeys.has(key)) {
      summary.skippedLinks++
      continue
    }
    links.push({ ...link, categoryId, order: order++ })
    linkIds.add(link.id)
    linkKeys.add(key)
    summary.addedLinks++
  }

  const engines = [...db.engines]
  const engineIds = new Set(engines.map(e => e.id))
  for (const engine of payload.engines) {
    if (engineIds.has(engine.id)) continue
    engines.push(engine)
    engineIds.add(engine.id)
  }

  const sessions: TabSession[] = [...db.sessions]
  const sessionIds = new Set(sessions.map(s => s.id))
  for (const session of payload.sessions) {
    if (sessionIds.has(session.id)) continue
    sessions.push(session)
    sessionIds.add(session.id)
    summary.addedSessions++
  }

  return {
    db: {
      categories,
      links,
      engines,
      sessions,
      settings: { ...db.settings, background: { ...db.settings.background } },
      trash: db.trash,
    },
    summary,
  }
}

function applyMerge(db: DbV3, payload: ImportPayload): MergeResult {
  const summary: ImportSummary = {
    addedLinks: 0, updatedLinks: 0, skippedLinks: 0, addedCategories: 0, updatedCategories: 0, addedSessions: 0,
  }
  const categories: Category[] = [...db.categories]
  const categoryIds = new Set(categories.map(c => c.id))
  for (const category of payload.categories) {
    if (category.id === 'home' || categoryIds.has(category.id)) continue
    categories.push({ ...category, order: categories.length })
    categoryIds.add(category.id)
    summary.addedCategories++
  }

  const links: SavedLink[] = [...db.links]
  const byId = new Map(links.map(l => [l.id, l]))
  const byKey = new Map(links.map(l => [`${l.categoryId}|${urlKey(l.url)}`, l]))
  let order = links.reduce((max, l) => Math.max(max, l.order ?? -1), -1) + 1

  for (const incoming of payload.links) {
    const categoryId = categoryIds.has(incoming.categoryId) ? incoming.categoryId : 'home'
    const existing = byId.get(incoming.id)
    if (existing) {
      if (incoming.timestamp > existing.timestamp) {
        const updated: SavedLink = {
          ...incoming,
          categoryId,
          order: existing.order,
          icon: incoming.icon ?? existing.icon,
        }
        const idx = links.findIndex(l => l.id === existing.id)
        if (idx >= 0) links[idx] = updated
        byId.set(updated.id, updated)
        byKey.set(`${updated.categoryId}|${urlKey(updated.url)}`, updated)
        summary.updatedLinks++
      } else {
        summary.skippedLinks++
      }
      continue
    }
    const key = `${categoryId}|${urlKey(incoming.url)}`
    if (byKey.has(key)) {
      summary.skippedLinks++
      continue
    }
    const added: SavedLink = { ...incoming, categoryId, order: order++ }
    links.push(added)
    byId.set(added.id, added)
    byKey.set(key, added)
    summary.addedLinks++
  }

  const engines = [...db.engines]
  const engineIds = new Set(engines.map(e => e.id))
  for (const engine of payload.engines) {
    if (engineIds.has(engine.id)) continue
    engines.push(engine)
    engineIds.add(engine.id)
  }

  const sessions: TabSession[] = [...db.sessions]
  const sessionMap = new Map(sessions.map(s => [s.id, s]))
  for (const session of payload.sessions) {
    const existing = sessionMap.get(session.id)
    if (!existing) {
      sessions.push(session)
      sessionMap.set(session.id, session)
      summary.addedSessions++
    } else if (session.updatedAt > existing.updatedAt) {
      const idx = sessions.findIndex(s => s.id === session.id)
      if (idx >= 0) sessions[idx] = session
      sessionMap.set(session.id, session)
    }
  }

  return {
    db: {
      categories,
      links,
      engines,
      sessions,
      settings: { ...db.settings, background: { ...db.settings.background } },
      trash: db.trash,
    },
    summary,
  }
}

/** 纯函数：按模式合并导入数据，返回新数据库和统计。不递增 rev，由调用方负责。 */
export function applyImport(db: DbV3, payload: ImportPayload, mode: ImportMode): { db: DbV3; summary: ImportSummary } {
  if (mode === 'overwrite') {
    const base = createEmptyDb()
    const next = normalizeDb({
      schemaVersion: 3,
      rev: db.rev,
      categories: payload.categories,
      links: payload.links,
      engines: payload.engines,
      sessions: payload.sessions,
      trash: db.trash,
      settings: payload.settings
        ? { ...base.settings, ...payload.settings, background: { ...base.settings.background, ...(payload.settings.background ?? {}) } }
        : base.settings,
    })
    return {
      db: next,
      summary: {
        addedLinks: next.links.length,
        updatedLinks: 0,
        skippedLinks: 0,
        addedCategories: next.categories.length,
        updatedCategories: 0,
        addedSessions: next.sessions.length,
      },
    }
  }
  const payloadCopy = clonePayload(payload)
  const result = mode === 'append' ? applyAppend(db, payloadCopy) : applyMerge(db, payloadCopy)
  return {
    db: normalizeDb({ ...result.db, schemaVersion: 3, rev: db.rev }),
    summary: result.summary,
  }
}

export function previewImport(db: DbV3, payload: ImportPayload, mode: ImportMode): ImportSummary {
  return applyImport(db, payload, mode).summary
}

export function buildExportFile(
  db: DbV3,
  wallpaper?: { dataUrl: string; opacity: number }
): ExportFile {
  return {
    app: 'C_TAB',
    version: 3,
    exportedAt: new Date().toISOString(),
    data: {
      categories: db.categories,
      links: db.links,
      engines: db.engines,
      sessions: db.sessions,
      settings: db.settings,
    },
    ...(wallpaper ? { wallpaper } : {}),
  }
}
