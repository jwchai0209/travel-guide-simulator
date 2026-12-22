// 화면 문구와 간격과 리소스 현황을 .shared/screen-inventory.md 로 만든다.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const read = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n')
const ui = JSON.parse(read('src/strings/ko/ui.json'))
const mg = JSON.parse(read('src/strings/ko/minigame.json'))
const dl = JSON.parse(read('src/strings/ko/dialogue.json'))
const cssFiles = ['common', 'planner', 'guide'].map((n) => `src/styles/${n}.css`)
const css = [...cssFiles, 'src/office.css'].map(read).join(String.fromCharCode(10))
const out = []
const w = (s = '') => out.push(s)
const mb = (n) => (n / 1048576).toFixed(1)

w('# 화면 문구와 간격과 리소스 현황')
w()
w('이 문서는 scripts/build-screen-inventory.mjs 가 만든다. 손으로 고치지 않는다. 다시 만들려면 npm run screen-doc 을 실행한다.')
w('기준은 src/strings/ko 와 src/styles 와 assets 폴더이다.')
w()

// 1. 문구
const screens = [
  ['제목', ['ui.start', 'ui.app', 'ui.save', 'ui.error'], ['src/App.tsx', 'src/CityReel.tsx']],
  ['사무실', ['ui.office'], ['src/OfficeScreen.tsx']],
  ['손님 등장과 의뢰서', ['ui.guest', 'ui.proposal'], ['src/App.tsx', 'src/TicketCard.tsx']],
  ['도시 고르기', ['ui.city'], ['src/App.tsx']],
  ['일정 설계', ['ui.planner', 'ui.warn', 'ui.budget', 'ui.daypart', 'ui.area', 'ui.tag'], ['src/PlannerScreen.tsx', 'src/DayTimeline.tsx', 'src/PuzzleMap.tsx']],
  ['가이드 진행', ['ui.guide', 'ui.map', 'ui.hud', 'ui.event', 'ui.scene', 'ui.notice'], ['src/GuideScreen.tsx', 'src/GuideMapWalk.tsx', 'src/ScenePage.tsx']],
  ['정산', ['ui.summary'], ['src/SummaryScreen.tsx']],
  ['비교', ['ui.compare'], ['src/CompareScreen.tsx']],
  ['공통', ['ui.common', 'ui.gauge'], ['src/Gauge.tsx']],
  ['개발용 시험 화면', ['ui.test'], ['src/TestPage.tsx']],
]
const keys = Object.keys(ui)
const used = new Set()
w('## 1. 화면별 문구')
w()
w('| 화면 | 문구 수 | 글자 수 | 키 묶음 | 주요 파일 |')
w('|---|---:|---:|---|---|')
for (const [name, prefixes, files] of screens) {
  const ks = keys.filter((k) => prefixes.some((p) => k.startsWith(p + '.')))
  ks.forEach((k) => used.add(k))
  const chars = ks.reduce((a, k) => a + ui[k].length, 0)
  w(`| ${name} | ${ks.length} | ${chars} | ${prefixes.join(' ')} | ${files.join(' ')} |`)
}
const rest = keys.filter((k) => !used.has(k))
if (rest.length) w(`| 분류 안 됨 | ${rest.length} | ${rest.reduce((a, k) => a + ui[k].length, 0)} | ${[...new Set(rest.map((k) => k.split('.').slice(0, 2).join('.')))].join(' ')} | |`)
const mgKeys = Object.keys(mg)
w(`| 미니게임 (minigame.json) | ${mgKeys.length} | ${mgKeys.reduce((a, k) => a + String(mg[k]).length, 0)} | minigame | src/MiniGame.tsx src/SeafoodFind.tsx src/GuideScreen.tsx |`)
const dlKeys = Object.keys(dl)
w(`| 대화 (dialogue.json) | ${dlKeys.length} | ${dlKeys.reduce((a, k) => a + String(dl[k]).length, 0)} | dialogue | src/GuideScreen.tsx |`)
w()
w(`합계는 ui ${keys.length}개와 minigame ${mgKeys.length}개와 dialogue ${dlKeys.length}개이다.`)
w()

w('### 긴 문구 상위 10')
w()
w('좁은 화면에서 줄바꿈과 잘림을 점검할 대상이다.')
w()
w('| 키 | 글자 수 |')
w('|---|---:|')
const all = [...keys.map((k) => [k, ui[k]]), ...mgKeys.map((k) => [k, mg[k]]), ...dlKeys.map((k) => [k, dl[k]])]
for (const [k, v] of all.sort((a, b) => String(b[1]).length - String(a[1]).length).slice(0, 10)) w(`| ${k} | ${String(v).length} |`)
w()

// 2. 간격과 CSS
const strip = css.replace(/\/\*[\s\S]*?\*\//g, '')
const rootVars = [...strip.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])
const uniqVars = new Map()
for (const [k, v] of rootVars) if (!uniqVars.has(k)) uniqVars.set(k, v)
const hist = (re) => {
  const m = new Map()
  for (const x of strip.matchAll(re)) for (const n of x[1].match(/-?\d+(\.\d+)?px/g) ?? []) m.set(n, (m.get(n) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}
const pad = hist(/\bpadding[a-z-]*\s*:\s*([^;}]+)/g)
const mar = hist(/\bmargin[a-z-]*\s*:\s*([^;}]+)/g)
const gap = hist(/\b(?:gap|row-gap|column-gap)\s*:\s*([^;}]+)/g)
const fs = hist(/\bfont-size\s*:\s*([^;}]+)/g)
const radius = hist(/\bborder-radius\s*:\s*([^;}]+)/g)
const top = (h, n = 12) => h.slice(0, n).map(([v, c]) => `${v} (${c})`).join(', ')
const media = [...new Set([...strip.matchAll(/@media\s*([^{]+)\{/g)].map((m) => m[1].trim()))]
const hexes = new Set([...strip.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase()))
const varUses = (strip.match(/var\(--/g) ?? []).length
w('## 2. 간격과 스타일')
w()
w(`스타일은 src/styles 의 공통과 일정 설계와 가이드 진행 세 파일과 src/office.css 이다. ${css.split('\n').length}줄이다. 변수 ${uniqVars.size}개를 정의했고 var() 사용은 ${varUses}번이다. 색 글자값(#...)은 ${hexes.size}종이다.`)
w('간격과 크기는 대부분 CSS 안에 값이 그대로 적혀 있다. 표로 뺀 것은 변수로 정의된 값뿐이다.')
w()
w('| 항목 | 많이 쓰는 값 (횟수) |')
w('|---|---|')
w(`| padding | ${top(pad)} |`)
w(`| margin | ${top(mar)} |`)
w(`| gap | ${top(gap)} |`)
w(`| font-size | ${top(fs)} |`)
w(`| border-radius | ${top(radius)} |`)
w()
w(`서로 다른 px 값의 종류는 padding ${pad.length}종, margin ${mar.length}종, gap ${gap.length}종, font-size ${fs.length}종, border-radius ${radius.length}종이다.`)
w('값의 종류가 많을수록 화면마다 간격이 조금씩 달라 보인다. 간격 단계(예: 4와 8와 12와 16와 24)를 표로 정하고 변수로 바꾸면 줄일 수 있다. 이 작업은 하지 않았다. 사용자의 결정이 필요하다.')
w()
w('### 화면 크기 분기(media query)')
w()
for (const m of media) w(`- ${m}`)
if (!media.length) w('- 없음')
w()
w('### 변수로 정의된 값')
w()
w('| 변수 | 값 |')
w('|---|---|')
for (const [k, v] of uniqVars) w(`| ${k} | ${v.replace(/\|/g, '/')} |`)
w()

// 3. 리소스
const walk = (dir, acc = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, acc)
    else acc.push([p.replace(/\\/g, '/'), statSync(p).size])
  }
  return acc
}
const group = (root) => {
  const m = new Map()
  for (const [p, s] of walk(root)) {
    const rel = p.slice(root.length + 1)
    const k = rel.includes('/') ? rel.split('/')[0] : '(바로 아래)'
    const e = m.get(k) ?? { n: 0, size: 0, ext: new Map() }
    const x = extname(p).slice(1)
    e.n++
    e.size += s
    e.ext.set(x, (e.ext.get(x) ?? 0) + 1)
    m.set(k, e)
  }
  return m
}
w('## 3. 리소스 현황')
w()
w('빌드에 들어가는 그림은 src/assets 아래이다. assets 폴더는 원본과 작업 중인 그림이고 배포에 들어가지 않는다.')
w()
for (const root of ['src/assets', 'assets']) {
  const g = group(root)
  const total = [...g.values()].reduce((a, e) => a + e.size, 0)
  const cnt = [...g.values()].reduce((a, e) => a + e.n, 0)
  w(`### ${root}`)
  w()
  w(`파일 ${cnt}개이고 ${mb(total)}MB이다.`)
  w()
  w('| 폴더 | 파일 수 | 크기(MB) | 형식 |')
  w('|---|---:|---:|---|')
  for (const [k, e] of [...g.entries()].sort((a, b) => b[1].size - a[1].size)) w(`| ${k} | ${e.n} | ${mb(e.size)} | ${[...e.ext.entries()].map(([x, c]) => `${x} ${c}`).join(', ')} |`)
  w()
}
const rootFiles = readdirSync('.').filter((f) => /\.(webp|png|jpg|mp4)$/.test(f))
if (rootFiles.length) {
  w('### 저장소 루트의 그림 파일')
  w()
  w('루트에 놓인 그림은 참고 이미지이다. 위치를 assets 아래로 옮길지 정해야 한다.')
  w()
  for (const f of rootFiles) w(`- ${f} (${mb(statSync(f).size)}MB)`)
  w()
}
writeFileSync('.shared/screen-inventory.md', out.join('\n') + '\n')
console.log('screen-inventory 작성')
