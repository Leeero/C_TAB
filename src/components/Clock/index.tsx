import { useEffect, useState } from 'react'
import type { FC } from 'react'
import './index.css'

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

const formatTime = (date: Date): string =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

const formatDate = (date: Date): string =>
  `${date.getMonth() + 1}月${date.getDate()}日 周${WEEKDAYS[date.getDay()]}`

/** 轻量时钟：每 15 秒对齐一次，不请求网络 */
const Clock: FC = () => {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="app-clock" aria-label={`当前时间 ${formatTime(now)}`}>
      <span className="app-clock-time">{formatTime(now)}</span>
      <span className="app-clock-date">{formatDate(now)}</span>
    </div>
  )
}

export default Clock
