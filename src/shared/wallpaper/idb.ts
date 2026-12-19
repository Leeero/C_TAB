const DB_NAME = 'ctab-wallpaper'
const STORE_NAME = 'blobs'
const BLOB_KEY = 'current'
const DB_VERSION = 1

function openWallpaperDb(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

/** 背景图以 Blob 形式放 IndexedDB，避免 data URL 占用扩展存储配额 */
export async function putWallpaperBlob(blob: Blob): Promise<void> {
  const db = await openWallpaperDb()
  if (!db) throw new Error('当前环境不支持 IndexedDB')
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(blob, BLOB_KEY)
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error ?? new Error('保存背景图失败'))
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error ?? new Error('保存背景图被中止'))
    }
  })
}

export async function getWallpaperBlob(): Promise<Blob | null> {
  const db = await openWallpaperDb()
  if (!db) return null
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const request = tx.objectStore(STORE_NAME).get(BLOB_KEY)
      request.onsuccess = () => {
        db.close()
        resolve(request.result instanceof Blob ? request.result : null)
      }
      request.onerror = () => {
        db.close()
        resolve(null)
      }
    } catch {
      db.close()
      resolve(null)
    }
  })
}

export async function deleteWallpaperBlob(): Promise<void> {
  const db = await openWallpaperDb()
  if (!db) return
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(BLOB_KEY)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
      tx.onabort = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

/** data URL -> Blob（Service Worker 里没有 FileReader，这里手写解码） */
export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^,;]+)?(;[^,]*)?,(.*)$/s.exec(dataUrl)
  if (!match) throw new Error('无效的图片数据')
  const mime = match[1] || 'image/jpeg'
  const isBase64 = (match[2] ?? '').includes(';base64')
  const payload = match[3]
  if (!isBase64) {
    return new Blob([decodeURIComponent(payload)], { type: mime })
  }
  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** Blob -> data URL（仅页面环境使用） */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('读取图片失败'))
    reader.readAsDataURL(blob)
  })
}
