/**
 * 申请可选权限。必须在用户手势（点击等）触发的调用链里第一时间调用。
 * 未授权或 API 不可用时返回 false，由调用方降级处理。
 */
export async function ensurePermission(permission: string): Promise<boolean> {
  try {
    if (!chrome.permissions) return false
    const request: chrome.permissions.Permissions = { permissions: [permission] }
    const granted = await chrome.permissions.contains(request)
    if (granted) return true
    return await chrome.permissions.request(request)
  } catch (error) {
    console.warn('C_TAB: 申请权限失败', permission, error)
    return false
  }
}
