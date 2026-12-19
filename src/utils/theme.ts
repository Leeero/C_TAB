import type { ThemeMode } from '../types'

export const DEFAULT_ACCENT = '#1890ff'

export const ACCENT_PRESETS = [
  { id: 'blue', name: '经典蓝', hex: '#1890ff' },
  { id: 'green', name: '翡翠绿', hex: '#52c41a' },
  { id: 'purple', name: '极光紫', hex: '#722ed1' },
  { id: 'orange', name: '暖橙', hex: '#fa8c16' },
  { id: 'red', name: '珊瑚红', hex: '#f5222d' },
  { id: 'cyan', name: '青碧', hex: '#13c2c2' },
  { id: 'pink', name: '樱粉', hex: '#eb2f96' },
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

export interface AccentTokens {
  color: string
  rgb: string
  hover: string
  active: string
}

/** 由强调色推导 hover / active 以及供 rgba() 使用的 rgb 三元组 */
export function accentTokens(hex: string): AccentTokens {
  const base = parseHex(hex) ?? parseHex(DEFAULT_ACCENT) ?? [24, 144, 255]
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

/** 把主题模式与强调色写到 <html> 上（data-theme + CSS 变量），返回实际主题 */
export function applyTheme(mode: ThemeMode, accent: string): 'light' | 'dark' {
  const resolved = resolveTheme(mode)
  if (typeof document === 'undefined') return resolved
  const root = document.documentElement
  root.dataset.theme = resolved
  root.style.colorScheme = resolved
  const tokens = accentTokens(accent)
  root.style.setProperty('--accent', tokens.color)
  root.style.setProperty('--accent-rgb', tokens.rgb)
  root.style.setProperty('--accent-hover', tokens.hover)
  root.style.setProperty('--accent-active', tokens.active)
  return resolved
}
