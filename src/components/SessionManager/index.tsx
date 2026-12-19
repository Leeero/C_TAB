import { useRef, useState } from 'react'
import type { FC } from 'react'
import { Modal, Input, Button, Space, Tooltip, Empty, Popconfirm, message } from 'antd'
import {
  SaveOutlined,
  FolderOpenOutlined,
  DeleteOutlined,
  EditOutlined,
  ChromeOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons'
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

const SessionManager: FC<SessionManagerProps> = ({ open, onClose }) => {
  const db = useDb()
  const sessions = db?.sessions ?? []
  const [messageApi, contextHolder] = message.useMessage()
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
      messageApi.warning('请输入会话名称')
      return
    }
    void runExclusive(async () => {
      try {
        // 可选权限：拒绝时仍然保存标签页，只是不保留标签组
        await ensurePermission('tabGroups')
        const tabs = await captureCurrentWindowTabs()
        if (tabs.length === 0) {
          messageApi.warning('当前窗口没有可保存的网页标签页')
          return
        }
        const now = Date.now()
        await mutate({
          type: 'session/save',
          session: { id: genId(), name, tabs, createdAt: now, updatedAt: now },
        })
        setNewSessionName('')
        setIsCreating(false)
        messageApi.success(`已保存 ${tabs.length} 个标签页`)
      } catch (error) {
        console.error('C_TAB: 保存会话失败', error)
        messageApi.error('保存会话失败')
      }
    })
  }

  const handleRestore = (session: TabSession) => {
    void runExclusive(async () => {
      try {
        await ensurePermission('tabGroups')
        const count = await restoreSession(session)
        messageApi.success(`已在新窗口恢复 ${count} 个标签页`)
        onClose()
      } catch (error) {
        console.error('C_TAB: 恢复会话失败', error)
        messageApi.error('恢复会话失败')
      }
    })
  }

  const handleRename = (id: string) => {
    const name = editName.trim()
    if (!name) return
    void mutate({ type: 'session/rename', id, name })
      .then(() => {
        setEditingId(null)
        messageApi.success('重命名成功')
      })
      .catch(() => messageApi.error('重命名失败'))
  }

  const handleDelete = (id: string) => {
    void mutate({ type: 'session/delete', id })
      .then(() => messageApi.success('已删除'))
      .catch(() => messageApi.error('删除失败'))
  }

  const formatTime = (ts: number) => {
    const d = new Date(ts)
    const pad = (n: number) => n.toString().padStart(2, '0')
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  return (
    <>
      {contextHolder}
      <Modal
        title={<><SaveOutlined /> 标签页会话</>}
        open={open}
        onCancel={onClose}
        footer={null}
        width={520}
        className="session-manager"
      >
        <div className="session-create">
          {isCreating ? (
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder="输入会话名称（如：工作项目A）"
                value={newSessionName}
                onChange={event => setNewSessionName(event.target.value)}
                onPressEnter={handleCreate}
                maxLength={30}
                autoFocus
              />
              <Button type="primary" onClick={handleCreate} loading={busy}>保存</Button>
              <Button onClick={() => { setIsCreating(false); setNewSessionName('') }}>取消</Button>
            </Space.Compact>
          ) : (
            <Button type="dashed" block icon={<SaveOutlined />} onClick={() => setIsCreating(true)}>
              保存当前窗口标签页
            </Button>
          )}
        </div>

        <div className="session-tip">恢复时会打开一个新窗口，并尽量还原固定状态与标签组。</div>

        <div className="session-list">
          {sessions.length === 0 ? (
            <Empty description="暂无保存的会话" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            sessions.map(session => (
              <div key={session.id} className="session-item">
                <div className="session-info">
                  {editingId === session.id ? (
                    <Space.Compact style={{ width: '100%' }}>
                      <Input
                        size="small"
                        value={editName}
                        onChange={event => setEditName(event.target.value)}
                        onPressEnter={() => handleRename(session.id)}
                        autoFocus
                      />
                      <Button size="small" type="primary" onClick={() => handleRename(session.id)}>确定</Button>
                      <Button size="small" onClick={() => setEditingId(null)}>取消</Button>
                    </Space.Compact>
                  ) : (
                    <>
                      <div className="session-name">{session.name}</div>
                      <div className="session-meta">
                        <span><ChromeOutlined /> {session.tabs.length} 个标签页</span>
                        <span><ClockCircleOutlined /> {formatTime(session.createdAt)}</span>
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
                    <Tooltip title="在新窗口恢复会话">
                      <Button
                        type="primary"
                        size="small"
                        icon={<FolderOpenOutlined />}
                        loading={busy}
                        disabled={busy}
                        onClick={() => handleRestore(session)}
                        aria-label={`恢复会话 ${session.name}`}
                      />
                    </Tooltip>
                    <Tooltip title="重命名">
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => { setEditingId(session.id); setEditName(session.name) }}
                        aria-label={`重命名会话 ${session.name}`}
                      />
                    </Tooltip>
                    <Popconfirm
                      title="确认删除此会话？"
                      onConfirm={() => handleDelete(session.id)}
                      okText="删除"
                      cancelText="取消"
                    >
                      <Button size="small" danger icon={<DeleteOutlined />} aria-label={`删除会话 ${session.name}`} />
                    </Popconfirm>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Modal>
    </>
  )
}

export default SessionManager
