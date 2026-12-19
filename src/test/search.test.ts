import { describe, it, expect } from 'vitest'
import {
  frequentLinks, looksLikeUrl, matchLinks, parseQuery, recentLinks, splitHighlight,
} from '../utils/search'
import type { SavedLink } from '../types'

const link = (over: Partial<SavedLink>): SavedLink => ({
  id: over.id ?? Math.random().toString(36),
  title: 'untitled',
  url: 'https://example.com/',
  categoryId: 'home',
  timestamp: 1,
  isDocked: false,
  ...over,
})

const links: SavedLink[] = [
  link({ id: 'g1', title: 'GitHub', url: 'https://github.com/', tags: ['dev'], timestamp: 10 }),
  link({ id: 'g2', title: 'My GitHub Notes', url: 'https://notes.example.com/', timestamp: 20 }),
  link({ id: 'g3', title: 'Docs', url: 'https://docs.example.com/git-guide', tags: ['git'], timestamp: 30, isDocked: true }),
  link({ id: 'g4', title: 'Other', url: 'https://other.example.com/', timestamp: 40 }),
  link({ id: 'g5', title: 'React 文档', url: 'https://react.dev/', tags: ['dev', 'doc'], timestamp: 50, uses: 3, lastUsedAt: 1000 }),
  link({ id: 'g6', title: 'Vue 文档', url: 'https://vuejs.org/', tags: ['dev'], timestamp: 60, uses: 9, lastUsedAt: 2000 }),
]

describe('parseQuery', () => {
  it('解析 bang 前缀', () => {
    expect(parseQuery('!gh react hooks')).toMatchObject({ bang: 'gh', text: 'react hooks', raw: '!gh react hooks' })
    expect(parseQuery('!g')).toMatchObject({ bang: 'g', text: '' })
    expect(parseQuery('git')).toMatchObject({ text: 'git' })
    expect(parseQuery('git !g')).toMatchObject({ text: 'git !g' })
  })

  it('解析 tag: 前缀（可与 bang 组合）', () => {
    expect(parseQuery('tag:dev')).toMatchObject({ tag: 'dev', text: '' })
    expect(parseQuery('tag:Dev react')).toMatchObject({ tag: 'dev', text: 'react' })
    expect(parseQuery('!g tag:dev react')).toMatchObject({ bang: 'g', tag: 'dev', text: 'react' })
  })
})

describe('looksLikeUrl', () => {
  it('识别域名与完整地址', () => {
    expect(looksLikeUrl('example.com')).toBe(true)
    expect(looksLikeUrl('https://example.com/a?b=1')).toBe(true)
    expect(looksLikeUrl('docs.example.com/guide')).toBe(true)
  })

  it('普通关键词不算网址', () => {
    expect(looksLikeUrl('git')).toBe(false)
    expect(looksLikeUrl('react hooks')).toBe(false)
    expect(looksLikeUrl('')).toBe(false)
  })
})

describe('matchLinks', () => {
  it('空查询返回空数组', () => {
    expect(matchLinks(links, '')).toEqual([])
    expect(matchLinks(links, '   ')).toEqual([])
  })

  it('标题前缀 > 标签精确 > 标题包含 > URL 匹配', () => {
    const matched = matchLinks(links, 'git').map(item => item.link.id)
    expect(matched).toEqual(['g1', 'g3', 'g2'])
  })

  it('不区分大小写，且只返回命中的链接', () => {
    const matched = matchLinks(links, 'GITHUB').map(item => item.link.id)
    expect(matched).toEqual(['g1', 'g2'])
    expect(matchLinks(links, 'zzz')).toHaveLength(0)
  })

  it('遵守 limit 限制', () => {
    expect(matchLinks(links, 'git', 1)).toHaveLength(1)
    expect(matchLinks(links, 'git', 2).map(i => i.link.id)).toEqual(['g1', 'g3'])
  })

  it('tag: 只按标签过滤，可叠加关键词', () => {
    expect(matchLinks(links, 'tag:dev').map(item => item.link.id)).toEqual(['g6', 'g5', 'g1'])
    expect(matchLinks(links, 'tag:dev 文档').map(item => item.link.id)).toEqual(['g6', 'g5'])
    expect(matchLinks(links, 'tag:none')).toEqual([])
  })
})

describe('recentLinks / frequentLinks', () => {
  it('最近使用按时间降序，没有记录的排除', () => {
    expect(recentLinks(links).map(item => item.id)).toEqual(['g6', 'g5'])
    expect(recentLinks(links, 1).map(item => item.id)).toEqual(['g6'])
  })

  it('常用按次数降序', () => {
    expect(frequentLinks(links).map(item => item.id)).toEqual(['g6', 'g5'])
  })
})

describe('splitHighlight', () => {
  it('切出所有匹配片段（保留原始大小写）', () => {
    expect(splitHighlight('GitHub git', 'git')).toEqual([
      { text: 'Git', match: true },
      { text: 'Hub ', match: false },
      { text: 'git', match: true },
    ])
  })

  it('无查询或无匹配时返回单个普通片段', () => {
    expect(splitHighlight('hello', '')).toEqual([{ text: 'hello', match: false }])
    expect(splitHighlight('hello', 'xyz')).toEqual([{ text: 'hello', match: false }])
  })
})
