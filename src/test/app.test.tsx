import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import App from '../App'
import { applyCmd } from '../shared/db/apply'
import type { Cmd } from '../shared/db/apply'
import { createEmptyDb } from '../shared/db/schema'
import type { DbV3 } from '../types'

function seed(): DbV3 {
  let db = createEmptyDb()
  db = applyCmd(db, { type: 'category/add', category: { id: 'work', name: '工作', icon: 'ToolOutlined' } })
  db = applyCmd(db, {
    type: 'link/add',
    link: { id: 'a', title: 'GitHub', url: 'https://github.com/', categoryId: 'work', timestamp: 1, isDocked: false, tags: ['dev'] },
  })
  db = applyCmd(db, {
    type: 'link/add',
    link: { id: 'b', title: 'Docs', url: 'https://docs.example.com/', categoryId: 'home', timestamp: 2, isDocked: false },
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
})

afterEach(() => {
  cleanup()
})

describe('App 总览与专注模式', () => {
  it('总览模式同时展示所有非空分类分区', async () => {
    render(<App />)
    expect(await screen.findByText('GitHub')).toBeInTheDocument()
    expect(screen.getByText('Docs')).toBeInTheDocument()
    expect(screen.getAllByText('工作').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: '切换总览或专注模式' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('专注模式只展示当前分类', async () => {
    db = applyCmd(db, { type: 'settings/update', patch: { focusMode: true } })
    render(<App />)
    expect(await screen.findByText('Docs')).toBeInTheDocument()
    expect(screen.queryByText('GitHub')).not.toBeInTheDocument()
    // 专注模式内容区不再重复显示分类名与数量
    expect(document.querySelector('.link-section-header')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '切换总览或专注模式' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('没有任何链接时展示引导卡片', async () => {
    db = createEmptyDb()
    render(<App />)
    expect(await screen.findByText('还没有任何链接')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /添加第一个链接/ })).toBeInTheDocument()
  })
})

describe('App 内联新增与标签筛选', () => {
  it('点击添加链接后原位展开表单，回车保存', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: '向“首页”添加链接' }))
    const urlInput = screen.getByLabelText('链接地址')
    fireEvent.change(urlInput, { target: { value: 'example.com' } })
    fireEvent.keyDown(urlInput, { key: 'Enter' })

    await waitFor(() => {
      expect(dispatched.some(cmd => cmd.type === 'link/add')).toBe(true)
    })
    const added = dispatched.find(cmd => cmd.type === 'link/add')
    expect(added).toMatchObject({ type: 'link/add' })
    expect(added?.type === 'link/add' && added.link.url).toBe('https://example.com/')
    expect(added?.type === 'link/add' && added.link.title).toBe('example.com')
    // 标题与列表密度下才显示的域名字段都含这段文本
    expect((await screen.findAllByText('example.com')).length).toBeGreaterThan(0)
  })

  it('点击标签会把搜索框变成 tag: 过滤并展开面板', async () => {
    render(<App />)
    fireEvent.click(await screen.findByTitle('筛选标签：dev'))
    const input = screen.getByLabelText('搜索') as HTMLInputElement
    expect(input.value).toBe('tag:dev')
    // 只筛选，不展开命令面板遮住结果
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(await screen.findByText(/筛选：标签 “dev”/)).toBeInTheDocument()
  })
})

describe('App 删除撤销与快捷键', () => {
  it('删除链接进入回收站，撤销后恢复', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: '更多操作：GitHub' }))
    fireEvent.click(await screen.findByText('删除'))

    expect(await screen.findByText(/已删除“GitHub”/)).toBeInTheDocument()
    expect(dispatched.some(cmd => cmd.type === 'link/remove')).toBe(true)
    expect(screen.queryByText('GitHub')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /撤销/ }))
    await waitFor(() => {
      expect(dispatched.some(cmd => cmd.type === 'trash/restore')).toBe(true)
    })
    expect(await screen.findByText('GitHub')).toBeInTheDocument()
  })

  it('Alt+数字打开当前分区链接并记录使用次数', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<App />)
    await screen.findByText('Docs')

    fireEvent.keyDown(document, { key: '1', code: 'Digit1', altKey: true })
    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith('https://docs.example.com/', '_blank', 'noopener,noreferrer')
    })
    expect(dispatched.some(cmd => cmd.type === 'link/use' && cmd.id === 'b')).toBe(true)
    openSpy.mockRestore()
  })

  it('搜索框聚焦时 Alt+数字 仍然可用', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<App />)
    await screen.findByText('Docs')
    const input = screen.getByLabelText('搜索')
    input.focus()
    fireEvent.keyDown(input, { key: '1', code: 'Digit1', altKey: true })
    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith('https://docs.example.com/', '_blank', 'noopener,noreferrer')
    })
    openSpy.mockRestore()
  })

  it('双击卡片进入内联编辑，取消排队导航，不打开链接', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<App />)
    const title = (await screen.findAllByText('GitHub'))[0]
    const card = title.closest('.link-card') as HTMLElement
    fireEvent.click(title, { detail: 1 })
    fireEvent.click(title, { detail: 2 })
    fireEvent.doubleClick(card)
    expect(await screen.findByLabelText('链接地址')).toBeInTheDocument()
    await new Promise(resolve => setTimeout(resolve, 280))
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
  })

  it('方向键在卡片标题间移动焦点，且只有一张卡是 Tab 停靠点', async () => {
    render(<App />)
    const first = (await screen.findAllByText('Docs'))[0]
    const second = screen.getByText('GitHub')
    const titles = Array.from(document.querySelectorAll<HTMLAnchorElement>('.link-card__title'))
    expect(titles.filter(anchor => anchor.tabIndex === 0)).toHaveLength(1)
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(second)
    expect(titles.filter(anchor => anchor.tabIndex === 0)).toHaveLength(1)
  })
})
