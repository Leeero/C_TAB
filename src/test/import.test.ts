import { describe, it, expect } from 'vitest'
import { applyCmd } from '../shared/db/apply'
import { createEmptyDb } from '../shared/db/schema'
import {
  applyImport, buildExportFile, previewImport, validateImportFile,
} from '../shared/db/import'
import type { ImportPayload, SavedLink } from '../types'

function seedDb() {
  let db = applyCmd(createEmptyDb(), {
    type: 'category/add',
    category: { id: 'work', name: '工作', icon: 'ToolOutlined', color: '#1890ff' },
  })
  db = applyCmd(db, { type: 'settings/update', patch: { searchEngine: 'bing', openInNewTab: false } })
  db = applyCmd(db, {
    type: 'link/add',
    link: { id: 'a', title: '旧标题', url: 'https://a.com/', categoryId: 'work', timestamp: 100, isDocked: false, icon: 'https://cdn.example.com/a.png' },
  })
  db = applyCmd(db, {
    type: 'link/add',
    link: { id: 'b', title: 'B', url: 'https://b.com/', categoryId: 'home', timestamp: 100, isDocked: true },
  })
  return db
}

const payloadLink = (over: Partial<SavedLink>): SavedLink => ({
  id: 'x', title: 'X', url: 'https://x.com/', categoryId: 'home', timestamp: 200, isDocked: false, ...over,
})

const makePayload = (over: Partial<ImportPayload> = {}): ImportPayload => ({
  categories: [{ id: 'work', name: '工作', icon: 'ToolOutlined' }],
  links: [],
  engines: [],
  sessions: [],
  ...over,
})

describe('validateImportFile', () => {
  it('接受 v3 导出文件并保留背景图', () => {
    const db = seedDb()
    const file = buildExportFile(db, { dataUrl: 'data:image/jpeg;base64,AAAA', opacity: 60 })
    const validated = validateImportFile(JSON.parse(JSON.stringify(file)))
    expect(validated.payload.links).toHaveLength(2)
    expect(validated.payload.categories.map(c => c.id)).toEqual(['home', 'work'])
    expect(validated.wallpaper).toEqual({ dataUrl: 'data:image/jpeg;base64,AAAA', opacity: 60 })
    expect(validated.payload.settings?.searchEngine).toBe('bing')
  })

  it('兼容旧版 {links, categories, settings} 导出', () => {
    const raw = {
      links: [{ id: '1', title: 'Legacy', url: 'https://legacy.com', categoryId: 'home', timestamp: 1, isDocked: false }],
      categories: [{ id: 'home', name: '首页', icon: 'HomeOutlined', isHome: true }],
      settings: { searchEngine: 'baidu', openInNewTab: false, backgroundColor: '#e6f4ff' },
      exportTime: '2024-01-01T00:00:00.000Z',
      version: '1.0.0',
    }
    const validated = validateImportFile(raw)
    expect(validated.payload.links).toHaveLength(1)
    expect(validated.payload.settings?.searchEngine).toBe('baidu')
    expect(validated.payload.settings?.background?.color).toBe('#e6f4ff')
    expect(validated.warnings.some(w => w.includes('解析') || w.includes('旧版导出格式'))).toBe(true)
  })

  it('丢弃 javascript: 等非法链接并记录警告', () => {
    const validated = validateImportFile({
      app: 'C_TAB', version: 3,
      data: {
        categories: [{ id: 'home', name: '首页', icon: 'HomeOutlined', isHome: true }],
        links: [
          { id: '1', title: 'bad', url: 'javascript:alert(1)', categoryId: 'home' },
          { id: '2', title: 'good', url: 'https://good.com', categoryId: 'home' },
        ],
      },
    })
    expect(validated.payload.links).toHaveLength(1)
    expect(validated.warnings.join('')).toContain('已忽略 1 条')
  })

  it('无法识别的格式抛出错误', () => {
    expect(() => validateImportFile({ hello: 'world' })).toThrow()
    expect(() => validateImportFile(null)).toThrow()
  })
})

describe('applyImport', () => {
  it('append 只新增不重复的链接、分类与会话，保留现有设置', () => {
    const db = seedDb()
    const payload = makePayload({
      categories: [
        { id: 'work', name: '另一个工作', icon: 'StarOutlined' },
        { id: 'life', name: '生活', icon: 'HeartOutlined' },
      ],
      links: [
        payloadLink({ id: 'new-in-work', url: 'https://new.com/', categoryId: 'work' }),
        payloadLink({ id: 'dup-url', url: 'https://a.com', categoryId: 'work' }),
        payloadLink({ id: 'a', url: 'https://another.com/', categoryId: 'home' }),
        payloadLink({ id: 'life-1', url: 'https://life.com/', categoryId: 'life' }),
      ],
      engines: [{ id: 'gh', name: 'GitHub', searchUrl: 'https://github.com/search?q={keyword}' }],
      sessions: [{
        id: 's1', name: '会话', createdAt: 1, updatedAt: 1,
        tabs: [{ title: 'T', url: 'https://t.com/' }],
      }],
    })

    const { db: next, summary } = applyImport(db, payload, 'append')
    expect(next.categories.map(c => c.id)).toContain('life')
    expect(next.categories.find(c => c.id === 'work')?.name).toBe('工作')
    expect(next.links.map(l => l.id)).toEqual(['b', 'a', 'new-in-work', 'life-1'])
    expect(next.links.find(l => l.id === 'life-1')?.categoryId).toBe('life')
    expect(summary.addedLinks).toBe(2)
    expect(summary.skippedLinks).toBe(2)
    expect(summary.addedCategories).toBe(1)
    expect(next.engines.map(e => e.id)).toEqual(['gh'])
    expect(next.sessions).toHaveLength(1)
    expect(next.settings.searchEngine).toBe('bing')
  })

  it('merge 只在新版本更新时覆盖已有链接，按 URL 去重', () => {
    const db = seedDb()
    const payload = makePayload({
      links: [
        payloadLink({ id: 'a', title: '新标题', url: 'https://a.com/', categoryId: 'work', timestamp: 200 }),
        payloadLink({ id: 'b', title: '太旧了', url: 'https://b.com/', categoryId: 'home', timestamp: 50 }),
        payloadLink({ id: 'c', title: 'C', url: 'https://c.com/', categoryId: 'home', timestamp: 200 }),
        payloadLink({ id: 'd', title: '重复URL', url: 'https://c.com', categoryId: 'home', timestamp: 300 }),
      ],
    })

    const { db: next, summary } = applyImport(db, payload, 'merge')
    const a = next.links.find(l => l.id === 'a')!
    expect(a.title).toBe('新标题')
    expect(a.order).toBe(0)
    expect(next.links.find(l => l.id === 'b')?.title).toBe('B')
    expect(next.links.map(l => l.id)).toContain('c')
    expect(next.links.map(l => l.id)).not.toContain('d')
    expect(summary.updatedLinks).toBe(1)
    expect(summary.addedLinks).toBe(1)
    expect(summary.skippedLinks).toBe(2)
    expect(next.settings.searchEngine).toBe('bing')
  })

  it('overwrite 完全替换数据并应用文件内设置', () => {
    const db = seedDb()
    const payload = makePayload({
      categories: [{ id: 'life', name: '生活', icon: 'HeartOutlined' }],
      links: [payloadLink({ id: 'life-1', url: 'https://life.com/', categoryId: 'life' })],
      settings: { ...createEmptyDb().settings, searchEngine: 'baidu', openInNewTab: false, background: { ...createEmptyDb().settings.background, color: '#ffffff' } },
    })
    const { db: next, summary } = applyImport(db, payload, 'overwrite')
    expect(next.categories.map(c => c.id)).toEqual(['home', 'life'])
    expect(next.links.map(l => l.id)).toEqual(['life-1'])
    expect(next.settings.searchEngine).toBe('baidu')
    expect(next.links.find(l => l.id === 'a')).toBeUndefined()
    expect(summary.addedLinks).toBe(1)
    expect(summary.addedCategories).toBe(2)
  })

  it('导出再导入保留新增的设置字段', () => {
    let db = seedDb()
    db = applyCmd(db, {
      type: 'settings/update',
      patch: { theme: 'dark', accent: '#52c41a', density: 'list', focusMode: true, showClock: true, background: { dim: 40, blur: 12 } },
    })
    const validated = validateImportFile(JSON.parse(JSON.stringify(buildExportFile(db))))
    expect(validated.payload.settings).toMatchObject({
      theme: 'dark', accent: '#52c41a', density: 'list', focusMode: true, showClock: true,
    })
    expect(validated.payload.settings?.background).toMatchObject({ dim: 40, blur: 12 })
  })

  it('三种模式都不会改动回收站', () => {
    let db = seedDb()
    db = applyCmd(db, { type: 'link/remove', ids: ['b'] })
    expect(db.trash).toHaveLength(1)
    const payload = makePayload({ links: [payloadLink({ id: 'c', url: 'https://c.com/' })] })
    for (const mode of ['append', 'merge', 'overwrite'] as const) {
      expect(applyImport(db, payload, mode).db.trash).toEqual(db.trash)
    }
  })

  it('previewImport 与 applyImport 的统计一致', () => {
    const db = seedDb()
    const payload = makePayload({ links: [payloadLink({ id: 'c', url: 'https://c.com/' })] })
    expect(previewImport(db, payload, 'append')).toEqual(applyImport(db, payload, 'append').summary)
  })
})
