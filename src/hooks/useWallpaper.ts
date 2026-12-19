import { useEffect, useState } from 'react'
import type { BackgroundSettings } from '../types'
import { getWallpaperBlob } from '../shared/wallpaper/idb'

/**
 * 当背景设置为 image 时，从 IndexedDB 读取 Blob 并生成临时 object URL。
 * 通过 background.updatedAt 感知图片替换。
 */
export function useWallpaper(background: BackgroundSettings | undefined): string {
  const [url, setUrl] = useState('')
  const kind = background?.kind
  const updatedAt = background?.updatedAt

  useEffect(() => {
    let cancelled = false
    let objectUrl = ''

    if (kind !== 'image') {
      setUrl('')
      return
    }

    void getWallpaperBlob()
      .then(blob => {
        if (cancelled || !blob) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(error => console.error('C_TAB: 加载背景图失败', error))

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [kind, updatedAt])

  return url
}
