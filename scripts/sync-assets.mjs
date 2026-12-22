// 원본 그림(assets)을 게임용 폴더(src/assets)로 자동 반영한다. 어떤 모델이 만든 그림이든 같은 규칙이다.
// 규칙은 src/data/assetSync.json 에 있다. webp 는 그대로 복사하고 png 와 jpg 는 webp 로 바꾼다.
// 사용법: node scripts/sync-assets.mjs [--check]   --check 는 반영이 필요한 파일만 알리고 쓰지 않는다.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

const check = process.argv.includes('--check')
const rules = JSON.parse(readFileSync('src/data/assetSync.json', 'utf8')).rules
const MAX_BYTES = 2 * 1024 * 1024
const rows = []
let sharp = null

async function toWebp(buf, maxWidth) {
  if (!sharp) {
    try {
      sharp = (await import('sharp')).default
    } catch {
      throw new Error('sharp 가 없어 png 와 jpg 를 바꿀 수 없다. npm ci 를 먼저 한다')
    }
  }
  let img = sharp(buf)
  const meta = await img.metadata()
  if (maxWidth && meta.width && meta.width > maxWidth) img = img.resize({ width: maxWidth })
  return img.webp({ quality: 90 }).toBuffer()
}

for (const rule of rules) {
  if (!existsSync(rule.from)) continue
  for (const name of readdirSync(rule.from).sort()) {
    const ext = extname(name).toLowerCase()
    if (!['.webp', '.png', '.jpg', '.jpeg'].includes(ext)) continue
    const src = join(rule.from, name)
    if (!statSync(src).isFile()) continue
    const outName = basename(name, ext) + '.webp'
    const dst = join(rule.to, outName)
    if (check) {
      rows.push([src, dst, '반영 필요'])
      continue
    }
    try {
      const buf = readFileSync(src)
      const out = ext === '.webp' && !rule.maxWidth ? buf : await toWebp(buf, rule.maxWidth)
      if (out.length > MAX_BYTES) {
        rows.push([src, dst, `용량 초과 ${(out.length / 1048576).toFixed(1)}MB`])
        continue
      }
      // 내용이 같으면 쓰지 않는다. 체크아웃 시각은 믿을 수 없어 시간 대신 내용을 비교한다.
      if (existsSync(dst) && readFileSync(dst).equals(out)) continue
      mkdirSync(rule.to, { recursive: true })
      writeFileSync(dst, out)
      rows.push([src, dst, `반영 ${(out.length / 1024).toFixed(0)}KB`])
    } catch (e) {
      rows.push([src, dst, `실패 ${e.message}`])
    }
  }
}

for (const [s, d, n] of rows) console.log(`${n}: ${s} -> ${d}`)
if (rows.length === 0) console.log('반영할 파일이 없다')
if (rows.some((r) => r[2].startsWith('실패') || r[2].startsWith('용량'))) process.exitCode = 1
