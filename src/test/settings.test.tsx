import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react'
import App from '../App'
import { applyCmd } from '../shared/db/apply'
import type { Cmd } from '../shared/db/apply'
import { createEmptyDb } from '../shared/db/schema'
import { ACCENT_PRESETS } from '../utils/theme'
import type { DbV3 } from '../types'

function seed(): DbV3 {
  let db = createEmptyDb()
  db = applyCmd(db, { type: 'category/add', category: { id: 'work', name: '工作', icon: 'ToolOutlined' } })
  db = applyCmd(db, {
    type: 'link/add',
    link: { id: 'a', title: 'GitHub', url: 'https://github.com/', categoryId: 'work', timestamp: 1, isDocked: false, tags: ['dev'] },
  })
  return db
}

let db: DbV3
let dispatched: Cmd[]

beforeEach(() => {
  db = seed()
  dispatched = []
  const sendMessage = vi.fn((message: { type: string; cmd?: Cmd }) => {
    if (message.type === 'db/get') return Promise.resolve({ ok: true, db })
    if (message.type === 'db/dispatch' && message.cmd) {
      dispatched.push(message.cmd)
      db = applyCmd(db, message.cmd)
      return Promise.resolve({ ok: true, db })
    }
    if (message.type === 'pending-save/consume') return Promise.resolve({ ok: true, data: null })
    return Promise.resolve({ ok: false })
  })
  ;(chrome.runtime as { sendMessage: unknown }).sendMessage = sendMessage
  ;(chrome.runtime as unknown as { getManifest: () => unknown }).getManifest = () => ({
    version: '2.0.0',
    minimum_chrome_version: '104',
  })
})

afterEach(() => cleanup())

describe('SettingsDrawer', () => {
  it('打开抽屉：6 个导航项 + 外观分组 + 页脚常驻', async () => {
    render(<App />)
    await screen.findByText('GitHub')
    fireEvent.click(screen.getByRole('button', { name: '设置' }))

    const dialog = await screen.findByRole('dialog', { name: '设置' })
    const nav = within(dialog).getByRole('navigation', { name: '设置分组' })
    const items = within(nav).getAllByRole('button')
    expect(items.map(item => item.textContent)).toEqual(['外观', '搜索', '链接', '数据', '会话', '关于'])
    expect(items[0]).toHaveAttribute('aria-current', 'page')

    expect(within(dialog).getByText('外观模式')).toBeInTheDocument()
    expect(within(dialog).getByText('强调色')).toBeInTheDocument()
    expect(within(dialog).getByText('卡片密度')).toBeInTheDocument()
    expect(within(dialog).getByText('所有改动自动保存')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '恢复默认设置' })).toBeInTheDocument()
  })

  it('强调色：预设色块，且恰好一个选中态', async () => {
    render(<App />)
    await screen.findByText('GitHub')
    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    const dialog = await screen.findByRole('dialog', { name: '设置' })

    const swatches = within(dialog).getAllByRole('radio', { name: /^强调色/ })
    expect(swatches.length).toBeGreaterThanOrEqual(ACCENT_PRESETS.length)
    expect(swatches.filter(item => item.getAttribute('aria-checked') === 'true')).toHaveLength(1)

    fireEvent.click(within(dialog).getByRole('radio', { name: `强调色 ${ACCENT_PRESETS[1].name}` }))
    expect(
      dispatched.some(
        cmd => cmd.type === 'settings/update' && cmd.patch.accent === ACCENT_PRESETS[1].hex,
      ),
    ).toBe(true)
  })

  it('切换主题写入 settings/update', async () => {
    render(<App />)
    await screen.findByText('GitHub')
    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    const dialog = await screen.findByRole('dialog', { name: '设置' })

    fireEvent.click(within(dialog).getByRole('radio', { name: '深色' }))
    expect(dispatched.some(cmd => cmd.type === 'settings/update' && cmd.patch.theme === 'dark')).toBe(true)
  })

  it('卡片密度提供磁贴选项并写入 settings/update', async () => {
    render(<App />)
    await screen.findByText('GitHub')
    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    const dialog = await screen.findByRole('dialog', { name: '设置' })
    const group = within(dialog).getByRole('radiogroup', { name: '卡片密度' })
    expect(within(group).getAllByRole('radio').map(item => item.textContent)).toEqual(['紧凑', '标准', '磁贴', '列表'])
    fireEvent.click(within(group).getByRole('radio', { name: '磁贴' }))
    expect(dispatched.some(cmd => cmd.type === 'settings/update' && cmd.patch.density === 'tile')).toBe(true)
  })

  it('内容宽度与界面字号写入 settings/update，并同步到 <html>', async () => {
    render(<App />)
    await screen.findByText('GitHub')
    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    const dialog = await screen.findByRole('dialog', { name: '设置' })

    fireEvent.click(within(dialog).getByRole('radio', { name: '窄' }))
    expect(
      dispatched.some(cmd => cmd.type === 'settings/update' && cmd.patch.contentWidth === 'narrow'),
    ).toBe(true)

    fireEvent.click(within(dialog).getByRole('radio', { name: '大' }))
    expect(dispatched.some(cmd => cmd.type === 'settings/update' && cmd.patch.uiScale === 'lg')).toBe(true)
    await waitFor(() => expect(document.documentElement.dataset.uiScale).toBe('lg'))
  })

  it('切到「数据」分组：回收站空态', async () => {
    render(<App />)
    await screen.findByText('GitHub')
    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    const dialog = await screen.findByRole('dialog', { name: '设置' })
    const nav = within(dialog).getByRole('navigation', { name: '设置分组' })

    fireEvent.click(within(nav).getAllByRole('button')[3])
    expect(await within(dialog).findByText('回收站是空的')).toBeInTheDocument()
  })

  it('抽屉打开时锁定页面滚动并在 Esc 后还原焦点', async () => {
    render(<App />)
    await screen.findByText('GitHub')
    const trigger = screen.getByRole('button', { name: '设置' })
    trigger.focus()
    fireEvent.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: '设置' })
    expect(document.body.classList.contains('ui-scroll-locked')).toBe(true)
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '设置' })).not.toBeInTheDocument())
    expect(document.body.classList.contains('ui-scroll-locked')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })
})
