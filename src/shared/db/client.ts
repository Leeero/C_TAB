import { useSyncExternalStore } from 'react'
import type { DbV3, ExportFile, ImportMode, ImportPayload, ImportSummary } from '../../types'
import type { Cmd } from './apply'
import { buildExportFile } from './import'
import { blobToDataUrl, getWallpaperBlob } from '../wallpaper/idb'

interface BackgroundResponse {
  ok: boolean
  error?: string
  db?: DbV3
  summary?: ImportSummary
  data?: unknown
}

let snapshot: DbV3 | null = null
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach(listener => listener())
}

function applySnapshot(db: DbV3 | null | undefined): void {
  if (!db) return
  if (snapshot && snapshot.rev === db.rev) return
  snapshot = db
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): DbV3 | null {
  return snapshot
}

/** 页面侧读取数据库（会更新本页 store） */
export async function refreshDb(): Promise<DbV3 | null> {
  try {
    const response = (await chrome.runtime.sendMessage({ type: 'db/get' })) as BackgroundResponse | undefined
    if (response?.ok && response.db) {
      applySnapshot(response.db)
      return response.db
    }
  } catch (error) {
    console.error('C_TAB: 读取数据失败', error)
  }
  return snapshot
}

/** 页面侧唯一写入口：发命令给 background 串行执行 */
export async function mutate(cmd: Cmd): Promise<DbV3> {
  const response = (await chrome.runtime.sendMessage({ type: 'db/dispatch', cmd })) as BackgroundResponse | undefined
  if (!response?.ok || !response.db) {
    throw new Error(response?.error || '操作失败，后台未响应')
  }
  applySnapshot(response.db)
  return response.db
}

export async function importDb(
  mode: ImportMode,
  payload: ImportPayload,
  wallpaperDataUrl?: string,
  wallpaperOpacity?: number
): Promise<{ db: DbV3; summary: ImportSummary }> {
  const response = (await chrome.runtime.sendMessage({
    type: 'import/run',
    mode,
    payload,
    wallpaperDataUrl,
    wallpaperOpacity,
  })) as BackgroundResponse | undefined
  if (!response?.ok || !response.db || !response.summary) {
    throw new Error(response?.error || '导入失败，后台未响应')
  }
  applySnapshot(response.db)
  return { db: response.db, summary: response.summary }
}

export async function saveWallpaper(dataUrl: string, opacity: number): Promise<DbV3> {
  const response = (await chrome.runtime.sendMessage({
    type: 'wallpaper/save',
    dataUrl,
    opacity,
  })) as BackgroundResponse | undefined
  if (!response?.ok || !response.db) throw new Error(response?.error || '保存背景失败')
  applySnapshot(response.db)
  return response.db
}

export async function removeWallpaper(): Promise<DbV3> {
  const response = (await chrome.runtime.sendMessage({ type: 'wallpaper/remove' })) as BackgroundResponse | undefined
  if (!response?.ok || !response.db) throw new Error(response?.error || '恢复默认背景失败')
  applySnapshot(response.db)
  return response.db
}

export async function exportAll(): Promise<ExportFile> {
  const db = snapshot ?? (await refreshDb())
  if (!db) throw new Error('数据尚未加载')
  let wallpaper: { dataUrl: string; opacity: number } | undefined
  if (db.settings.background.kind === 'image') {
    const blob = await getWallpaperBlob()
    if (blob) {
      wallpaper = {
        dataUrl: await blobToDataUrl(blob),
        opacity: db.settings.background.opacity,
      }
    }
  }
  return buildExportFile(db, wallpaper)
}

export function useDb(): DbV3 | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export { getSnapshot as getDbSnapshot }

try {
  chrome.runtime.onMessage.addListener(message => {
    if ((message as { type?: string } | undefined)?.type === 'db/changed') {
      void refreshDb()
    }
    return false
  })
} catch {
  // 非扩展环境（单测）忽略
}
