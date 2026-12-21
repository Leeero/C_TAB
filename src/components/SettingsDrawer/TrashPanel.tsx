import { useState } from 'react'
import type { FC } from 'react'
import { Button, Empty, Icon, useConfirm } from '../../ui'
import { mutate, useDb } from '../../shared/db/client'

interface TrashPanelProps {
  notify: (type: 'success' | 'error', msg: string) => void
}

const formatTime = (ts: number): string => {
  const date = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 回收站：软删除的链接与分类，保留 30 天 */
const TrashPanel: FC<TrashPanelProps> = ({ notify }) => {
  const db = useDb()
  const confirm = useConfirm()
  const trash = db?.trash ?? []
  const [busy, setBusy] = useState(false)

  const run = async (job: () => Promise<unknown>, okMessage?: string): Promise<void> => {
    setBusy(true)
    try {
      await job()
      if (okMessage) notify('success', okMessage)
    } catch (error) {
      console.error('C_TAB: 回收站操作失败', error)
      notify('error', '操作失败')
    } finally {
      setBusy(false)
    }
  }

  const handleClear = (): void => {
    void (async () => {
      const ok = await confirm({
        title: '清空回收站？',
        description: `将永久删除 ${trash.length} 项内容，清空后无法恢复。`,
        confirmLabel: '清空',
        danger: true,
      })
      if (!ok) return
      await run(() => mutate({ type: 'trash/clear' }), '回收站已清空')
    })()
  }

  if (trash.length === 0) {
    return (
      <Empty
        icon="trash"
        title="回收站是空的"
        description="删除的链接和分类会在这里保留 30 天，期间可以随时恢复。"
      />
    )
  }

  return (
    <div className="trash-panel">
      <div className="trash-header">
        <span>共 {trash.length} 项 · 保留 30 天</span>
        <Button size="sm" variant="danger" disabled={busy} onClick={handleClear}>
          清空
        </Button>
      </div>
      <div className="trash-list">
        {trash.map(entry => {
          const title = entry.kind === 'link'
            ? entry.link?.title ?? entry.link?.url ?? '链接'
            : `分类：${entry.category?.name ?? ''}`
          const extra = entry.kind === 'category' && entry.categoryLinks?.length
            ? ` · 含 ${entry.categoryLinks.length} 个链接`
            : ''
          return (
            <div key={entry.id} className="trash-item">
              <div className="trash-info">
                <span className="trash-title">{title}</span>
                <span className="trash-meta">{formatTime(entry.deletedAt)} 删除{extra}</span>
              </div>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => { void run(() => mutate({ type: 'trash/restore', id: entry.id }), '已恢复') }}
              >
                恢复
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={`永久删除 ${title}`}
                disabled={busy}
                onClick={() => { void run(() => mutate({ type: 'trash/remove', id: entry.id })) }}
              >
                <Icon name="trash" size={14} />
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default TrashPanel
