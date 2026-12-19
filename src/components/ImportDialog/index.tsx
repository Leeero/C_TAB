import { useEffect, useMemo, useState } from 'react'
import type { FC } from 'react'
import { Alert, Button, Modal, Radio } from 'antd'
import type { DbV3, ImportMode, ImportPayload } from '../../types'
import { previewImport } from '../../shared/db/import'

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

const MODE_LABELS: Record<ImportMode, string> = {
  overwrite: '覆盖导入',
  append: '追加导入',
  merge: '合并导入',
}

const MODE_HINTS: Record<ImportMode, string> = {
  overwrite: '用文件内容替换现有的分类、链接、引擎、会话与设置（背景图也以文件为准）。',
  append: '只新增当前不存在的分类、链接、引擎与会话，不改动任何已有数据。',
  merge: '按 id 与 URL 合并：已有链接仅在文件中的版本更新时覆盖，保留现有设置与背景（当前没有背景图时会导入文件中的背景图）。',
}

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

  return (
    <Modal
      open={open}
      title="导入数据"
      width={560}
      onCancel={busy ? undefined : onCancel}
      maskClosable={!busy}
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={busy}>取消</Button>,
        <Button
          key="confirm"
          type="primary"
          danger={mode === 'overwrite'}
          loading={busy}
          disabled={!hasContent || !summary}
          onClick={() => onConfirm(mode)}
        >
          {MODE_LABELS[mode]}
        </Button>,
      ]}
    >
      {payload ? (
        <div className="import-dialog-body">
          <div className="import-file-line">
            <strong>{fileName}</strong>
            <span>
              {(payload.links?.length ?? 0)} 条链接 · {(payload.categories?.length ?? 0)} 个分类 ·{' '}
              {(payload.sessions?.length ?? 0)} 个会话 · {(payload.engines?.length ?? 0)} 个自定义引擎
              {hasWallpaper ? ' · 含背景图' : ''}
            </span>
          </div>

          {warnings.length > 0 && (
            <Alert type="info" showIcon message={warnings.join('；')} />
          )}

          <div className="import-radio-list" role="radiogroup" aria-label="导入模式">
            {(Object.keys(MODE_LABELS) as ImportMode[]).map(value => (
              <label key={value} className={`import-mode-card ${mode === value ? 'active' : ''}`}>
                <Radio
                  checked={mode === value}
                  onChange={() => setMode(value)}
                  disabled={busy}
                >
                  {MODE_LABELS[value]}
                </Radio>
                <span className="import-mode-hint">{MODE_HINTS[value]}</span>
              </label>
            ))}
          </div>

          {summary && (
            <div className="import-preview">
              <div className="import-preview-title">预计结果</div>
              {mode === 'overwrite' ? (
                <p>
                  将替换为 <b>{summary.addedLinks}</b> 条链接、<b>{summary.addedCategories}</b> 个分类（现有数据全部被覆盖）。
                </p>
              ) : (
                <ul>
                  <li>新增链接：<b>{summary.addedLinks}</b></li>
                  <li>覆盖更新链接：<b>{summary.updatedLinks}</b></li>
                  <li>跳过（重复或较旧）：<b>{summary.skippedLinks}</b></li>
                  <li>新增分类：<b>{summary.addedCategories}</b></li>
                  {summary.addedSessions > 0 && <li>新增会话：<b>{summary.addedSessions}</b></li>}
                </ul>
              )}
            </div>
          )}

          {mode === 'overwrite' && (
            <Alert
              type="warning"
              showIcon
              message="覆盖导入不可撤销"
              description="现有分类、链接、设置与背景图都会被文件内容替换，建议先在设置里导出当前数据备份。"
            />
          )}
        </div>
      ) : (
        <Alert type="error" showIcon message="没有可导入的数据" />
      )}
    </Modal>
  )
}

export default ImportDialog
