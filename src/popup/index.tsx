/*
 * Popup 入口 — 保存当前页面（或右键菜单/快捷键指定的链接）到 C_TAB
 * 不依赖 Ant Design，保证弹窗秒开。
 */
import ReactDOM from 'react-dom/client'
import '../styles/reset.css'
import '../styles/variables.css'
import './PopupComponent.css'
import PopupComponent from './PopupComponent'
import { refreshDb } from '../shared/db/client'
import { applyTheme, DEFAULT_ACCENT } from '../utils/theme'

async function bootstrap(): Promise<void> {
  const db = await refreshDb()
  const bg = db?.settings.background
  applyTheme(
    db?.settings.theme ?? 'system',
    db?.settings.accent ?? DEFAULT_ACCENT,
    bg?.kind === 'color' ? bg.color : undefined,
  )
  ReactDOM.createRoot(document.getElementById('popup-root') as HTMLElement).render(<PopupComponent />)
}

void bootstrap()
