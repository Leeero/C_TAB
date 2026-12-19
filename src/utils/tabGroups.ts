import type { Category, SavedLink } from '../types'

export type GroupColor = 'grey' | 'blue' | 'red' | 'yellow' | 'green' | 'pink' | 'purple' | 'cyan' | 'orange'

interface GroupColorOption {
  name: GroupColor
  hex: string
}

const GROUP_COLORS: GroupColorOption[] = [
  { name: 'grey', hex: '#5f6368' },
  { name: 'blue', hex: '#1a73e8' },
  { name: 'red', hex: '#d93025' },
  { name: 'yellow', hex: '#f9ab00' },
  { name: 'green', hex: '#188038' },
  { name: 'pink', hex: '#d01884' },
  { name: 'purple', hex: '#a142f4' },
  { name: 'cyan', hex: '#007b83' },
  { name: 'orange', hex: '#fa903e' },
]

function parseHex(hex: string): [number, number, number] | null {
  const value = hex.replace('#', '')
  if (!/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) return null
  const full = value.length === 3 ? value.split('').map(char => char + char).join('') : value
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ]
}

/** 取与分类颜色最接近的 Chrome 标签组预设色 */
export function closestGroupColor(hex?: string): GroupColor {
  const rgb = hex ? parseHex(hex) : null
  if (!rgb) return 'blue'
  let best = GROUP_COLORS[1]
  let bestDistance = Number.MAX_SAFE_INTEGER
  for (const option of GROUP_COLORS) {
    const target = parseHex(option.hex)
    if (!target) continue
    const distance = (rgb[0] - target[0]) ** 2 + (rgb[1] - target[1]) ** 2 + (rgb[2] - target[2]) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      best = option
    }
  }
  return best.name
}

/** 在标签组中打开某个分类的所有链接；没有 tabGroups 权限时降级为普通标签页 */
export async function openCategoryAsTabGroup(category: Category, links: SavedLink[]): Promise<number> {
  const sorted = [...links].sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER))
  if (sorted.length === 0) return 0

  const tabIds: number[] = []
  for (const link of sorted) {
    try {
      const tab = await chrome.tabs.create({ url: link.url, active: false })
      if (tab.id !== undefined) tabIds.push(tab.id)
    } catch (error) {
      console.warn('C_TAB: 打开标签页失败', link.url, error)
    }
  }
  if (tabIds.length <= 1) return tabIds.length

  let canGroup = false
  try {
    canGroup = Boolean(
      chrome.permissions && chrome.tabGroups &&
      await chrome.permissions.contains({ permissions: ['tabGroups'] })
    )
  } catch {
    canGroup = false
  }
  if (!canGroup) return tabIds.length

  try {
    const groupId = await chrome.tabs.group({ tabIds })
    await chrome.tabGroups.update(groupId, {
      title: category.name,
      color: closestGroupColor(category.color),
      collapsed: false,
    })
  } catch (error) {
    console.warn('C_TAB: 创建标签组失败', error)
  }
  return tabIds.length
}
