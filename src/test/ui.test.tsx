import { describe, it, expect, vi, afterEach } from 'vitest'
import { useState } from 'react'
import type { FC } from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import SearchBox from '../components/SearchBox'
import type { PaletteAction } from '../components/SearchBox'
import ImportDialog from '../components/ImportDialog'
import { createEmptyDb } from '../shared/db/schema'
import type { Category, ImportPayload, SavedLink } from '../types'

const categories: Category[] = [{ id: 'home', name: '首页', icon: 'HomeOutlined', isHome: true }]

const links: SavedLink[] = [
  { id: '1', title: 'GitHub', url: 'https://github.com/', categoryId: 'home', timestamp: 1, isDocked: false },
  { id: '2', title: 'Git Notes', url: 'https://notes.example.com/', categoryId: 'home', timestamp: 2, isDocked: false, lastUsedAt: 500, uses: 2 },
  { id: '3', title: 'React 文档', url: 'https://react.dev/', categoryId: 'home', timestamp: 3, isDocked: false, tags: ['dev'] },
]

interface HarnessProps {
  initial?: string
  actions?: PaletteAction[]
  onOpenLink?: ReturnType<typeof vi.fn>
  onWebSearch?: ReturnType<typeof vi.fn>
  onOpenUrl?: ReturnType<typeof vi.fn>
  onSaveUrl?: ReturnType<typeof vi.fn>
}

const Harness: FC<HarnessProps> = ({
  initial = '',
  actions = [],
  onOpenLink = vi.fn(),
  onWebSearch = vi.fn(),
  onOpenUrl = vi.fn(),
  onSaveUrl = vi.fn(),
}) => {
  const [text, setText] = useState(initial)
  return (
    <SearchBox
      searchText={text}
      onSearchTextChange={setText}
      onWebSearch={onWebSearch}
      onSelectEngine={vi.fn()}
      engineId="google"
      customEngines={[]}
      links={links}
      categories={categories}
      actions={actions}
      onOpenLink={onOpenLink}
      onOpenUrl={onOpenUrl}
      onSaveUrl={onSaveUrl}
    />
  )
}

const getInput = () => screen.getByLabelText('搜索') as HTMLInputElement

describe('SearchBox / 命令面板键盘行为', () => {
  afterEach(() => {
    cleanup()
  })

  it('直接回车走网页搜索，而不是打开本地匹配', () => {
    const onWebSearch = vi.fn()
    const onOpenLink = vi.fn()
    render(<Harness initial="git" onWebSearch={onWebSearch} onOpenLink={onOpenLink} />)
    const input = getInput()
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onWebSearch).toHaveBeenCalledTimes(1)
    expect(onWebSearch).toHaveBeenCalledWith('git', undefined)
    expect(onOpenLink).not.toHaveBeenCalled()
  })

  it('输入法组词中的回车（keyCode 229）不触发搜索', () => {
    const onWebSearch = vi.fn()
    const onOpenLink = vi.fn()
    render(<Harness initial="git" onWebSearch={onWebSearch} onOpenLink={onOpenLink} />)
    const input = getInput()
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    expect(onWebSearch).not.toHaveBeenCalled()
    expect(onOpenLink).not.toHaveBeenCalled()
  })

  it('↓ 选中本地链接后回车才打开该链接', () => {
    const onWebSearch = vi.fn()
    const onOpenLink = vi.fn()
    render(<Harness initial="git" onWebSearch={onWebSearch} onOpenLink={onOpenLink} />)
    const input = getInput()
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onWebSearch).not.toHaveBeenCalled()
    // 两个标题都是 'git' 前缀（同分），同分时较新的链接在前 → Git Notes 排在第一位
    expect(onOpenLink).toHaveBeenCalledTimes(1)
    expect(onOpenLink.mock.calls[0][0]).toMatchObject({ id: '2', title: 'Git Notes' })
  })

  it('⌘/Ctrl+Enter 以后台方式打开链接', () => {
    const onOpenLink = vi.fn()
    render(<Harness initial="git" onOpenLink={onOpenLink} />)
    const input = getInput()
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })
    expect(onOpenLink.mock.calls[0][1]).toEqual({ background: true })
  })

  it('Escape 收起建议列表且不触发搜索', () => {
    const onWebSearch = vi.fn()
    render(<Harness initial="git" onWebSearch={onWebSearch} />)
    const input = getInput()
    fireEvent.focus(input)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onWebSearch).not.toHaveBeenCalled()
  })

  it('!bang 前缀临时切换搜索引擎', () => {
    const onWebSearch = vi.fn()
    render(<Harness initial="!gh react" onWebSearch={onWebSearch} />)
    const input = getInput()
    fireEvent.focus(input)
    expect(screen.getByRole('button', { name: /当前搜索引擎 GitHub/ })).toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onWebSearch).toHaveBeenCalledWith('react', 'gh')
  })

  it('输入网址时回车直接打开', () => {
    const onWebSearch = vi.fn()
    const onOpenUrl = vi.fn()
    render(<Harness initial="example.com" onWebSearch={onWebSearch} onOpenUrl={onOpenUrl} />)
    const input = getInput()
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onOpenUrl).toHaveBeenCalledWith('https://example.com/')
    expect(onWebSearch).not.toHaveBeenCalled()
  })

  it('tag: 前缀按标签过滤，没有关键词时回车不搜索', () => {
    const onWebSearch = vi.fn()
    render(<Harness initial="tag:dev" onWebSearch={onWebSearch} />)
    const input = getInput()
    fireEvent.focus(input)
    expect(screen.getByText('标签：dev')).toBeInTheDocument()
    expect(screen.getByText('React 文档')).toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onWebSearch).not.toHaveBeenCalled()
  })

  it('空查询聚焦不展开面板；点击后显示最近使用与操作', () => {
    const run = vi.fn()
    const actions: PaletteAction[] = [{ key: 'settings', label: '打开设置', keywords: 'settings', run }]
    render(<Harness actions={actions} />)
    const input = getInput()
    fireEvent.focus(input)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    fireEvent.click(input)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByText('最近使用')).toBeInTheDocument()
    expect(screen.getByText('Git Notes')).toBeInTheDocument()
    expect(screen.getByText('操作')).toBeInTheDocument()
    expect(screen.getByText('打开设置')).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(run).not.toHaveBeenCalled()
  })

  it('匹配到操作项时可用方向键选中并执行', () => {
    const run = vi.fn()
    const onWebSearch = vi.fn()
    const actions: PaletteAction[] = [{ key: 'settings', label: '打开设置', keywords: 'settings 设置', run }]
    render(<Harness initial="设置" actions={actions} onWebSearch={onWebSearch} />)
    const input = getInput()
    fireEvent.focus(input)
    // 第一项是“用 Google 搜索”，第二项才是操作
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(run).toHaveBeenCalledTimes(1)
    expect(onWebSearch).not.toHaveBeenCalled()
  })

  it('命令面板：选项带 id，combobox 通过 aria-activedescendant 指向选中项，选项内不嵌套按钮', () => {
    const onToggleDock = vi.fn()
    render(
      <SearchBox
        searchText="git"
        onSearchTextChange={vi.fn()}
        onWebSearch={vi.fn()}
        onSelectEngine={vi.fn()}
        engineId="google"
        customEngines={[]}
        links={links}
        categories={categories}
        onOpenLink={vi.fn()}
        onToggleDock={onToggleDock}
      />,
    )
    const input = getInput()
    fireEvent.focus(input)
    const options = screen.getAllByRole('option')
    expect(options.every(option => option.id)).toBe(true)
    expect(document.querySelectorAll('[role="option"] button')).toHaveLength(0)
    expect(screen.getByRole('group', { name: '匹配链接' })).toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0].id)
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    // 固定按钮是选项的兄弟节点，点击不会触发打开
    const dock = screen.getAllByRole('button', { name: /^(固定|取消固定)/ })[0]
    fireEvent.click(dock)
    expect(onToggleDock).toHaveBeenCalledTimes(1)
  })
})

describe('ImportDialog 取消与确认', () => {
  const db = createEmptyDb()
  const payload: ImportPayload = {
    categories: [{ id: 'home', name: '首页', icon: 'HomeOutlined', isHome: true }],
    links: [
      { id: 'n1', title: 'New', url: 'https://new.example.com/', categoryId: 'home', timestamp: 1, isDocked: false },
    ],
    engines: [],
    sessions: [],
  }

  afterEach(() => {
    cleanup()
  })

  it('点击取消只调用 onCancel，绝不会触发导入', async () => {
    const onCancel = vi.fn()
    const onConfirm = vi.fn()
    render(
      <ImportDialog
        open fileName="backup.json" payload={payload} hasWallpaper={false} warnings={[]} db={db}
        busy={false} onCancel={onCancel} onConfirm={onConfirm}
      />
    )
    fireEvent.click(await screen.findByRole('button', { name: /取\s*消/ }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('默认合并模式，可切换为覆盖并带出对应模式', async () => {
    const onCancel = vi.fn()
    const onConfirm = vi.fn()
    render(
      <ImportDialog
        open fileName="backup.json" payload={payload} hasWallpaper={false} warnings={[]} db={db}
        busy={false} onCancel={onCancel} onConfirm={onConfirm}
      />
    )
    fireEvent.click(await screen.findByRole('button', { name: '合并导入' }))
    expect(onConfirm).toHaveBeenLastCalledWith('merge')

    fireEvent.click(screen.getByText('覆盖导入'))
    fireEvent.click(screen.getByRole('button', { name: '覆盖导入' }))
    expect(onConfirm).toHaveBeenLastCalledWith('overwrite')
    expect(screen.getByText('覆盖导入不可撤销')).toBeInTheDocument()
  })
})
