import type { DbV3, ImportMode, ImportSummary } from '../types'
import { applyCmd, isCmd } from '../shared/db/apply'
import { applyImport, validateImportFile } from '../shared/db/import'
import { loadLegacyDb } from '../shared/db/legacy'
import {
  DB_KEY,
  SESSION_PENDING_KEY,
  createEmptyDb,
  isRecord,
  normalizeDb,
  purgeExpiredTrash,
} from '../shared/db/schema'
import { dataUrlToBlob, deleteWallpaperBlob, putWallpaperBlob } from '../shared/wallpaper/idb'

/* ─────────────────────────────────────────────────────────────
 * 权威数据层：background 是唯一写入者
 * 所有页面（newtab / popup）只能通过消息读取快照或提交命令。
 * ───────────────────────────────────────────────────────────── */

let db: DbV3 | null = null
let queue: Promise<void> = Promise.resolve()

async function ensureDb(): Promise<DbV3> {
  if (db) return db
  try {
    const stored = (await chrome.storage.local.get(DB_KEY)) as Record<string, unknown>
    if (stored[DB_KEY]) {
      db = purgeExpiredTrash(normalizeDb(stored[DB_KEY]), Date.now())
      return db
    }
  } catch (error) {
    console.warn('C_TAB: 读取本地数据库失败，尝试迁移旧数据', error)
  }
  const migrated = await loadLegacyDb().catch(error => {
    console.warn('C_TAB: 旧数据迁移失败，使用空数据库', error)
    return createEmptyDb()
  })
  db = migrated
  await chrome.storage.local.set({ [DB_KEY]: db })
  return db
}

/** 串行执行所有写操作，避免并发读改写造成丢更新 */
function withDb<T>(job: (current: DbV3) => Promise<T> | T): Promise<T> {
  const run = queue.then(async () => {
    const current = await ensureDb()
    return job(current)
  })
  queue = run.then(() => undefined, () => undefined)
  return run
}

async function commit(next: DbV3): Promise<DbV3> {
  const normalized = normalizeDb(next)
  db = normalized
  await chrome.storage.local.set({ [DB_KEY]: normalized })
  try {
    await chrome.runtime.sendMessage({ type: 'db/changed', rev: normalized.rev })
  } catch {
    // 没有打开的接收端时会 reject，忽略
  }
  return normalized
}

function dispatchCmd(command: unknown): Promise<DbV3> {
  return withDb(async loaded => {
    if (!isCmd(command)) throw new Error('无效的命令')
    const current = purgeExpiredTrash(loaded, Date.now())
    const next = applyCmd(current, command)
    return commit(next)
  })
}

function clampOpacity(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : 100
}

function runImport(message: Record<string, unknown>): Promise<{ db: DbV3; summary: ImportSummary }> {
  const mode: ImportMode = message.mode === 'overwrite' || message.mode === 'append' || message.mode === 'merge'
    ? message.mode
    : 'merge'
  const validated = validateImportFile({
    app: 'C_TAB',
    version: 3,
    data: message.payload,
    wallpaper: typeof message.wallpaperDataUrl === 'string'
      ? { dataUrl: message.wallpaperDataUrl, opacity: message.wallpaperOpacity }
      : undefined,
  })

  return withDb(async current => {
    const result = applyImport(current, validated.payload, mode)
    let next: DbV3 = { ...result.db, rev: current.rev + 1 }

    // 追加/合并时只在当前没有背景图的情况下采用文件里的背景图，避免覆盖用户现有背景
    const shouldApplyWallpaper = Boolean(validated.wallpaper) &&
      (mode === 'overwrite' || current.settings.background.kind !== 'image')

    if (shouldApplyWallpaper && validated.wallpaper) {
      try {
        await putWallpaperBlob(dataUrlToBlob(validated.wallpaper.dataUrl))
        next = {
          ...next,
          settings: {
            ...next.settings,
            background: {
              ...next.settings.background,
              kind: 'image',
              opacity: clampOpacity(validated.wallpaper.opacity),
              updatedAt: Date.now(),
            },
          },
        }
      } catch (error) {
        console.warn('C_TAB: 导入背景图失败', error)
      }
    } else if (mode === 'overwrite') {
      await deleteWallpaperBlob()
      next = {
        ...next,
        settings: {
          ...next.settings,
          background: { kind: 'color', color: '', opacity: 100, dim: 20, blur: 0, updatedAt: Date.now() },
        },
      }
    }

    const saved = await commit(next)
    return { db: saved, summary: result.summary }
  })
}

function saveWallpaperMessage(dataUrl: unknown, opacity: unknown): Promise<DbV3> {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return Promise.reject(new Error('无效的图片数据'))
  }
  return withDb(async current => {
    await putWallpaperBlob(dataUrlToBlob(dataUrl))
    return commit({
      ...current,
      rev: current.rev + 1,
      settings: {
        ...current.settings,
        background: {
          ...current.settings.background,
          kind: 'image',
          opacity: clampOpacity(opacity),
          updatedAt: Date.now(),
        },
      },
    })
  })
}

function removeWallpaperMessage(): Promise<DbV3> {
  return withDb(async current => {
    await deleteWallpaperBlob()
    return commit({
      ...current,
      rev: current.rev + 1,
      settings: {
        ...current.settings,
        background: { kind: 'color', color: '', opacity: 100, dim: 20, blur: 0, updatedAt: Date.now() },
      },
    })
  })
}

/* ── 消息路由 ─────────────────────────────────────────────── */

const HANDLED_MESSAGES = new Set([
  'db/get',
  'db/dispatch',
  'import/run',
  'wallpaper/save',
  'wallpaper/remove',
  'pending-save/consume',
])

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  const type = isRecord(message) && typeof message.type === 'string' ? message.type : ''
  if (!HANDLED_MESSAGES.has(type)) return false

  const respond = async (): Promise<void> => {
    try {
      if (type === 'db/get') {
        const current = await withDb(value => value)
        sendResponse({ ok: true, db: current })
      } else if (type === 'db/dispatch') {
        const next = await dispatchCmd((message as Record<string, unknown>).cmd)
        sendResponse({ ok: true, db: next })
      } else if (type === 'import/run') {
        const result = await runImport(message as Record<string, unknown>)
        sendResponse({ ok: true, ...result })
      } else if (type === 'wallpaper/save') {
        const payload = message as Record<string, unknown>
        const next = await saveWallpaperMessage(payload.dataUrl, payload.opacity)
        sendResponse({ ok: true, db: next })
      } else if (type === 'wallpaper/remove') {
        const next = await removeWallpaperMessage()
        sendResponse({ ok: true, db: next })
      } else if (type === 'pending-save/consume') {
        const stored = (await chrome.storage.session.get(SESSION_PENDING_KEY)) as Record<string, unknown>
        const data = stored[SESSION_PENDING_KEY] ?? null
        if (data) await chrome.storage.session.remove(SESSION_PENDING_KEY)
        sendResponse({ ok: true, data })
      }
    } catch (error) {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  }
  void respond()
  return true
})

/* ── 右键菜单 / 快捷键 ───────────────────────────────────── */

function createContextMenus(): void {
  if (!chrome.contextMenus) return
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'save-to-ctab',
      title: '保存到 C_TAB',
      contexts: ['page', 'link'],
    })
  })
}

async function openSavePopup(data: { url: string; title: string }): Promise<void> {
  try {
    await chrome.storage.session.set({ [SESSION_PENDING_KEY]: data })
  } catch (error) {
    console.warn('C_TAB: 写入待保存数据失败', error)
  }

  const actionWithPopup = chrome.action as unknown as { openPopup?: () => Promise<void> }
  if (typeof actionWithPopup.openPopup === 'function') {
    try {
      await actionWithPopup.openPopup()
      return
    } catch {
      // 旧版 Chrome 或受限环境，走独立小窗口
    }
  }
  try {
    await chrome.windows.create({
      url: chrome.runtime.getURL('popup.html?standalone=1'),
      type: 'popup',
      width: 380,
      height: 560,
    })
  } catch (error) {
    console.warn('C_TAB: 打开保存窗口失败', error)
  }
}

chrome.runtime.onInstalled.addListener(() => {
  createContextMenus()
  void withDb(() => undefined).catch(() => {})
})

chrome.runtime.onStartup?.addListener(() => {
  void withDb(() => undefined).catch(() => {})
})

if (chrome.contextMenus?.onClicked) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== 'save-to-ctab') return
    const url = info.linkUrl || info.pageUrl || tab?.url || ''
    if (!/^https?:\/\//i.test(url)) return
    const title = info.linkUrl ? (info.selectionText || '') : (tab?.title || '')
    void openSavePopup({ url, title })
  })
}

if (chrome.commands?.onCommand) {
  chrome.commands.onCommand.addListener(command => {
    if (command === 'open-search') {
      void chrome.tabs.create({ url: chrome.runtime.getURL('index.html') })
      return
    }
    if (command === 'quick-save') {
      void chrome.tabs.query({ active: true, currentWindow: true }).then(tabs => {
        const tab = tabs[0]
        if (!tab?.url || !/^https?:\/\//i.test(tab.url)) return
        void openSavePopup({ url: tab.url, title: tab.title || '' })
      })
    }
  })
}

// Service Worker 唤醒时预热数据库（迁移/加载）
void withDb(() => undefined).catch(error => {
  console.warn('C_TAB: 初始化数据库失败', error)
})
