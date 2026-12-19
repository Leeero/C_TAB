import type { Category, DbV3, SavedLink } from '../types'
import { normalizeUrl, titleFromUrl, urlKey } from '../shared/db/schema'

export interface BookmarkImportResult {
  categories: Category[]
  links: SavedLink[]
}

/**
 * 从 Chrome 书签栏导入：文件夹变成分类，已存在的 URL 跳过。
 * 仅返回待新增的条目，由调用方通过一条 items/restore 命令写入。
 */
export async function importFromBookmarks(db: DbV3): Promise<BookmarkImportResult> {
  const tree = await chrome.bookmarks.getTree()
  const bar = tree[0]?.children?.find(node => node.id === '1') ?? tree[0]?.children?.[0]
  if (!bar) return { categories: [], links: [] }

  const existingCategoryIds = new Set(db.categories.map(c => c.id))
  const existingUrls = new Set(db.links.map(l => urlKey(l.url)))
  const existingKeys = new Set(db.links.map(l => `${l.categoryId}|${urlKey(l.url)}`))
  const categories: Category[] = []
  const links: SavedLink[] = []
  let linkOrder = db.links.reduce((max, l) => Math.max(max, l.order ?? -1), -1) + 1

  const processNode = (node: chrome.bookmarks.BookmarkTreeNode, parentCategoryId: string): void => {
    for (const child of node.children ?? []) {
      if (child.url) {
        const url = normalizeUrl(child.url)
        if (!url) continue
        const key = `${parentCategoryId}|${urlKey(url)}`
        if (existingUrls.has(urlKey(url)) || existingKeys.has(key)) continue
        existingKeys.add(key)
        links.push({
          id: `bm_${child.id}`,
          title: (child.title || titleFromUrl(url)).slice(0, 120),
          url,
          categoryId: parentCategoryId,
          timestamp: child.dateAdded ?? Date.now(),
          isDocked: false,
          order: linkOrder++,
        })
      } else if (child.id !== bar.id) {
        const categoryId = `bm_folder_${child.id}`
        if (!existingCategoryIds.has(categoryId)) {
          existingCategoryIds.add(categoryId)
          categories.push({
            id: categoryId,
            name: (child.title || '未命名文件夹').slice(0, 30),
            icon: 'FolderOutlined',
            isHome: false,
            order: db.categories.length + categories.length,
          })
        }
        processNode(child, categoryId)
      } else {
        processNode(child, parentCategoryId)
      }
    }
  }

  processNode(bar, 'home')
  return { categories, links }
}

/**
 * 幂等地导出到书签栏的 "C_TAB Bookmarks" 文件夹：
 * 同一分类文件夹里 URL 已存在的书签不会重复创建，可放心重复点击。
 */
export async function exportToBookmarks(db: DbV3): Promise<{ created: number; skipped: number }> {
  const roots = await chrome.bookmarks.getTree()
  const bar = roots[0]?.children?.find(node => node.id === '1') ?? roots[0]?.children?.[0]
  if (!bar) return { created: 0, skipped: 0 }

  const barChildren = await chrome.bookmarks.getChildren(bar.id)
  let rootFolder = barChildren.find(child => !child.url && child.title === 'C_TAB Bookmarks')
  if (!rootFolder) {
    rootFolder = await chrome.bookmarks.create({ parentId: bar.id, title: 'C_TAB Bookmarks' })
  }

  let created = 0
  let skipped = 0
  const rootChildren = await chrome.bookmarks.getChildren(rootFolder.id)

  for (const category of db.categories) {
    const categoryLinks = db.links.filter(link => link.categoryId === category.id)
    if (categoryLinks.length === 0) continue

    const folderTitle = category.name.slice(0, 60)
    let folder = rootChildren.find(child => !child.url && child.title === folderTitle)
    if (!folder) {
      folder = await chrome.bookmarks.create({ parentId: rootFolder.id, title: folderTitle })
      rootChildren.push(folder)
    }

    const existingChildren = await chrome.bookmarks.getChildren(folder.id)
    const existingKeys = new Set(
      existingChildren
        .filter(child => typeof child.url === 'string')
        .map(child => urlKey(child.url as string))
    )

    for (const link of categoryLinks) {
      const key = urlKey(link.url)
      if (existingKeys.has(key)) {
        skipped++
        continue
      }
      try {
        await chrome.bookmarks.create({ parentId: folder.id, title: link.title, url: link.url })
        existingKeys.add(key)
        created++
      } catch (error) {
        console.warn('C_TAB: 写入书签失败', link.url, error)
        skipped++
      }
    }
  }

  return { created, skipped }
}
