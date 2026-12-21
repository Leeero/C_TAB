import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles/reset.css'
import './styles/variables.css'
import './styles/global.css'
import './styles/theme.css'
import './App.css'
import App from './App'
import { refreshDb } from './shared/db/client'
import { applyTheme, DEFAULT_ACCENT } from './utils/theme'

// 先取一次数据库快照并应用主题，避免首屏闪烁
async function bootstrap(): Promise<void> {
  const db = await refreshDb()
  const bg = db?.settings.background
  applyTheme(
    db?.settings.theme ?? 'system',
    db?.settings.accent ?? DEFAULT_ACCENT,
    bg?.kind === 'color' ? bg.color : undefined,
  )
  ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

void bootstrap()
