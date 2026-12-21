import { useRef, useState } from 'react'
import type { FC } from 'react'
import { Button, Dialog, Empty, Icon, Input, Tooltip, useConfirm, useToast } from '../../ui'
import type { TabSession } from '../../types'
import { mutate, useDb } from '../../shared/db/client'
import { genId } from '../../shared/db/schema'
import { captureCurrentWindowTabs, restoreSession } from '../../utils/sessions'
import { ensurePermission } from '../../utils/permissions'
import { faviconUrlFor } from '../../utils/favicon'
import './index.css'

interface SessionManagerProps {
  open: boolean
  onClose: () => void
}

const formatTime = (ts: number) => {
  const d = new Date(ts)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const SessionManager: FC<SessionManagerProps> = ({ open, onClose }) => {
  const db = useDb()
  const sessions = db?.sessions ?? []
  const toast = useToast()
  const confirm = useConfirm()
  const [isCreating, setIsCreating] = useState(false)
  const [newSessionName, setNewSessionName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  const runExclusive = async (job: () => Promise<void>): Promise<void> => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      await job()
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const handleCreate = () => {
    const name = newSessionName.trim()
    if (!name) {
      toast.show('请输入会话名称')
      return
    }
    void runExclusive(async () => {
      try {
        await ensurePermission('tabGroups')
        const tabs = await captureCurrentWindowTabs()
        if (tabs.length === 0) {
          toast.show('当前窗口没有可保存的网页标签页')
          return
        }
        const now = Date.now()
        await mutate({
          type: 'session/save',
          session: { id: genId(), name, tabs, createdAt: now, updatedAt: now },
        })
        setNewSessionName('')
        setIsCreating(false)
        toast.show(`已保存 ${tabs.length} 个标签页`)
      } catch (error) {
        console.error('C_TAB: 保存会话失败', error)
        toast.show('保存会话失败')
      }
    })
  }

  const handleRestore = (session: TabSession) => {
    void runExclusive(async () => {
      try {
        await ensurePermission('tabGroups')
        const count = await restoreSession(session)
        toast.show(`已在新窗口恢复 ${count} 个标签页`)
        onClose()
      } catch (error) {
        console.error('C_TAB: 恢复会话失败', error)
        toast.show('恢复会话失败')
      }
    })
  }

  const handleRename = (id: string) => {
    const name = editName.trim()
    if (!name) return
    void mutate({ type: 'session/rename', id, name })
      .then(() => {
        setEditingId(null)
        toast.show('重命名成功')
      })
      .catch(() => toast.show('重命名失败'))
  }

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: '确认删除此会话？',
      description: '删除后无法恢复。',
      confirmLabel: '删除',
      danger: true,
    })
    if (!ok) return
    void mutate({ type: 'session/delete', id })
      .then(() => toast.show('已删除'))
      .catch(() => toast.show('删除失败'))
  }

  return (
    <Dialog open={open} onClose={onClose} title="标签页会话" width={560}>
      <div className="session-manager">
        <div className="session-create">
          {isCreating ? (
            <div className="session-create-row">
              <Input
                placeholder="输入会话名称（如：工作项目A）"
                value={newSessionName}
                maxLength={30}
                autoFocus
                onChange={event => setNewSessionName(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') handleCreate()
                }}
              />
              <Button variant="primary" loading={busy} onClick={handleCreate}>
                保存
              </Button>
              <Button
                onClick={() => {
                  setIsCreating(false)
                  setNewSessionName('')
                }}
              >
                取消
              </Button>
            </div>
          ) : (
            <Button block onClick={() => setIsCreating(true)}>
              <Icon name="save" size={14} />
              保存当前窗口标签页
            </Button>
          )}
        </div>

        <div className="session-tip">恢复时会打开一个新窗口，并尽量还原固定状态与标签组。</div>

        <div className="session-list">
          {sessions.length === 0 ? (
            <Empty title="暂无保存的会话" description="保存当前窗口的标签页，之后可以一键恢复。" icon="history" />
          ) : (
            sessions.map(session => (
              <div key={session.id} className="session-item">
                <div className="session-info">
                  {editingId === session.id ? (
                    <div className="session-create-row">
                      <Input
                        value={editName}
                        autoFocus
                        onChange={event => setEditName(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter') handleRename(session.id)
                        }}
                      />
                      <Button variant="primary" size="sm" onClick={() => handleRename(session.id)}>
                        确定
                      </Button>
                      <Button size="sm" onClick={() => setEditingId(null)}>
                        取消
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="session-name">{session.name}</div>
                      <div className="session-meta">
                        <span className="session-meta-item">
                          <Icon name="globe" size={12} />
                          {session.tabs.length} 个标签页
                        </span>
                        <span className="session-meta-item">
                          <Icon name="clock" size={12} />
                          {formatTime(session.createdAt)}
                        </span>
                      </div>
                      <div className="session-preview">
                        {session.tabs.slice(0, 4).map((tab, index) => (
                          <span key={index} className="session-tab-dot" title={tab.title}>
                            <img
                              src={faviconUrlFor(tab.url, 16)}
                              alt=""
                              onError={event => {
                                event.currentTarget.style.visibility = 'hidden'
                              }}
                            />
                          </span>
                        ))}
                        {session.tabs.length > 4 && (
                          <span className="session-tab-more">+{session.tabs.length - 4}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {editingId !== session.id && (
                  <div className="session-actions">
                    <Tooltip content="在新窗口恢复会话">
                      <Button
                        variant="primary"
                        size="sm"
                        iconOnly
                        loading={busy}
                        onClick={() => handleRestore(session)}
                        aria-label={`恢复会话 ${session.name}`}
                      >
                        <Icon name="folder" size={14} />
                      </Button>
                    </Tooltip>
                    <Tooltip content="重命名">
                      <Button
                        size="sm"
                        iconOnly
                        onClick={() => {
                          setEditingId(session.id)
                          setEditName(session.name)
                        }}
                        aria-label={`重命名会话 ${session.name}`}
                      >
                        <Icon name="edit" size={14} />
                      </Button>
                    </Tooltip>
                    <Tooltip content="删除">
                      <Button
                        size="sm"
                        iconOnly
                        variant="danger"
                        onClick={() => {
                          void handleDelete(session.id)
                        }}
                        aria-label={`删除会话 ${session.name}`}
                      >
                        <Icon name="trash" size={14} />
                      </Button>
                    </Tooltip>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </Dialog>
  )
}

export default SessionManager
