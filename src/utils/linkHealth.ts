import type { HealthRecord, SavedLink } from '../types'
import { HEALTH_KEY } from '../shared/db/schema'

const CHECK_INTERVAL = 24 * 60 * 60 * 1000
const CONCURRENCY = 4
const TIMEOUT_MS = 8000

export type HealthMap = Record<string, HealthRecord>

export async function loadHealthRecords(): Promise<HealthMap> {
  try {
    const stored = (await chrome.storage.local.get(HEALTH_KEY)) as Record<string, unknown>
    const list = stored[HEALTH_KEY]
    if (!Array.isArray(list)) return {}
    const map: HealthMap = {}
    for (const item of list) {
      if (typeof item !== 'object' || item === null) continue
      const record = item as Partial<HealthRecord>
      if (typeof record.url !== 'string') continue
      if (record.status !== 'ok' && record.status !== 'error') continue
      map[record.url] = {
        url: record.url,
        status: record.status,
        lastChecked: typeof record.lastChecked === 'number' ? record.lastChecked : 0,
      }
    }
    return map
  } catch {
    return {}
  }
}

async function saveHealthRecords(map: HealthMap): Promise<void> {
  try {
    await chrome.storage.local.set({ [HEALTH_KEY]: Object.values(map) })
  } catch (error) {
    console.warn('C_TAB: 保存链接检测结果失败', error)
  }
}

/**
 * 用 no-cors HEAD 请求判断“网络是否可达”。
 * 响应是不透明的（读不到状态码），因此只能区分 resolve / reject；
 * 服务器返回 4xx/5xx 仍算可达，不会误报为失效。
 */
async function checkSingleLink(url: string): Promise<HealthRecord> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      redirect: 'follow',
      signal: controller.signal,
    })
    return { url, status: 'ok', lastChecked: Date.now() }
  } catch {
    return { url, status: 'error', lastChecked: Date.now() }
  } finally {
    clearTimeout(timeout)
  }
}

export interface CheckLinksOptions {
  onProgress?: (checked: number, total: number) => void
  force?: boolean
}

/**
 * 批量检测链接可达性：24 小时内检测过的链接跳过（force 时全部重测），
 * 限制 4 个并发并每 5 条落盘一次。
 */
export async function checkAllLinks(
  links: SavedLink[],
  options: CheckLinksOptions = {}
): Promise<HealthMap> {
  const records = await loadHealthRecords()
  const now = Date.now()
  const uniqueLinks = Array.from(new Map(links.map(link => [link.url, link])).values())
  const toCheck = uniqueLinks.filter(link => {
    const record = records[link.url]
    return options.force || !record || now - record.lastChecked > CHECK_INTERVAL
  })

  const total = toCheck.length
  options.onProgress?.(0, total)
  if (total === 0) return records

  let cursor = 0
  let checked = 0
  const worker = async (): Promise<void> => {
    while (cursor < total) {
      const index = cursor++
      const link = toCheck[index]
      const record = await checkSingleLink(link.url)
      records[link.url] = record
      checked++
      options.onProgress?.(checked, total)
      if (checked % 5 === 0) await saveHealthRecords(records)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, total) }, () => worker())
  )
  await saveHealthRecords(records)
  return records
}
