// .gemini_task 의 작업서를 읽어 Gemini 로 그림을 만든다. 워크플로와 손으로 모두 실행할 수 있다.
// 사용법: node scripts/gemini-image.mjs .gemini_task/작업명-날짜.md [--dry-run]
// 작업서에는 json 코드 블록이 하나 있어야 한다. 형식은 .shared/gemini-task-format.md 에 있다.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve, relative, isAbsolute } from 'node:path'

const MAX_ITEMS = 20
const MAX_FILE_BYTES = 2 * 1024 * 1024
const MAX_REF_BYTES = 4 * 1024 * 1024
const API = 'https://generativelanguage.googleapis.com/v1beta/models'

const file = process.argv[2]
const dry = process.argv.includes('--dry-run')
if (!file) {
  console.error('작업서 경로가 필요하다')
  process.exit(2)
}

const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const m = text.match(/```json\n([\s\S]*?)\n```/)
if (!m) throw new Error('작업서에 json 코드 블록이 없다')
const task = JSON.parse(m[1])
if (!task.model || typeof task.model !== 'string') throw new Error('model 이 필요하다')
if (!Array.isArray(task.items) || task.items.length === 0) throw new Error('items 가 필요하다')
if (task.items.length > MAX_ITEMS) throw new Error(`items 는 ${MAX_ITEMS}개까지이다`)

const root = process.cwd()
// 저장 위치는 저장소 안이고 .webp 나 .png 만 허용한다. 다른 곳을 덮어쓰지 못하게 한다.
const safeOut = (p) => {
  const abs = resolve(root, p)
  const rel = relative(root, abs)
  if (isAbsolute(p) || rel.startsWith('..') || !['.png', '.webp', '.jpg'].includes(extname(abs).toLowerCase())) throw new Error('저장 경로가 올바르지 않다: ' + p)
  if (!/^(assets|src\/assets|\.preview)\//.test(rel.replace(/\\/g, '/'))) throw new Error('저장은 assets 와 src/assets 와 .preview 아래만 된다: ' + p)
  return abs
}
for (const it of task.items) {
  if (!it.path || !it.prompt) throw new Error('각 항목에 path 와 prompt 가 필요하다')
  safeOut(it.path)
}

const mime = (p) => ({ '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' })[extname(p).toLowerCase()] ?? 'image/png'

if (dry) {
  console.log(`모델 ${task.model}. 그림 ${task.items.length}장. 확인만 하고 호출하지 않는다.`)
  for (const it of task.items) console.log('-', it.path)
  process.exit(0)
}

const key = process.env.GEMINI_API_KEY
if (!key) throw new Error('GEMINI_API_KEY 가 없다')

const results = []
for (const it of task.items) {
  const parts = []
  for (const r of it.refs ?? task.refs ?? []) {
    const abs = resolve(root, r)
    if (relative(root, abs).startsWith('..')) throw new Error('참고 그림 경로가 올바르지 않다: ' + r)
    if (statSync(abs).size > MAX_REF_BYTES) throw new Error('참고 그림이 너무 크다: ' + r)
    parts.push({ inlineData: { mimeType: mime(abs), data: readFileSync(abs).toString('base64') } })
  }
  parts.push({ text: [task.style, it.prompt].filter(Boolean).join('\n') })
  const res = await fetch(`${API}/${task.model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }),
  })
  if (!res.ok) {
    results.push({ path: it.path, ok: false, note: `호출 실패 ${res.status}` })
    console.error(it.path, '호출 실패', res.status, (await res.text()).slice(0, 300))
    continue
  }
  const json = await res.json()
  const img = (json.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data)
  if (!img) {
    results.push({ path: it.path, ok: false, note: '그림이 응답에 없다' })
    console.error(it.path, '그림이 응답에 없다')
    continue
  }
  const buf = Buffer.from(img.inlineData.data, 'base64')
  if (buf.length > MAX_FILE_BYTES) {
    results.push({ path: it.path, ok: false, note: `용량 초과 ${(buf.length / 1048576).toFixed(1)}MB` })
    console.error(it.path, '용량 초과')
    continue
  }
  const out = safeOut(it.path)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, buf)
  results.push({ path: it.path, ok: true, note: `${(buf.length / 1024).toFixed(0)}KB, ${img.inlineData.mimeType}` })
  console.log(it.path, '저장', buf.length, '바이트', img.inlineData.mimeType)
}

// 형식 메모. 모델이 돌려준 형식과 확장자가 다를 수 있다. 결과 표를 보고서에 붙인다.
const date = new Date().toISOString().slice(0, 10)
const name = file.replace(/^.*[\\/]/, '').replace(/\.md$/, '')
const lines = [`# Gemini 작업 결과 ${name}`, '', `모델 ${task.model}. 날짜 ${date}.`, '', '| 파일 | 결과 | 비고 |', '|---|---|---|', ...results.map((r) => `| ${r.path} | ${r.ok ? '성공' : '실패'} | ${r.note} |`), '']
mkdirSync('.report', { recursive: true })
writeFileSync(`.report/${name}.md`, lines.join('\n'))
if (results.some((r) => !r.ok)) process.exitCode = 1
