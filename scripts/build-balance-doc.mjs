// 밸런스 수치 표를 읽기 쉬운 문서로 만든다.
// 사용법: node scripts/build-balance-doc.mjs
// 입력은 src/data/balance.json 과 src/data/balance.labels.json 이다. 출력은 .shared/balance-table.md 이다.
// 이 문서는 손으로 고치지 않는다. 값을 바꾸려면 balance.json 을 고치고 이 스크립트를 다시 돌린다.

import { readFileSync, writeFileSync } from 'node:fs'

const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const balance = read('src/data/balance.json')
const labels = read('src/data/balance.labels.json')

const SECTION_NAME = {
  settlement: '정산',
  itinerary: '일정과 체력과 예산',
  events: '이벤트',
  photo: '사진 미니게임',
  minigames: '미니게임 공통',
  seafood: '해산물 찾기',
  proposal: '최종 제안서',
  rounds: '회차',
  guests: '손님',
}

const show = (v) => (typeof v === 'object' && v !== null ? JSON.stringify(v).replace(/\|/g, '/') : String(v))

function rows(value, label, path, out) {
  if (typeof label === 'string') {
    out.push([path, show(value), label])
    return
  }
  for (const key of Object.keys(value)) rows(value[key], label[key], path ? `${path}.${key}` : key, out)
}

const out = []
out.push('# 밸런스 수치 표')
out.push('')
out.push('이 문서는 scripts/build-balance-doc.mjs 가 만든다. 손으로 고치지 않는다.')
out.push('값은 src/data/balance.json 에 있고 설명은 src/data/balance.labels.json 에 있다.')
out.push('모든 수치는 임시값이다. 밸런스 조정은 하지 않았다.')
out.push('표의 null은 하한 없음이다.')
out.push('')
for (const section of Object.keys(balance)) {
  const list = []
  rows(balance[section], labels[section], '', list)
  out.push(`## ${SECTION_NAME[section] ?? section}`)
  out.push('')
  out.push('| 키 | 값 | 설명 |')
  out.push('|---|---|---|')
  for (const [k, v, d] of list) out.push(`| ${section}.${k} | ${v} | ${d} |`)
  out.push('')
}
writeFileSync('.shared/balance-table.md', out.join('\n'))
console.log('밸런스 표 문서 생성')
