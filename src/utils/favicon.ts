/**
 * 使用 Chrome 内置的 _favicon 接口（需要 manifest 里的 "favicon" 权限）。
 * 由浏览器从本地图标缓存取图，不再把域名发给第三方 favicon 服务。
 */
export function faviconUrlFor(pageUrl: string, size = 32): string {
  try {
    const parsed = new URL(pageUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return ''
    return chrome.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=${size}`)
  } catch {
    return ''
  }
}
