import type { SavedLink } from '../types'

export interface LinkMatch {
  link: SavedLink
  score: number
}

export interface ParsedQuery {
  /** 原始输入（去首尾空格） */
  raw: string
  /** 去掉 bang / tag 前缀后的关键词 */
  text: string
  /** `tag:xxx` 中的标签（小写） */
  tag?: string
  /** `!g` 之类的搜索引擎快捷前缀（小写） */
  bang?: string
}

const BANG_WITH_TEXT = /^!([a-z0-9]{1,6})\s+([\s\S]*)$/i
const BANG_ONLY = /^!([a-z0-9]{1,6})$/i
const TAG_PREFIX = /^tag:(\S+)\s*([\s\S]*)$/i
const URL_LIKE = /^(https?:\/\/[^\s]+|[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?)$/i

/** 解析 `!bang`、`tag:xxx` 前缀与剩余关键词 */
export function parseQuery(raw: string): ParsedQuery {
  let text = raw.trim()
  let bang: string | undefined

  const bangWithText = BANG_WITH_TEXT.exec(text)
  if (bangWithText) {
    bang = bangWithText[1].toLowerCase()
    text = bangWithText[2].trim()
  } else {
    const bangOnly = BANG_ONLY.exec(text)
    if (bangOnly) {
      bang = bangOnly[1].toLowerCase()
      text = ''
    }
  }

  let tag: string | undefined
  const tagMatch = TAG_PREFIX.exec(text)
  if (tagMatch) {
    tag = tagMatch[1].toLowerCase()
    text = tagMatch[2].trim()
  }

  return { raw: raw.trim(), text, tag, bang }
}

/** 判断输入是否像一个网址（用于回车直接打开） */
export function looksLikeUrl(text: string): boolean {
  const value = text.trim()
  if (!value || /\s/.test(value)) return false
  return URL_LIKE.test(value)
}

/**
 * 本地链接匹配：标题 > 标签 > URL > 备注；结果按分数降序，同分时新保存的在前。
 * 支持 `tag:xxx` 过滤；仅负责排序，不做高亮渲染。
 */
export function matchLinks(links: SavedLink[], query: string, limit = 8): LinkMatch[] {
  const { text, tag } = parseQuery(query)
  const pool = tag
    ? links.filter(link => link.tags?.some(item => item.toLowerCase() === tag))
    : links

  if (!text) {
    return tag
      ? [...pool]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, limit)
        .map(link => ({ link, score: 0 }))
      : []
  }

  const q = text.toLowerCase()
  const results: LinkMatch[] = []
  for (const link of pool) {
    const title = link.title.toLowerCase()
    const url = link.url.toLowerCase()
    let score = 0

    if (title === q) score = Math.max(score, 120)
    else if (title.startsWith(q)) score = Math.max(score, 100)
    else if (title.includes(q)) score = Math.max(score, 70)

    for (const item of link.tags ?? []) {
      const value = item.toLowerCase()
      if (value === q) score = Math.max(score, 90)
      else if (value.startsWith(q)) score = Math.max(score, 65)
      else if (value.includes(q)) score = Math.max(score, 45)
    }

    if (url.includes(q)) score = Math.max(score, 35)
    if (link.description && link.description.toLowerCase().includes(q)) score = Math.max(score, 25)

    if (score > 0) results.push({ link, score: score + (link.isDocked ? 3 : 0) })
  }

  return results
    .sort((a, b) => b.score - a.score || b.link.timestamp - a.link.timestamp)
    .slice(0, limit)
}

/** 最近使用过的链接（按最后使用时间降序），没有使用记录的不会返回 */
export function recentLinks(links: SavedLink[], limit = 6): SavedLink[] {
  return links
    .filter(link => typeof link.lastUsedAt === 'number')
    .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) || (b.uses ?? 0) - (a.uses ?? 0))
    .slice(0, limit)
}

/** 使用次数最多的链接 */
export function frequentLinks(links: SavedLink[], limit = 6): SavedLink[] {
  return links
    .filter(link => (link.uses ?? 0) > 0)
    .sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0) || (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))
    .slice(0, limit)
}

export interface HighlightSegment {
  text: string
  match: boolean
}

/** 按查询词（不区分大小写）把文本切成高亮片段，用于搜索结果高亮 */
export function splitHighlight(text: string, query: string): HighlightSegment[] {
  const q = query.trim()
  if (!q) return [{ text, match: false }]
  const lowerText = text.toLowerCase()
  const lowerQuery = q.toLowerCase()
  const segments: HighlightSegment[] = []
  let cursor = 0
  while (cursor < text.length) {
    const index = lowerText.indexOf(lowerQuery, cursor)
    if (index === -1) {
      segments.push({ text: text.slice(cursor), match: false })
      break
    }
    if (index > cursor) segments.push({ text: text.slice(cursor, index), match: false })
    segments.push({ text: text.slice(index, index + q.length), match: true })
    cursor = index + q.length
  }
  return segments.length > 0 ? segments : [{ text, match: false }]
}
