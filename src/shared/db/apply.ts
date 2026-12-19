import type { Category, DbV3, SavedLink, SearchEngine, Settings, TabSession } from '../../types'
import { genId, normalizeDb, normalizeEngines, normalizeSessions, urlKey } from './schema'

export type SettingsPatch = Partial<Omit<Settings, 'background'>> & {
  background?: Partial<Settings['background']>
}

export type Cmd =
  | { type: 'link/add'; link: SavedLink }
  | { type: 'link/update'; id: string; patch: Partial<Omit<SavedLink, 'id'>> }
  | { type: 'link/remove'; ids: string[]; toTrash?: boolean }
  | { type: 'link/move'; id: string; categoryId: string; beforeId?: string | null }
  | { type: 'link/use'; id: string }
  | { type: 'category/add'; category: Category }
  | { type: 'category/update'; id: string; patch: Partial<Pick<Category, 'name' | 'icon' | 'color' | 'collapsed'>> }
  | { type: 'category/remove'; id: string; deleteLinks: boolean; moveTo?: string; toTrash?: boolean }
  | { type: 'items/restore'; categories?: Category[]; links?: SavedLink[] }
  | { type: 'trash/restore'; id: string }
  | { type: 'trash/remove'; id: string }
  | { type: 'trash/clear' }
  | { type: 'settings/update'; patch: SettingsPatch }
  | { type: 'engine/add'; engine: SearchEngine }
  | { type: 'engine/remove'; id: string }
  | { type: 'session/save'; session: TabSession }
  | { type: 'session/rename'; id: string; name: string }
  | { type: 'session/delete'; id: string }

const END = Number.MAX_SAFE_INTEGER

const bump = (db: DbV3, next: Omit<DbV3, 'schemaVersion' | 'rev'>): DbV3 =>
  normalizeDb({ ...next, schemaVersion: 3, rev: db.rev + 1 })

function sortByOrder(links: SavedLink[]): SavedLink[] {
  return [...links].sort((a, b) => (a.order ?? END) - (b.order ?? END))
}

function categoryEndOrder(db: DbV3, categoryId: string, excludeId?: string): number {
  let max = -1
  for (const link of db.links) {
    if (link.categoryId !== categoryId || link.id === excludeId) continue
    if (typeof link.order === 'number' && link.order > max) max = link.order
  }
  return max + 1
}

/**
 * 纯函数：把一条命令应用到数据库并返回新快照。
 * 不修改入参，不抛异常（非法命令返回原 db 的递增版本）。
 */
export function applyCmd(db: DbV3, cmd: Cmd): DbV3 {
  switch (cmd.type) {
    case 'link/add': {
      const categoryId = db.categories.some(c => c.id === cmd.link.categoryId) ? cmd.link.categoryId : 'home'
      const id = db.links.some(l => l.id === cmd.link.id) ? genId() : cmd.link.id || genId()
      const link: SavedLink = {
        ...cmd.link,
        id,
        categoryId,
        order: categoryEndOrder(db, categoryId),
      }
      return bump(db, { ...db, links: [...db.links, link] })
    }

    case 'link/update': {
      const current = db.links.find(l => l.id === cmd.id)
      if (!current) return bump(db, db)
      const patch = cmd.patch
      const nextCategoryId = patch.categoryId && db.categories.some(c => c.id === patch.categoryId)
        ? patch.categoryId
        : current.categoryId
      const categoryChanged = nextCategoryId !== current.categoryId
      const urlChanged = typeof patch.url === 'string' && urlKey(patch.url) !== urlKey(current.url)
      const updated: SavedLink = {
        ...current,
        ...patch,
        id: current.id,
        categoryId: nextCategoryId,
        order: categoryChanged ? categoryEndOrder(db, nextCategoryId, current.id) : current.order,
        icon: patch.icon !== undefined ? patch.icon : urlChanged ? undefined : current.icon,
      }
      return bump(db, { ...db, links: db.links.map(l => (l.id === cmd.id ? updated : l)) })
    }

    case 'link/remove': {
      const ids = new Set(cmd.ids)
      const removed = db.links.filter(l => ids.has(l.id))
      const links = db.links.filter(l => !ids.has(l.id))
      let trash = db.trash
      if (cmd.toTrash !== false && removed.length > 0) {
        const now = Date.now()
        const removedIds = new Set(removed.map(l => l.id))
        trash = [
          ...removed.map(link => ({ id: genId(), kind: 'link' as const, deletedAt: now, link })),
          ...db.trash.filter(entry => !(entry.kind === 'link' && entry.link && removedIds.has(entry.link.id))),
        ]
      }
      return bump(db, { ...db, links, trash })
    }

    case 'link/move': {
      const current = db.links.find(l => l.id === cmd.id)
      if (!current) return bump(db, db)
      const targetCategoryId = db.categories.some(c => c.id === cmd.categoryId)
        ? cmd.categoryId
        : current.categoryId
      const destination = sortByOrder(
        db.links.filter(l => l.categoryId === targetCategoryId && l.id !== cmd.id)
      )
      let index = destination.length
      if (cmd.beforeId) {
        const found = destination.findIndex(l => l.id === cmd.beforeId)
        if (found >= 0) index = found
      }
      destination.splice(index, 0, { ...current, categoryId: targetCategoryId })
      const orderMap = new Map(destination.map((link, i) => [link.id, i]))
      const nextLinks = db.links.map(link => {
        const order = orderMap.get(link.id)
        if (order === undefined) return link
        return { ...link, categoryId: targetCategoryId, order }
      })
      return bump(db, { ...db, links: nextLinks })
    }

    case 'link/use': {
      const current = db.links.find(l => l.id === cmd.id)
      if (!current) return bump(db, db)
      const updated: SavedLink = {
        ...current,
        uses: (current.uses ?? 0) + 1,
        lastUsedAt: Date.now(),
      }
      return bump(db, { ...db, links: db.links.map(l => (l.id === cmd.id ? updated : l)) })
    }

    case 'category/add': {
      if (!cmd.category.name.trim()) return bump(db, db)
      const id = db.categories.some(c => c.id === cmd.category.id) ? genId() : cmd.category.id || genId()
      const order = db.categories.reduce((max, c) => Math.max(max, c.order ?? 0), -1) + 1
      return bump(db, {
        ...db,
        categories: [...db.categories, { ...cmd.category, id, name: cmd.category.name.trim(), isHome: false, order }],
      })
    }

    case 'category/update': {
      const current = db.categories.find(c => c.id === cmd.id)
      if (!current) return bump(db, db)
      const next: Category = { ...current }
      if (typeof cmd.patch.name === 'string' && cmd.patch.name.trim()) next.name = cmd.patch.name.trim()
      if (typeof cmd.patch.icon === 'string' && cmd.patch.icon) next.icon = cmd.patch.icon
      if ('color' in cmd.patch) next.color = cmd.patch.color || undefined
      if (typeof cmd.patch.collapsed === 'boolean') next.collapsed = cmd.patch.collapsed
      return bump(db, { ...db, categories: db.categories.map(c => (c.id === cmd.id ? next : c)) })
    }

    case 'category/remove': {
      const current = db.categories.find(c => c.id === cmd.id)
      if (!current || current.isHome || current.id === 'home') return bump(db, db)
      const categories = db.categories.filter(c => c.id !== cmd.id)
      const inCategory = db.links.filter(link => link.categoryId === cmd.id)
      let links: SavedLink[]
      if (cmd.deleteLinks) {
        links = db.links.filter(link => link.categoryId !== cmd.id)
      } else {
        const moveTo = cmd.moveTo && cmd.moveTo !== cmd.id && categories.some(c => c.id === cmd.moveTo)
          ? cmd.moveTo
          : 'home'
        let order = categoryEndOrder({ ...db, links: db.links.filter(link => link.categoryId !== cmd.id) }, moveTo)
        links = db.links.map(link => {
          if (link.categoryId !== cmd.id) return link
          return { ...link, categoryId: moveTo, order: order++ }
        })
      }
      const trash = cmd.toTrash === false
        ? db.trash
        : [{ id: genId(), kind: 'category' as const, deletedAt: Date.now(), category: current, categoryLinks: inCategory }, ...db.trash]
      return bump(db, { ...db, categories, links, trash })
    }

    case 'items/restore': {
      const existingCategoryIds = new Set(db.categories.map(c => c.id))
      const incomingCategories = (cmd.categories ?? []).filter(c => c && c.id !== 'home' && !existingCategoryIds.has(c.id))
      const mergedCategories = [...db.categories, ...incomingCategories]
      const existingLinkIds = new Set(db.links.map(l => l.id))
      const categoryIds = new Set(mergedCategories.map(c => c.id))
      let order = db.links.reduce((max, l) => Math.max(max, l.order ?? 0), -1) + 1
      const incomingLinks = (cmd.links ?? [])
        .filter(l => l && l.url && !existingLinkIds.has(l.id))
        .map(l => ({
          ...l,
          categoryId: categoryIds.has(l.categoryId) ? l.categoryId : 'home',
          order: order++,
        }))
      return bump(db, {
        ...db,
        categories: mergedCategories,
        links: [...db.links, ...incomingLinks],
      })
    }

    case 'trash/restore': {
      const entry = db.trash.find(item => item.id === cmd.id)
      if (!entry) return bump(db, db)
      const trash = db.trash.filter(item => item.id !== cmd.id)

      if (entry.kind === 'link' && entry.link) {
        const link = entry.link
        const exists = db.links.some(
          l => l.id === link.id || (l.categoryId === link.categoryId && urlKey(l.url) === urlKey(link.url))
        )
        if (exists) return bump(db, { ...db, trash })
        const categoryId = db.categories.some(c => c.id === link.categoryId) ? link.categoryId : 'home'
        return bump(db, {
          ...db,
          trash,
          links: [...db.links, { ...link, categoryId, order: categoryEndOrder(db, categoryId) }],
        })
      }

      if (entry.kind === 'category' && entry.category) {
        const category = entry.category
        const categoryExists = db.categories.some(c => c.id === category.id)
        const categories = categoryExists
          ? db.categories
          : [...db.categories, { ...category, order: db.categories.length }]
        const existingIds = new Set(db.links.map(l => l.id))
        const existingKeys = new Set(db.links.map(l => `${category.id}|${urlKey(l.url)}`))
        let order = categoryEndOrder(db, category.id)
        const restored = (entry.categoryLinks ?? [])
          .filter(link => !existingIds.has(link.id) && !existingKeys.has(`${category.id}|${urlKey(link.url)}`))
          .map(link => ({ ...link, categoryId: category.id, order: order++ }))
        return bump(db, { ...db, trash, categories, links: [...db.links, ...restored] })
      }

      return bump(db, { ...db, trash })
    }

    case 'trash/remove': {
      return bump(db, { ...db, trash: db.trash.filter(entry => entry.id !== cmd.id) })
    }

    case 'trash/clear': {
      return bump(db, { ...db, trash: [] })
    }

    case 'settings/update': {
      const { background, ...rest } = cmd.patch
      const nextSettings: Settings = {
        ...db.settings,
        ...rest,
        background: { ...db.settings.background, ...(background ?? {}) },
      }
      return bump(db, { ...db, settings: nextSettings })
    }

    case 'engine/add': {
      const engines = normalizeEngines([...db.engines, { ...cmd.engine, isBuiltin: false }])
      return bump(db, { ...db, engines })
    }

    case 'engine/remove': {
      return bump(db, { ...db, engines: db.engines.filter(e => e.id !== cmd.id) })
    }

    case 'session/save': {
      const session: TabSession = {
        ...cmd.session,
        tabs: cmd.session.tabs,
        updatedAt: cmd.session.updatedAt || Date.now(),
      }
      const sessions = normalizeSessions([
        ...db.sessions.filter(s => s.id !== session.id),
        session,
      ])
      return bump(db, { ...db, sessions })
    }

    case 'session/rename': {
      const name = cmd.name.trim()
      if (!name) return bump(db, db)
      const sessions = db.sessions.map(s =>
        s.id === cmd.id ? { ...s, name, updatedAt: Date.now() } : s
      )
      return bump(db, { ...db, sessions })
    }

    case 'session/delete': {
      return bump(db, { ...db, sessions: db.sessions.filter(s => s.id !== cmd.id) })
    }

    default:
      return bump(db, db)
  }
}

/** 供后台校验消息里的 cmd 不是任意结构 */
export function isCmd(value: unknown): value is Cmd {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string'
}
