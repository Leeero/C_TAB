import { describe, it, expect } from 'vitest'
import { DEFAULT_ACCENT, TRASH_TTL, createEmptyDb, genId, normalizeDb, normalizeUrl, purgeExpiredTrash } from '../shared/db/schema'
import { applyCmd } from '../shared/db/apply'
import type { Category, SavedLink } from '../types'

const makeLink = (over: Partial<SavedLink> = {}): SavedLink => ({
  id: genId(),
  title: 'Example',
  url: 'https://example.com/',
  categoryId: 'home',
  timestamp: 1,
  isDocked: false,
  ...over,
})

const addWorkCategory = () => applyCmd(createEmptyDb(), {
  type: 'category/add',
  category: { id: 'work', name: '工作', icon: 'ToolOutlined' },
})

describe('normalizeUrl', () => {
  it('无协议时补 https', () => {
    expect(normalizeUrl('example.com/a')).toBe('https://example.com/a')
  })

  it('只接受 http / https', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeUrl('ftp://example.com')).toBeNull()
    expect(normalizeUrl('http://a.com')).toBe('http://a.com/')
  })

  it('空字符串返回 null', () => {
    expect(normalizeUrl('   ')).toBeNull()
  })
})

describe('normalizeDb', () => {
  it('保证 home 分类存在并重排顺序', () => {
    const db = normalizeDb({ categories: [{ id: 'a', name: 'A', icon: 'StarOutlined', order: 5 }] })
    expect(db.categories.map(c => c.id)).toEqual(['home', 'a'])
    expect(db.categories.map(c => c.order)).toEqual([0, 1])
  })

  it('丢弃非法链接、回退不存在的分类、清除旧的 Google favicon', () => {
    const db = normalizeDb({
      categories: [{ id: 'work', name: '工作', icon: 'ToolOutlined' }],
      links: [
        { id: '1', title: 'Bad', url: 'javascript:alert(1)', categoryId: 'home' },
        { id: '2', title: 'Ok', url: 'https://ok.com', categoryId: 'missing', icon: 'https://www.google.com/s2/favicons?domain=ok.com' },
        { id: '3', title: '', url: 'example.org', categoryId: 'work' },
      ],
    })
    expect(db.links).toHaveLength(2)
    expect(db.links[0].url).toBe('https://ok.com/')
    expect(db.links[0].categoryId).toBe('home')
    expect(db.links[0].icon).toBeUndefined()
    expect(db.links[1].title).toBe('example.org')
    expect(db.links[1].categoryId).toBe('work')
  })

  it('清洗非法自定义引擎并补齐默认设置', () => {
    const db = normalizeDb({
      engines: [
        { id: 'google', name: '坏的', searchUrl: 'javascript:alert({keyword})' },
        { id: 'good', name: 'GitHub', searchUrl: 'https://github.com/search?q={keyword}' },
      ],
    })
    expect(db.engines).toHaveLength(1)
    expect(db.engines[0].name).toBe('GitHub')
    expect(db.settings.searchEngine).toBe('google')
    expect(db.settings.background).toEqual({ kind: 'color', color: '', opacity: 100, dim: 20, blur: 0, updatedAt: 0 })
  })
})

describe('applyCmd', () => {
  it('添加分类与链接时分配递增 order 与 rev', () => {
    let db = addWorkCategory()
    expect(db.rev).toBe(1)
    expect(db.categories.find(c => c.id === 'work')?.order).toBe(1)

    const a = makeLink({ id: 'a' })
    const b = makeLink({ id: 'b', url: 'https://b.com/' })
    db = applyCmd(db, { type: 'link/add', link: a })
    db = applyCmd(db, { type: 'link/add', link: b })
    expect(db.links.map(l => [l.id, l.order])).toEqual([['a', 0], ['b', 1]])
    expect(db.rev).toBe(3)
  })

  it('link/move 支持同类排序和跨分类移动', () => {
    let db = addWorkCategory()
    const a = makeLink({ id: 'a' })
    const b = makeLink({ id: 'b', url: 'https://b.com/' })
    const c = makeLink({ id: 'c', url: 'https://c.com/' })
    db = applyCmd(db, { type: 'link/add', link: a })
    db = applyCmd(db, { type: 'link/add', link: b })
    db = applyCmd(db, { type: 'link/add', link: c })

    db = applyCmd(db, { type: 'link/move', id: 'c', categoryId: 'home', beforeId: 'a' })
    expect(db.links.filter(l => l.categoryId === 'home').map(l => l.id)).toEqual(['c', 'a', 'b'])

    db = applyCmd(db, { type: 'link/move', id: 'b', categoryId: 'work', beforeId: null })
    const home = db.links.filter(l => l.categoryId === 'home').map(l => [l.id, l.order])
    const work = db.links.filter(l => l.categoryId === 'work').map(l => [l.id, l.order])
    expect(home).toEqual([['c', 0], ['a', 1]])
    expect(work).toEqual([['b', 0]])
  })

  it('link/update 改 URL 会清空旧图标，换分类会排到末尾', () => {
    let db = addWorkCategory()
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'a', icon: 'https://cdn.example.com/i.png' }) })
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'b', url: 'https://b.com/' }) })
    db = applyCmd(db, { type: 'link/update', id: 'b', patch: { categoryId: 'work' } })
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'a2', url: 'https://a2.com/', categoryId: 'work' }) })
    expect(db.links.filter(l => l.categoryId === 'work').map(l => l.id)).toEqual(['b', 'a2'])

    db = applyCmd(db, { type: 'link/update', id: 'a', patch: { url: 'https://new.example.com/' } })
    const updated = db.links.find(l => l.id === 'a')!
    expect(updated.icon).toBeUndefined()
    expect(updated.url).toBe('https://new.example.com/')
  })

  it('删除后可通过 items/restore 撤销恢复', () => {
    let db = addWorkCategory()
    const link = makeLink({ id: 'keep' })
    db = applyCmd(db, { type: 'link/add', link })
    const removed = applyCmd(db, { type: 'link/remove', ids: ['keep'] })
    expect(removed.links).toHaveLength(0)

    const restored = applyCmd(removed, { type: 'items/restore', links: [link] })
    expect(restored.links.map(l => l.id)).toEqual(['keep'])
    expect(restored.links[0].order).toBe(0)
  })

  it('删除分类时可以选择连带删除或迁移链接，home 不可删除', () => {
    let db = addWorkCategory()
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'w1', categoryId: 'work' }) })
    const moved = applyCmd(db, { type: 'category/remove', id: 'work', deleteLinks: false, moveTo: 'home' })
    expect(moved.categories.map(c => c.id)).toEqual(['home'])
    expect(moved.links[0].categoryId).toBe('home')

    const deleted = applyCmd(db, { type: 'category/remove', id: 'work', deleteLinks: true })
    expect(deleted.links).toHaveLength(0)

    const homeRemoved = applyCmd(db, { type: 'category/remove', id: 'home', deleteLinks: true })
    expect(homeRemoved.categories.some(c => c.id === 'home')).toBe(true)
  })

  it('settings/update 深度合并 background；非法引擎被丢弃', () => {
    let db = createEmptyDb()
    db = applyCmd(db, { type: 'settings/update', patch: { openInNewTab: false, background: { kind: 'color', color: '#123456' } } })
    expect(db.settings.openInNewTab).toBe(false)
    expect(db.settings.background.color).toBe('#123456')
    expect(db.settings.background.opacity).toBe(100)

    db = applyCmd(db, { type: 'engine/add', engine: { id: 'x', name: 'Bad', searchUrl: 'javascript:{keyword}' } })
    expect(db.engines).toHaveLength(0)
    db = applyCmd(db, { type: 'engine/add', engine: { id: 'gh', name: 'GitHub', searchUrl: 'https://github.com/search?q={keyword}' } })
    expect(db.engines).toHaveLength(1)
    db = applyCmd(db, { type: 'engine/remove', id: 'gh' })
    expect(db.engines).toHaveLength(0)
  })

  it('会话可保存、重命名、删除', () => {
    let db = createEmptyDb()
    const now = Date.now()
    db = applyCmd(db, {
      type: 'session/save',
      session: {
        id: 's1', name: '项目A', createdAt: now, updatedAt: now,
        tabs: [{ title: 'A', url: 'https://a.com' }, { title: 'Bad', url: 'javascript:alert(1)' }],
      },
    })
    expect(db.sessions).toHaveLength(1)
    expect(db.sessions[0].tabs).toHaveLength(1)

    db = applyCmd(db, { type: 'session/rename', id: 's1', name: '项目B' })
    expect(db.sessions[0].name).toBe('项目B')

    db = applyCmd(db, { type: 'session/delete', id: 's1' })
    expect(db.sessions).toHaveLength(0)
  })

  it('不规范的数据不会被写入分类', () => {
    let db = createEmptyDb()
    const categories: Category[] = [{ id: 'x', name: '  ', icon: 'StarOutlined' }]
    db = applyCmd(db, { type: 'category/add', category: categories[0] })
    expect(db.categories).toHaveLength(1)
  })
})

describe('回收站', () => {
  it('删除链接默认进入回收站，可恢复 / 永久删除 / 清空', () => {
    let db = createEmptyDb()
    const link = makeLink({ id: 'keep' })
    db = applyCmd(db, { type: 'link/add', link })

    const removed = applyCmd(db, { type: 'link/remove', ids: ['keep'] })
    expect(removed.links).toHaveLength(0)
    expect(removed.trash).toHaveLength(1)
    const entry = removed.trash[0]
    expect(entry.kind).toBe('link')
    expect(entry.link?.id).toBe('keep')

    const restored = applyCmd(removed, { type: 'trash/restore', id: entry.id })
    expect(restored.links.map(l => l.id)).toEqual(['keep'])
    expect(restored.links[0].order).toBe(0)
    expect(restored.trash).toHaveLength(0)

    const purged = applyCmd(removed, { type: 'trash/remove', id: entry.id })
    expect(purged.trash).toHaveLength(0)

    const cleared = applyCmd(removed, { type: 'trash/clear' })
    expect(cleared.trash).toHaveLength(0)
  })

  it('toTrash: false 时直接删除，不进入回收站', () => {
    let db = createEmptyDb()
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'gone' }) })
    const removed = applyCmd(db, { type: 'link/remove', ids: ['gone'], toTrash: false })
    expect(removed.links).toHaveLength(0)
    expect(removed.trash).toHaveLength(0)
  })

  it('删除分类连同链接进入回收站，恢复时还原分类与链接', () => {
    let db = addWorkCategory()
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'w1', categoryId: 'work' }) })
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'w2', url: 'https://w2.com/', categoryId: 'work' }) })

    const removed = applyCmd(db, { type: 'category/remove', id: 'work', deleteLinks: true })
    expect(removed.categories.map(c => c.id)).toEqual(['home'])
    expect(removed.links).toHaveLength(0)
    expect(removed.trash[0].kind).toBe('category')
    expect(removed.trash[0].categoryLinks).toHaveLength(2)

    const restored = applyCmd(removed, { type: 'trash/restore', id: removed.trash[0].id })
    expect(restored.categories.map(c => c.id)).toEqual(['home', 'work'])
    expect(restored.links.map(l => l.id).sort()).toEqual(['w1', 'w2'])
    expect(restored.links.every(l => l.categoryId === 'work')).toBe(true)
  })

  it('恢复时若链接已存在则跳过，避免重复', () => {
    let db = createEmptyDb()
    const link = makeLink({ id: 'dup', url: 'https://dup.com/' })
    db = applyCmd(db, { type: 'link/add', link })
    const removed = applyCmd(db, { type: 'link/remove', ids: ['dup'] })
    const readded = applyCmd(removed, { type: 'link/add', link: makeLink({ id: 'other', url: 'https://dup.com' }) })
    const restored = applyCmd(readded, { type: 'trash/restore', id: removed.trash[0].id })
    expect(restored.links).toHaveLength(1)
    expect(restored.links[0].id).toBe('other')
    expect(restored.trash).toHaveLength(0)
  })

  it('超过保留期的条目会被清理', () => {
    let db = createEmptyDb()
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'old' }) })
    const removed = applyCmd(db, { type: 'link/remove', ids: ['old'] })
    const now = Date.now()
    expect(purgeExpiredTrash(removed, now).trash).toHaveLength(1)
    expect(purgeExpiredTrash(removed, now + TRASH_TTL + 1000).trash).toHaveLength(0)
  })
})

describe('使用计数与分区折叠', () => {
  it('link/use 累加次数并记录最后使用时间', () => {
    let db = createEmptyDb()
    db = applyCmd(db, { type: 'link/add', link: makeLink({ id: 'u1' }) })
    const before = Date.now()
    db = applyCmd(db, { type: 'link/use', id: 'u1' })
    db = applyCmd(db, { type: 'link/use', id: 'u1' })
    const link = db.links[0]
    expect(link.uses).toBe(2)
    expect(link.lastUsedAt).toBeGreaterThanOrEqual(before)
  })

  it('category/update 可切换折叠状态', () => {
    let db = addWorkCategory()
    db = applyCmd(db, { type: 'category/update', id: 'work', patch: { collapsed: true } })
    expect(db.categories.find(c => c.id === 'work')?.collapsed).toBe(true)
    db = applyCmd(db, { type: 'category/update', id: 'work', patch: { collapsed: false } })
    expect(db.categories.find(c => c.id === 'work')?.collapsed).toBe(false)
  })
})

describe('新字段默认值', () => {
  it('空数据补齐主题 / 强调色 / 密度 / 布局 / 时钟与回收站', () => {
    const db = normalizeDb({})
    expect(db.settings.theme).toBe('system')
    expect(db.settings.accent).toBe(DEFAULT_ACCENT)
    expect(db.settings.density).toBe('standard')
    expect(db.settings.focusMode).toBe(false)
    expect(db.settings.showClock).toBe(false)
    expect(db.settings.background.dim).toBe(20)
    expect(db.settings.background.blur).toBe(0)
    expect(db.trash).toEqual([])
  })

  it('非法枚举值回退到默认', () => {
    const db = normalizeDb({
      settings: { theme: 'neon', density: 'huge', accent: 'red', background: { dim: 999, blur: -5 } },
    })
    expect(db.settings.theme).toBe('system')
    expect(db.settings.density).toBe('standard')
    expect(db.settings.accent).toBe(DEFAULT_ACCENT)
    expect(db.settings.background.dim).toBe(100)
    expect(db.settings.background.blur).toBe(0)
  })

  it('磁贴密度被保留，不会被回退成标准', () => {
    const db = normalizeDb({ settings: { density: 'tile' } })
    expect(db.settings.density).toBe('tile')
  })

  it('丢弃结构不合法的回收站条目', () => {
    const db = normalizeDb({
      trash: [
        { id: 'ok', kind: 'link', deletedAt: 1, link: { id: 'a', title: 'A', url: 'https://a.com', categoryId: 'home' } },
        { id: 'bad', kind: 'link', deletedAt: 1, link: { url: 'javascript:alert(1)' } },
        { id: 'bad2', kind: 'category', deletedAt: 1 },
      ],
    })
    expect(db.trash.map(entry => entry.id)).toEqual(['ok'])
  })
})
