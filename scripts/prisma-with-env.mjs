import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const envPath = path.join(root, '.env.local')

if (fs.existsSync(envPath) && !process.env.DATABASE_URL) {
  const line = fs
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((value) => /^\s*DATABASE_URL\s*=/.test(value))

  if (line) {
    const value = line.slice(line.indexOf('=') + 1).trim().replace(/^(['"])(.*)\1$/, '$2')
    process.env.DATABASE_URL = value
  }
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL was not found in .env.local or the environment.')
  process.exit(1)
}

// Neon migrations need a session connection. Use the direct endpoint for
// schema operations while keeping the pooled endpoint for the app runtime.
if (['migrate', 'db'].includes(process.argv[2])) {
  process.env.DATABASE_URL = process.env.DATABASE_URL.replace('-pooler.', '.')
}

const prismaCommand = process.platform === 'win32'
  ? path.join(root, 'node_modules', '.bin', 'prisma.cmd')
  : path.join(root, 'node_modules', '.bin', 'prisma')
const result = spawnSync(prismaCommand, process.argv.slice(2), {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
})

process.exit(result.status ?? 1)
