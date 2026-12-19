import { describe, it, expect } from 'vitest'
import { bangShortcuts, builtinSearchEngines, getSearchUrl, resolveEngineForQuery } from '../config/searchEngines'

describe('searchEngines', () => {
  it('should have 3 builtin engines', () => {
    expect(builtinSearchEngines).toHaveLength(3)
  })

  it('should include google, baidu, bing', () => {
    const ids = builtinSearchEngines.map(e => e.id)
    expect(ids).toContain('google')
    expect(ids).toContain('baidu')
    expect(ids).toContain('bing')
  })

  it('getSearchUrl should return google by default', () => {
    const url = getSearchUrl('nonexistent', 'test')
    expect(url).toContain('google.com')
    expect(url).toContain(encodeURIComponent('test'))
  })

  it('getSearchUrl should use correct engine', () => {
    const url = getSearchUrl('baidu', 'hello')
    expect(url).toContain('baidu.com')
    expect(url).toContain(encodeURIComponent('hello'))
  })

  it('getSearchUrl should handle custom engines', () => {
    const custom = [{ id: 'custom', name: 'Custom', searchUrl: 'https://example.com/search?q={keyword}' }]
    const url = getSearchUrl('custom', 'query', custom)
    expect(url).toBe('https://example.com/search?q=query')
  })

  it('bang 快捷前缀覆盖当前引擎，未知前缀回退', () => {
    expect(getSearchUrl('google', 'react', [], 'gh')).toBe('https://github.com/search?q=react')
    expect(getSearchUrl('baidu', 'react', [], 'yt')).toContain('youtube.com')
    expect(getSearchUrl('baidu', 'react', [], 'unknown')).toContain('baidu.com')
    expect(resolveEngineForQuery('google', [], 'bd').name).toBe('百度')
    expect(Object.keys(bangShortcuts)).toEqual(expect.arrayContaining(['g', 'b', 'bd', 'gh', 'yt']))
  })

  it('关键词会被 URL 编码', () => {
    expect(getSearchUrl('google', 'a b&c')).toBe('https://www.google.com/search?q=a%20b%26c')
  })
})
