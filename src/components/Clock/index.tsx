import { useEffect, useState } from 'react'
import type { FC } from 'react'
import './index.css'

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

const formatTime = (date: Date): string =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

const formatDate = (date: Date): string =>
  `${date.getMonth() + 1}月${date.getDate()}日 周${WEEKDAYS[date.getDay()]}`

/** 轻量时钟：对齐到整分钟再每分钟刷新，不请求网络 */
const Clock: FC = () => {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let interval = 0
    const current = new Date()
    // 到下一个整分钟再启动分钟级定时器（+30ms 防止定时器提前触发）
    const delay = (60 - current.getSeconds()) * 1000 - current.getMilliseconds() + 30
    const timeout = window.setTimeout(() => {
      setNow(new Date())
      interval = window.setInterval(() => setNow(new Date()), 60000)
    }, delay)
    return () => {
      window.clearTimeout(timeout)
      if (interval) window.clearInterval(interval)
    }
  }, [])

  return (
    <div className="app-clock" aria-label={`当前时间 ${formatTime(now)}`}>
      <span className="app-clock-time">{formatTime(now)}</span>
      <span className="app-clock-date">{formatDate(now)}</span>
    </div>
  )
}

export default Clock
