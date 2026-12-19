import type { SearchEngine } from '../types'

export const builtinSearchEngines: SearchEngine[] = [
  { id: 'google', name: 'Google', searchUrl: 'https://www.google.com/search?q={keyword}', isBuiltin: true },
  { id: 'baidu', name: '百度', searchUrl: 'https://www.baidu.com/s?wd={keyword}', isBuiltin: true },
  { id: 'bing', name: 'Bing', searchUrl: 'https://www.bing.com/search?q={keyword}', isBuiltin: true },
]

/** `!g`、`!gh` 之类的快捷前缀，独立于用户自定义引擎 */
export const bangShortcuts: Record<string, SearchEngine> = {
  g: { id: 'google', name: 'Google', searchUrl: 'https://www.google.com/search?q={keyword}' },
  b: { id: 'bing', name: 'Bing', searchUrl: 'https://www.bing.com/search?q={keyword}' },
  bd: { id: 'baidu', name: '百度', searchUrl: 'https://www.baidu.com/s?wd={keyword}' },
  gh: { id: 'bang_github', name: 'GitHub', searchUrl: 'https://github.com/search?q={keyword}' },
  yt: { id: 'bang_youtube', name: 'YouTube', searchUrl: 'https://www.youtube.com/results?search_query={keyword}' },
}

export function resolveEngine(engineId: string, customEngines: SearchEngine[] = []): SearchEngine {
  const all = [...builtinSearchEngines, ...customEngines]
  return all.find(engine => engine.id === engineId) ?? builtinSearchEngines[0]
}

export function resolveEngineForQuery(
  engineId: string,
  customEngines: SearchEngine[] = [],
  bang?: string
): SearchEngine {
  if (bang && bangShortcuts[bang]) return bangShortcuts[bang]
  return resolveEngine(engineId, customEngines)
}

export const getSearchUrl = (
  engineId: string,
  keyword: string,
  customEngines: SearchEngine[] = [],
  bang?: string
): string => {
  const engine = resolveEngineForQuery(engineId, customEngines, bang)
  return engine.searchUrl.replace('{keyword}', encodeURIComponent(keyword))
}
