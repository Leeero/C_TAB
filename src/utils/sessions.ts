import type { TabSession, TabSessionTab } from '../types'
import type { GroupColor } from './tabGroups'

async function hasTabGroupsPermission(): Promise<boolean> {
  try {
    if (!chrome.permissions || !chrome.tabGroups) return false
    return await chrome.permissions.contains({ permissions: ['tabGroups'] })
  } catch {
    return false
  }
}

/**
 * 捕获当前窗口的网页标签页，保留固定状态与标签组信息。
 * 仅在拥有 tabGroups 权限时读取分组；否则 group 为 null。
 */
export async function captureCurrentWindowTabs(): Promise<TabSessionTab[]> {
  const tabs = await chrome.tabs.query({ currentWindow: true })
  const groups = new Map<number, { title: string; color: string }>()
  const canReadGroups = await hasTabGroupsPermission()

  if (canReadGroups) {
    const groupIds = Array.from(new Set(
      tabs.map(tab => tab.groupId).filter((id): id is number => typeof id === 'number' && id !== -1)
    ))
    for (const groupId of groupIds) {
      try {
        const group = await chrome.tabGroups.get(groupId)
        groups.set(groupId, { title: group.title || '', color: String(group.color) || 'blue' })
      } catch {
        // 分组可能在查询期间被关闭，忽略
      }
    }
  }

  return tabs
    .filter(tab => typeof tab.url === 'string' && /^https?:\/\//i.test(tab.url))
    .map(tab => {
      const groupId = typeof tab.groupId === 'number' && tab.groupId !== -1 ? tab.groupId : null
      const group = groupId !== null ? groups.get(groupId) : undefined
      return {
        title: tab.title || tab.url || '',
        url: tab.url as string,
        favIconUrl: tab.favIconUrl,
        pinned: Boolean(tab.pinned),
        group: group ? { title: group.title, color: group.color } : null,
      }
    })
}

/**
 * 在新的浏览器窗口里恢复会话：重建标签页、固定状态与标签组。
 */
export async function restoreSession(session: TabSession): Promise<number> {
  const tabs = session.tabs.filter(tab => /^https?:\/\//i.test(tab.url))
  if (tabs.length === 0) return 0

  const [first, ...rest] = tabs
  const createdWindow = await chrome.windows.create({ url: first.url, focused: true })
  const windowId = createdWindow.id
  const tabIds: number[] = []
  if (createdWindow.tabs?.[0]?.id !== undefined) tabIds.push(createdWindow.tabs[0].id)

  const groupBuckets = new Map<string, { title: string; color: string; tabIds: number[] }>()
  const rememberGroup = (tab: TabSessionTab, tabId: number | undefined) => {
    if (tabId === undefined || !tab.group) return
    const key = `${tab.group.title}|${tab.group.color}`
    const bucket = groupBuckets.get(key) ?? { ...tab.group, tabIds: [] }
    bucket.tabIds.push(tabId)
    groupBuckets.set(key, bucket)
  }
  rememberGroup(first, createdWindow.tabs?.[0]?.id)

  for (const tab of rest) {
    try {
      const created = await chrome.tabs.create({
        windowId,
        url: tab.url,
        active: false,
        pinned: Boolean(tab.pinned),
      })
      if (created.id !== undefined) {
        tabIds.push(created.id)
        rememberGroup(tab, created.id)
      }
    } catch (error) {
      console.warn('C_TAB: 恢复标签页失败', tab.url, error)
    }
  }

  if (await hasTabGroupsPermission()) {
    for (const bucket of groupBuckets.values()) {
      if (bucket.tabIds.length === 0) continue
      try {
        const groupId = await chrome.tabs.group({
          tabIds: bucket.tabIds,
          createProperties: windowId !== undefined ? { windowId } : {},
        })
        await chrome.tabGroups.update(groupId, {
          title: bucket.title || undefined,
          color: bucket.color as GroupColor,
        })
      } catch (error) {
        console.warn('C_TAB: 恢复标签组失败', error)
      }
    }
  }

  return tabIds.length
}
