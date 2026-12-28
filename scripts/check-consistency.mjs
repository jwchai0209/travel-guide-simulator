// 결정 문서와 데이터와 생성 문서가 서로 어긋나지 않는지 본다.
// 사용법: npm run consistency
// 오류가 있으면 종료 코드 1이다. 경고는 알리기만 한다.
// 비교 기준은 CLAUDE.md 의 확정 결정과 .shared 문서이다. 값의 원본은 src/data 이다.

import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const read = (f) => readFileSync(f, 'utf8')
const json = (f) => JSON.parse(read(f))
const errors = []
const warnings = []

const balance = json('src/data/balance.json')
const guests = json('src/data/guests.json')
const events = json('src/data/events.json')
const cities = json('src/data/cities.json')
const places = json('src/data/places.json')

// 결정 4. 기본 일정은 3박 4일이다.
if (balance.itinerary.tripNights !== 3) errors.push(`결정 4 위반: 기본 박수가 ${balance.itinerary.tripNights}이다. 3박이어야 한다 (balance.json itinerary.tripNights)`)

// 결정 3. 기본 손님은 가족과 커플과 혼자 여행자 3종이고 히든 손님은 드물다.
const normal = guests.filter((g) => !g.hidden)
const kinds = new Set(normal.map((g) => g.id.split('-')[0]))
for (const k of ['family', 'couple', 'solo']) if (!kinds.has(k)) errors.push(`결정 3 위반: 기본 손님 종류 ${k}가 없다 (guests.json)`)
if (kinds.size !== 3) warnings.push(`기본 손님 종류가 3종이 아니다: ${[...kinds].join(', ')}`)
const weight = (list) => list.reduce((a, g) => a + g.spawnWeight, 0)
const hiddenShare = weight(guests.filter((g) => g.hidden)) / weight(guests)
if (hiddenShare > 0.1) warnings.push(`히든 손님 배정 비중이 ${(hiddenShare * 100).toFixed(1)}퍼센트이다. 드문 보너스 요소라는 결정과 맞는지 본다`)

// 이벤트 구조. 긍정 부정 중립 각 3단계와 희소와 매우 희소가 있어야 한다.
const tiers = new Set(events.map((e) => e.tier))
for (const side of ['positive', 'neutral', 'negative']) for (const n of [1, 2, 3]) if (!tiers.has(`${side}${n}`)) errors.push(`이벤트 단계 ${side}${n}이 비어 있다 (events.json)`)
for (const rare of ['rare', 'veryRare']) if (!tiers.has(rare)) errors.push(`특별 이벤트 ${rare}가 비어 있다 (events.json)`)
const ids = events.map((e) => e.id)
for (const id of ids.filter((x, i) => ids.indexOf(x) !== i)) errors.push(`이벤트 id 중복 ${id}`)

// 정산. 등급 경계는 S부터 D까지 내림차순이고 수수료표가 S부터 F까지 같은 등급을 쓴다.
const cuts = balance.settlement.gradeCuts
if (cuts.map((c) => c[0]).join('') !== 'SABCD') errors.push('등급 경계 순서가 S A B C D가 아니다 (balance.json settlement.gradeCuts)')
for (let i = 1; i < cuts.length; i++) if (!(cuts[i][1] < cuts[i - 1][1])) errors.push(`등급 경계가 내림차순이 아니다: ${cuts[i - 1][0]} ${cuts[i - 1][1]} 다음 ${cuts[i][0]} ${cuts[i][1]}`)
for (const key of ['fixedRate', 'tipPerPerson']) for (const g of 'SABCDF') if (!(g in balance.settlement.fee[key])) errors.push(`수수료표 ${key}에 등급 ${g}가 없다`)
for (const g of 'SABCDF') if (!(g in balance.growth.xpByGrade)) errors.push(`성장 경험치표에 등급 ${g}가 없다`)

// .shared/updates.md 에 마지막으로 적은 등급 경계가 지금 값과 같은지 본다.
const updates = read('.shared/updates.md')
const cutMentions = [...updates.matchAll(/등급 경계가 S (\d+)과 A (\d+)과 B (\d+)과 C (\d+)과 D (\d+)/g)]
if (cutMentions.length > 0) {
  const last = cutMentions[cutMentions.length - 1].slice(1).map(Number)
  const now = cuts.map((c) => c[1])
  if (last.join() !== now.join()) warnings.push(`updates.md 가 마지막으로 적은 등급 경계 ${last.join(' ')}가 balance.json 의 ${now.join(' ')}와 다르다. 변경 기록을 덧붙인다`)
}

// 결정 5. 게임 오버는 없다.
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : []
})
for (const f of walk('src')) if (/game ?over|gameOver|GAME_OVER/.test(read(f))) errors.push(`결정 5 위반 의심: 게임 오버 표현이 있다 (${f})`)

// 결정 1과 MVP 범위. CLAUDE.md 의 문구와 지금 데이터를 맞춰 본다.
if (cities.length !== 1) warnings.push(`도시가 ${cities.length}개이다. MVP 결정은 미항 1개이다. 다중 도시를 시작했다면 CLAUDE.md 를 고친다`)
const claude = read('CLAUDE.md')
const count = claude.match(/장소 카드는 (\d+)장이다/)
if (!count) warnings.push('CLAUDE.md 에서 장소 카드 수 문장을 찾지 못했다. 검사 규칙을 맞춘다')
else if (Number(count[1]) !== places.length) warnings.push(`CLAUDE.md 는 장소 카드를 ${count[1]}장으로 적었는데 실제는 ${places.length}장이다. CLAUDE.md 갱신은 사용자 확인 뒤에 한다`)

// 생성 문서가 낡지 않았는지 본다. 생성 스크립트를 돌려 비교하고 원래 내용으로 되돌린다.
for (const [script, out] of [['scripts/build-balance-doc.mjs', '.shared/balance-table.md'], ['scripts/build-screen-inventory.mjs', '.shared/screen-inventory.md']]) {
  const before = read(out)
  try {
    execFileSync('node', [script], { stdio: 'pipe' })
    if (read(out) !== before) warnings.push(`${out} 가 낡았다. node ${script} 로 다시 만든다`)
  } catch (e) {
    warnings.push(`${script} 실행 실패: ${String(e.message).split('\n')[0]}`)
  } finally {
    writeFileSync(out, before)
  }
}

for (const w of warnings) console.log(`경고 ${w}`)
for (const e of errors) console.log(`오류 ${e}`)
console.log(errors.length ? `일관성 검사 실패. 오류 ${errors.length}건 경고 ${warnings.length}건` : `일관성 검사 통과. 경고 ${warnings.length}건`)
process.exit(errors.length ? 1 : 0)
