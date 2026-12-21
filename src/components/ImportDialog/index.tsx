import { useEffect, useMemo, useState } from 'react'
import type { FC } from 'react'
import { Banner, Button, Dialog, RadioCard } from '../../ui'
import type { DbV3, ImportMode, ImportPayload } from '../../types'
import { previewImport } from '../../shared/db/import'
import './index.css'

interface ImportDialogProps {
  open: boolean
  fileName: string
  payload: ImportPayload | null
  hasWallpaper: boolean
  warnings: string[]
  db: DbV3 | null
  busy: boolean
  onCancel: () => void
  onConfirm: (mode: ImportMode) => void
}

const MODES: Array<{ value: ImportMode; title: string; hint: string; tone: 'default' | 'danger' }> = [
  {
    value: 'overwrite',
    title: '覆盖导入',
    hint: '用文件内容替换现有的分类、链接、引擎、会话与设置（背景图也以文件为准）。',
    tone: 'danger',
  },
  {
    value: 'append',
    title: '追加导入',
    hint: '只新增当前不存在的分类、链接、引擎与会话，不改动任何已有数据。',
    tone: 'default',
  },
  {
    value: 'merge',
    title: '合并导入',
    hint: '按 id 与 URL 合并：已有链接仅在文件中的版本更新时覆盖，保留现有设置与背景。',
    tone: 'default',
  },
]

const ImportDialog: FC<ImportDialogProps> = ({
  open,
  fileName,
  payload,
  hasWallpaper,
  warnings,
  db,
  busy,
  onCancel,
  onConfirm,
}) => {
  const [mode, setMode] = useState<ImportMode>('merge')

  useEffect(() => {
    if (open) setMode('merge')
  }, [open, fileName])

  const summary = useMemo(() => {
    if (!open || !payload || !db) return null
    try {
      return previewImport(db, payload, mode)
    } catch {
      return null
    }
  }, [open, payload, db, mode])

  const hasContent = Boolean(payload)
  const confirmLabel = MODES.find(item => item.value === mode)?.title ?? '导入'

  return (
    <Dialog
      open={open}
      onClose={busy ? () => undefined : onCancel}
      closeOnMask={!busy}
      width={580}
      title="导入数据"
      subtitle={
        <>
          来自 <span className="mono">{fileName}</span> · {payload?.links?.length ?? 0} 条链接 ·{' '}
          {payload?.categories?.length ?? 0} 个分类
        </>
      }
      footer={
        <>
          <span className="import-dialog-hint">
            {mode === 'overwrite' ? '将会替换现有数据' : '不会删除现有数据'}
          </span>
          <span className="ui-spacer" />
          <Button onClick={onCancel} disabled={busy}>
            取消
          </Button>
          <Button
            variant={mode === 'overwrite' ? 'danger-solid' : 'primary'}
            loading={busy}
            disabled={!hasContent || !summary || busy}
            onClick={() => onConfirm(mode)}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {payload ? (
        <div className="import-dialog-body">
          {warnings.length > 0 && (
            <Banner tone="accent">{warnings.join('；')}</Banner>
          )}

          <div className="import-mode-list" role="radiogroup" aria-label="导入方式">
            {MODES.map(item => (
              <RadioCard
                key={item.value}
                checked={mode === item.value}
                title={item.title}
                description={item.hint}
                tone={item.tone}
                disabled={busy}
                onSelect={() => setMode(item.value)}
              />
            ))}
          </div>

          {summary && (
            <div className="import-stats" aria-label="预计结果">
              <div className="import-stat">
                <span className="import-stat__label">新增链接</span>
                <span className="import-stat__value">{summary.addedLinks}</span>
              </div>
              <div className="import-stat">
                <span className="import-stat__label">覆盖更新</span>
                <span className="import-stat__value import-stat__value--muted">{summary.updatedLinks}</span>
              </div>
              <div className="import-stat">
                <span className="import-stat__label">跳过重复</span>
                <span className="import-stat__value import-stat__value--muted">{summary.skippedLinks}</span>
              </div>
              <div className="import-stat">
                <span className="import-stat__label">新增分类</span>
                <span className="import-stat__value import-stat__value--muted">{summary.addedCategories}</span>
              </div>
            </div>
          )}

          {mode === 'overwrite' && (
            <Banner tone="danger">
              <strong>覆盖导入不可撤销</strong>
              ：现有分类、链接、设置与背景图都会被文件内容替换
              {hasWallpaper ? '（含文件中的背景图）' : ''}。建议先在设置里导出备份。
            </Banner>
          )}
        </div>
      ) : (
        <Banner tone="danger">没有可导入的数据。</Banner>
      )}
    </Dialog>
  )
}

export default ImportDialog
