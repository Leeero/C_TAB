import { exec } from 'child_process'
import { promisify } from 'util'
import { join } from 'path'
import { createWriteStream } from 'fs'
import archiver from 'archiver'

const execAsync = promisify(exec)

async function buildZip() {
  try {
    // 1. 构建（包含类型检查与 Vite 打包）
    console.log('Building project...')
    await execAsync('npm run build', { cwd: process.cwd() })

    // 2. 打包 dist
    console.log('Creating zip file...')
    const outputPath = join(process.cwd(), 'c-tab.zip')
    const output = createWriteStream(outputPath)
    const archive = archiver('zip', { zlib: { level: 9 } })

    const closed = new Promise<void>((resolve, reject) => {
      output.on('close', () => {
        console.log(`Archive created: ${outputPath} (${archive.pointer()} bytes)`)
        resolve()
      })
      output.on('error', reject)
      archive.on('error', reject)
    })

    archive.pipe(output)
    archive.directory(join(process.cwd(), 'dist'), false)
    await archive.finalize()
    await closed
  } catch (error) {
    console.error('Build failed:', error)
    process.exit(1)
  }
}

void buildZip()
