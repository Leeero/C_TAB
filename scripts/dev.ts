import { spawn } from 'child_process'

// 开发监听：直接复用 vite build --watch（Vite 会自动复制 public/ 并输出 background.js）
const child = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev:extension'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
})

const stop = (): void => {
  child.kill()
  process.exit(0)
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)
child.on('exit', code => process.exit(code ?? 0))
