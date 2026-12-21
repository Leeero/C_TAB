import { describe, it, expect } from 'vitest'
import { DEFAULT_ACCENT, accentTokens, applyTheme, resolveEffectiveTheme, resolveTheme } from '../utils/theme'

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
    // 浅色下主按钮白字；深色下也保持白字，避免深字压在强调色上对比度不足
    expect(document.documentElement.style.getPropertyValue('--accent-contrast')).toBe('#ffffff')
  })

  it('深色主题下主按钮对比度 ≥ 4.5（六个强调色 + 白字）', () => {
    const presets = ['#3a5bc7', '#2c7a58', '#b06236', '#6b4fbb', '#b0475c', '#2f7a8c']
    const lum = (hex: string) => {
      const rgb = hex.replace('#', '').match(/../g)!.map(part => parseInt(part, 16) / 255)
      const lin = rgb.map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
    }
    for (const accent of presets) {
      applyTheme('dark', accent)
      const bg = document.documentElement.style.getPropertyValue('--accent')
      const contrast = (1 + 0.05) / (lum(bg) + 0.05)
      expect(contrast).toBeGreaterThanOrEqual(4.5)
      expect(document.documentElement.style.getPropertyValue('--accent-contrast')).toBe('#ffffff')
    }
  })

  it('纯色背景按亮度决定实际明暗 token', () => {
    expect(resolveEffectiveTheme('light', '#141414')).toBe('dark')
    expect(resolveEffectiveTheme('dark', '#ffffff')).toBe('light')
    expect(resolveEffectiveTheme('light', '#e8eef7')).toBe('light')
    expect(resolveEffectiveTheme('light', '')).toBe('light')
    expect(applyTheme('light', DEFAULT_ACCENT, '#141414')).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
