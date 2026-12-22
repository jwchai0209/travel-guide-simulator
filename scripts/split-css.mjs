// src/index.css 를 공통과 일정 설계와 가이드 진행 세 파일로 나눈다. 한 번 쓰는 도구이다.
// 규칙의 순서는 파일 안에서 원래 순서를 지킨다. 선택자가 한 화면의 클래스만 쓰면 그 화면 파일로 가고 나머지는 공통이다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import postcss from 'postcss'

const GUIDE = new Set(['guide', 'mini', 'mapwalk', 'walker', 'find', 'seafood', 'photo'])
const PLANNER = new Set([
  'planner', 'tl', 'timeline', 'lodging', 'ticket', 'stay', 'suggest', 'puzzle', 'route', 'required', 'must', 'stepbar', 'substep', 'step', 'tip',
  'flight', 'receipt', 'proposal', 'region', 'quad', 'piece', 'hatch', 'slot', 'rental', 'depart', 'checkin', 'transfer', 'taxi', 'airport', 'plane', 'unfit', 'fit',
])

const kindOfSelector = (sel) => {
  const kinds = new Set()
  for (const m of sel.matchAll(/\.([a-zA-Z][a-zA-Z0-9]*)/g)) {
    const base = m[1]
    if (GUIDE.has(base)) kinds.add('guide')
    else if (PLANNER.has(base)) kinds.add('planner')
  }
  return kinds
}

// 규칙 하나의 분류이다. 한 종류만 있으면 그 종류이고 아니면 공통이다.
const kindOfRule = (rule) => {
  const kinds = new Set()
  for (const sel of rule.selectors ?? [rule.selector]) {
    const k = kindOfSelector(sel)
    if (k.size === 0) return 'common'
    k.forEach((x) => kinds.add(x))
  }
  return kinds.size === 1 ? [...kinds][0] : 'common'
}

const src = readFileSync('src/index.css', 'utf8')
const root = postcss.parse(src)
const out = { common: [], planner: [], guide: [] }
let pending = []

const emit = (kind, text) => {
  if (pending.length) { out[kind].push(...pending); pending = [] }
  out[kind].push(text)
}

for (const node of root.nodes) {
  if (node.type === 'comment') { pending.push(node.toString()); continue }
  if (node.type === 'rule') { emit(kindOfRule(node), node.toString()); continue }
  if (node.type === 'atrule' && node.name === 'media' && node.nodes) {
    const parts = { common: [], planner: [], guide: [] }
    for (const child of node.nodes) {
      if (child.type === 'rule') parts[kindOfRule(child)].push(child.toString())
      else parts.common.push(child.toString())
    }
    const used = Object.keys(parts).filter((k) => parts[k].length)
    // 한 종류뿐이면 그 파일에, 여러 종류이면 각 파일에 같은 조건으로 나눠 담는다.
    for (const k of used) emit(k, `@media ${node.params} {\n  ${parts[k].join('\n  ')}\n}`)
    continue
  }
  emit('common', node.type === 'atrule' && !node.nodes ? node.toString() + ';' : node.toString())
}
if (pending.length) out.common.push(...pending)

mkdirSync('src/styles', { recursive: true })
const fix = (s) => s.replace(/@import "\.\/ui\//g, '@import "../ui/').replace(/url\('\.\/assets/g, "url('../assets").replace(/url\("\.\/assets/g, 'url("../assets')
const head = {
  common: '/* 공통. 색과 간격 변수와 버튼과 패널과 대화상자와 제목 화면처럼 여러 화면이 함께 쓰는 규칙이다. */',
  planner: '/* 일정 설계 화면. 시간표와 지도와 숙소와 항공권과 제안서이다. */',
  guide: '/* 가이드 진행 화면. 진행 카드와 지도 이동과 미니게임이다. */',
}
for (const k of ['common', 'planner', 'guide']) {
  writeFileSync(`src/styles/${k}.css`, `${head[k]}\n${fix(out[k].join('\n'))}\n`)
  console.log(k, out[k].length, '조각')
}
writeFileSync('src/index.css', "@import './styles/common.css';\n@import './styles/planner.css';\n@import './styles/guide.css';\n")
