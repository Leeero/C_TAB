import { describe, it, expect } from 'vitest'
import { DEFAULT_ACCENT, accentTokens, applyTheme, resolveTheme } from '../utils/theme'

describe('accentTokens', () => {
  it('推导 rgb 三元组与 hover / active', () => {
    const tokens = accentTokens('#1890ff')
    expect(tokens.color).toBe('#1890ff')
    expect(tokens.rgb).toBe('24, 144, 255')
    expect(tokens.hover).toMatch(/^#[0-9a-f]{6}$/)
    expect(tokens.active).toMatch(/^#[0-9a-f]{6}$/)
    expect(tokens.hover).not.toBe(tokens.color)
    expect(tokens.active).not.toBe(tokens.color)
  })

  it('支持三位十六进制与非法值回退', () => {
    expect(accentTokens('#0af').color).toBe('#00aaff')
    expect(accentTokens('not-a-color').color).toBe(DEFAULT_ACCENT)
  })
})

describe('resolveTheme / applyTheme', () => {
  it('显式模式直接返回', () => {
    expect(resolveTheme('light')).toBe('light')
    expect(resolveTheme('dark')).toBe('dark')
  })

  it('跟随系统（测试环境 matchMedia 为 false → light）', () => {
    expect(resolveTheme('system')).toBe('light')
  })

  it('把主题与强调色写到 <html>', () => {
    expect(applyTheme('dark', '#52c41a')).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#52c41a')
    expect(document.documentElement.style.getPropertyValue('--accent-rgb')).toBe('82, 196, 26')

    applyTheme('light', DEFAULT_ACCENT)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe(DEFAULT_ACCENT)
  })
})
