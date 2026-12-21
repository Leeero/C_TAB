import type { ThemeMode } from '../types'

export const DEFAULT_ACCENT = '#3a5bc7'

export const ACCENT_PRESETS = [
  { id: 'indigo', name: '墨蓝', hex: '#3a5bc7' },
  { id: 'pine', name: '松绿', hex: '#2c7a58' },
  { id: 'ochre', name: '赭石', hex: '#b06236' },
  { id: 'iris', name: '鸢尾紫', hex: '#6b4fbb' },
  { id: 'rose', name: '绛红', hex: '#b0475c' },
  { id: 'teal', name: '青碧', hex: '#2f7a8c' },
]

type Rgb = [number, number, number]

function parseHex(hex: string): Rgb | null {
  const value = hex.replace('#', '')
  if (!/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) return null
  const full = value.length === 3 ? value.split('').map(char => char + char).join('') : value
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ]
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map(channel => Math.round(Math.min(255, Math.max(0, channel))).toString(16).padStart(2, '0')).join('')}`
}

function mix(hex: string, target: Rgb, ratio: number): string {
  const base = parseHex(hex) ?? [24, 144, 255]
  return toHex([
    base[0] + (target[0] - base[0]) * ratio,
    base[1] + (target[1] - base[1]) * ratio,
    base[2] + (target[2] - base[2]) * ratio,
  ])
}

/** WCAG 相对亮度（0–1）；非法颜色返回 null */
export function relativeLuminance(hex: string): number | null {
  const rgb = parseHex(hex)
  if (!rgb) return null
  const lin = rgb.map((value) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

export interface AccentTokens {
  color: string
  rgb: string
  hover: string
  active: string
}

/** 由强调色推导 hover / active 以及供 rgba() 使用的 rgb 三元组 */
export function accentTokens(hex: string): AccentTokens {
  const base = parseHex(hex) ?? parseHex(DEFAULT_ACCENT) ?? [58, 91, 199]
  const color = toHex(base)
  return {
    color,
    rgb: `${base[0]}, ${base[1]}, ${base[2]}`,
    hover: mix(color, [255, 255, 255], 0.22),
    active: mix(color, [0, 0, 0], 0.16),
  }
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * 自定义纯色背景会决定界面实际使用的明暗 token：
 * 深色背景（亮度 < 0.18）强制深色，浅色背景（亮度 > 0.5）强制浅色，
 * 避免"浅色主题 + 深色背景"时正文与底色几乎同色。
 */
export function resolveEffectiveTheme(mode: ThemeMode, backgroundHex?: string): 'light' | 'dark' {
  const resolved = resolveTheme(mode)
  if (!backgroundHex) return resolved
  const lum = relativeLuminance(backgroundHex)
  if (lum === null) return resolved
  if (lum < 0.18) return 'dark'
  if (lum > 0.5) return 'light'
  return resolved
}

/** 把主题模式与强调色写到 <html> 上（data-theme + CSS 变量），返回实际主题 */
export function applyTheme(mode: ThemeMode, accent: string, backgroundHex?: string): 'light' | 'dark' {
  const resolved = resolveEffectiveTheme(mode, backgroundHex)
  if (typeof document === 'undefined') return resolved
  const root = document.documentElement
  root.dataset.theme = resolved
  root.style.colorScheme = resolved
  const tokens = accentTokens(accent)
  const dark = resolved === 'dark'
  root.style.setProperty('--accent', tokens.color)
  root.style.setProperty('--accent-rgb', tokens.rgb)
  // 深色下主按钮用白字：hover / active 改为压暗填充，保证对比度不降反升
  root.style.setProperty('--accent-hover', dark ? mix(tokens.color, [0, 0, 0], 0.1) : tokens.hover)
  root.style.setProperty('--accent-active', dark ? mix(tokens.color, [0, 0, 0], 0.22) : tokens.active)

  // 由强调色派生浅底与深色文字，保证换色后整套控件仍然协调
  const rgb = tokens.rgb.replace(/\s/g, '')
  root.style.setProperty('--accent-soft', dark ? `rgba(${rgb}, 0.12)` : `rgba(${rgb}, 0.09)`)
  root.style.setProperty('--accent-soft-strong', dark ? `rgba(${rgb}, 0.2)` : `rgba(${rgb}, 0.16)`)
  // 深色下文字用更亮的强调色（≥4.5:1）；主按钮直接用白色
  root.style.setProperty('--accent-ink', dark ? mix(tokens.color, [255, 255, 255], 0.32) : tokens.active)
  root.style.setProperty('--accent-contrast', '#ffffff')
  return resolved
}
