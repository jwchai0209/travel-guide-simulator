// 세션 35 검증용 시뮬레이션. 게임 로직만 불러 화면 없이 판을 돌린다. 밸런스 수치는 바꾸지 않는다.
// 실행. npx vite build --ssr scripts/sim.ts --outDir /tmp/sim-out --emptyOutDir && node /tmp/sim-out/sim.js
import { cities } from '../src/data/cities'
import { guestDefs, createGuest } from '../src/data/guests'
import { places as allPlaces } from '../src/data/places'
import { kindOf } from '../src/data/events'
import type { GameEvent } from '../src/data/events'
import type { Guest, Place } from '../src/data/types'
import { rollItinerary, eventKey } from '../src/game/events'
import { PHOTO_MAX_PER_RUN, PHOTO_PERIODS, PHOTO_SHOTS, averageScore, isPhotoPlace, photoEffect, shotScore, gaugePos } from '../src/game/photo'
import { settle } from '../src/game/settlement'
import {
  autoFill, budgetTotal, checkPlacement, createItinerary, dayBounds, dayLegs, dayRange, dayWarnings, endMinute, formatMinute, isOverBudget,
  itineraryCost, missingRequired, newPlacement, recommendFor, requiredIds, sortedPlacements, staminaTimeline, totalPenalty,
} from '../src/game/itinerary'
import type { Itinerary } from '../src/game/itinerary'

const city = cities[0]
const places: Place[] = allPlaces.filter((p) => p.cityId === city.id)
const gdef = (id: string) => guestDefs.find((d) => d.id === id)!
const mkGuest = (id: string): Guest => createGuest(gdef(id), 99)
const withPlace = (it: Itinerary, d: number, placeId: string, start: number): Itinerary => ({
  ...it, days: it.days.map((x, i) => (i === d ? { ...x, placements: [...x.placements, newPlacement(placeId, start, places)] } : x)),
})

// 직접 배치 흉내. 필수 장소를 날짜에 나눠 넣고, 그날 추천 순서로 하루 최대 maxPerDay곳을 채운다. 체력이 바닥나면 되돌린다.
function manualPlan(guest: Guest, maxPerDay: number): Itinerary {
  let it = createItinerary()
  const must = [...requiredIds(guest)]
  for (let d = 0; d < it.days.length; d++) {
    const b = dayBounds(it, d)
    let t = Math.max(b.from + 30, 9 * 60)
    let n = 0
    for (let guard = 0; guard < 40 && n < maxPerDay && t < b.to; guard++) {
      const recs = recommendFor(it, d, t, guest, places)
      const mustHere = d >= 1 ? recs.find((r) => must.includes(r.place.id)) : undefined
      const pick = mustHere ?? recs.find((r) => r.inBest && r.matched.length > 0 && !r.required) ?? recs[0]
      if (!pick) { t += 30; continue }
      const next = withPlace(it, d, pick.place.id, t)
      if (staminaTimeline(next, guest, places)[d].end < 0) { t += 30; continue }
      it = next
      n++
      t = endMinute(sortedPlacements(it.days[d]).at(-1)!) + 40
      const k = must.indexOf(pick.place.id)
      if (k >= 0) must.splice(k, 1)
    }
  }
  return it
}

// 사람이 누르는 흉내. 게이지 중앙에서 표준편차 sd만큼 흩어지게 탭한다.
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())
function playPhoto(sd: number): { score: number; ms: number } {
  const shots: number[] = []
  let ms = 0
  for (let i = 0; i < PHOTO_SHOTS; i++) {
    const pos = Math.min(1, Math.max(0, 0.5 + gauss() * sd))
    shots.push(shotScore(pos))
    ms += (PHOTO_PERIODS[i] ?? 1400) * (0.25 + Math.random() * 0.75) + 600
  }
  void gaugePos
  return { score: averageScore(shots), ms: ms + 1500 }
}

interface RunOpts { guest: Guest; it: Itinerary; label: string; photo: 'play' | 'skip'; sd?: number }
interface RunOut { label: string; guest: string; grade: string; score: number; fee: number; cards: number; photos: number; photoMs: number[]; est: number; over: boolean; pen: number; warn: number; miss: number }

// 가이드 진행과 정산을 GuideScreen과 같은 순서로 흉내 낸다.
function playRun(o: RunOpts): RunOut {
  const { guest, it } = o
  const rolled = rollItinerary(it, guest, places)
  const out: Record<string, GameEvent[]> = Object.fromEntries(Object.entries(rolled).map(([k, v]) => [k, [...v]]))
  let cards = 0
  let photos = 0
  const photoMs: number[] = []
  let est = 0
  it.days.forEach((day, d) => {
    for (const pl of sortedPlacements(day)) {
      cards += 3
      est += 3 * 1.5
      const place = places.find((p) => p.id === pl.placeId)!
      for (const e of rolled[eventKey(d, pl.placeId)] ?? []) {
        cards++
        est += 5
        const ch = e.choices[Math.floor(Math.random() * e.choices.length)]
        out[eventKey(d, pl.placeId)].push({ id: `choice-${ch.id}`, tier: 'neutral1', text: ch.label, stamina: ch.stamina, satisfaction: ch.satisfaction, cost: ch.cost, choices: [] })
      }
      if (isPhotoPlace(place) && photos < PHOTO_MAX_PER_RUN) {
        photos++
        cards++
        if (o.photo === 'play') {
          const r = playPhoto(o.sd ?? 0.15)
          photoMs.push(r.ms)
          est += r.ms / 1000
          const fx = photoEffect(r.score, guest)
          out[eventKey(d, pl.placeId)].push({ id: `photo-${d}`, tier: 'neutral1', text: `사진 ${r.score}`, ...fx, choices: [] })
        } else est += 1.5
      }
    }
    if (day.placements.length > 0) { cards++; est += 1.5 }
    cards++
    est += 1.5
  })
  const s = settle(it, guest, city, places, out)
  const warn = it.days.reduce((a, _d, i) => a + dayWarnings(it, i, guest, places).length, 0)
  return { label: o.label, guest: guest.id, grade: s.grade, score: s.score, fee: s.fee, cards, photos, photoMs, est: Math.round(est), over: s.overBudget, pen: totalPenalty(it, places, guest), warn, miss: missingRequired(it, guest).length }
}

const rows: RunOut[] = []
const order: [string, string, 'play' | 'skip'][] = [
  ['family', 'auto', 'play'], ['couple', 'auto', 'play'], ['solo-m', 'auto', 'skip'],
  ['family', 'manual', 'play'], ['couple', 'manual', 'play'], ['solo-f', 'manual', 'play'],
  ['couple', 'auto', 'play'], ['solo-m', 'manual', 'skip'], ['family', 'auto', 'play'], ['solo-f', 'auto', 'play'],
]
order.forEach(([gid, mode, photo], i) => {
  let guest = mkGuest(gid)
  let it = mode === 'auto' ? autoFill(createItinerary(), guest, places) : manualPlan(guest, gid === 'family' ? 3 : 4)
  // 사진 장소가 없는 판은 사진 장소가 나올 때까지 손님을 다시 뽑는다. 시험 대상 판에는 사진 장소를 보장한다.
  for (let k = 0; photo === 'play' && !it.days.some((d) => d.placements.some((p) => isPhotoPlace(places.find((x) => x.id === p.placeId)))) && k < 30; k++) {
    guest = mkGuest(gid)
    it = mode === 'auto' ? autoFill(createItinerary(), guest, places) : manualPlan(guest, gid === 'family' ? 3 : 4)
  }
  rows.push(playRun({ guest, it, label: `${i + 1} ${mode}`, photo }))
})
console.log('## 열 판')
console.log('| 판 | 손님 | 일정 | 등급 | 점수 | 가이드비 | 카드 수 | 사진 | 추정 진행 시간(초) | 예산 초과 | 감점 | 경고 | 필수 누락 |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|')
rows.forEach((r, i) => console.log(`| ${i + 1} | ${r.guest} | ${r.label.split(' ')[1]} | ${r.grade} | ${r.score} | ${r.fee / 10000}만 | ${r.cards} | ${r.photos} | ${r.est} | ${r.over ? '예' : '아니오'} | ${r.pen} | ${r.warn} | ${r.miss} |`))
const ph = rows.flatMap((r) => r.photoMs)
console.log(`미니게임 모델 시간(초): n=${ph.length}, 평균 ${(ph.reduce((a, b) => a + b, 0) / Math.max(1, ph.length) / 1000).toFixed(1)}, 최소 ${(Math.min(...ph) / 1000).toFixed(1)}, 최대 ${(Math.max(...ph) / 1000).toFixed(1)}`)
for (const m of ['auto', 'manual']) {
  const xs = rows.filter((r) => r.label.endsWith(m)).map((r) => r.est)
  console.log(`${m} 추정 진행 시간 평균(초): ${Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)}`)
}

// 히든 손님
console.log('\n## 히든 손님 각 40판, 직접 배치 흉내')
for (const id of ['riddle', 'fickle']) {
  const gs: Record<string, number> = {}
  let crash = 0
  let sum = 0
  for (let i = 0; i < 40; i++) {
    try {
      const g = mkGuest(id)
      const r = playRun({ guest: g, it: manualPlan(g, 4), label: 'h manual', photo: 'play' })
      gs[r.grade] = (gs[r.grade] ?? 0) + 1
      sum += r.score
    } catch (e) { crash++; console.log(String(e)) }
  }
  console.log(id, JSON.stringify(gs), `평균 점수 ${(sum / (40 - crash)).toFixed(1)}`, `크래시 ${crash}`)
}

// 극단적인 일정
console.log('\n## 극단 일정')
const ex = (name: string, guest: Guest, it: Itinerary) => {
  try {
    const rolled = rollItinerary(it, guest, places)
    const s = settle(it, guest, city, places, rolled)
    const warns = it.days.flatMap((_d, i) => dayWarnings(it, i, guest, places))
    console.log(`- ${name}. 등급 ${s.grade}, 점수 ${s.score}, 가이드비 ${s.fee}, 예산초과 ${s.overBudget}(비용 ${itineraryCost(it, guest, places)} / 예산 ${budgetTotal(guest)}), 계획감점 ${s.planPenalty}, 예산감점 ${s.budgetPenalty}, 체력감점 ${s.staminaPenalty}, 경고 ${warns.length}개${warns[0] ? ` 예. ${warns[0].slice(0, 40)}` : ''}, 리뷰 있음 ${s.review.length > 0}`)
  } catch (e) { console.log(`- ${name}. 크래시 ${String(e)}`) }
}
const fam = (() => { let g = mkGuest('family'); g = { ...g, budgetLevel: 'low' }; return g })()
const full = (g: Guest, ids: string[], perDay: number, start: number) => {
  let it = createItinerary()
  for (let d = 0; d < it.days.length; d++) {
    let t = Math.max(start, dayBounds(it, d).from + 30)
    for (let k = 0; k < perDay; k++) {
      const id = ids[(d * perDay + k) % ids.length]
      let placed = false
      for (let tt = t; tt < dayBounds(it, d).to && !placed; tt += 10) {
        if (checkPlacement(it, d, id, tt, places) === 'ok') { it = withPlace(it, d, id, tt); t = tt + (places.find((p) => p.id === id)!.stayMinutes) + 30; placed = true }
      }
    }
  }
  void g
  return it
}
const high = places.filter((p) => p.costLevel === 'high').map((p) => p.id)
ex('예산 초과(최소 예산 가족, 고가 장소 위주)', fam, full(fam, high.concat(['yacht-pier', 'harbor-cruise', 'scenic-train']), 3, 540))
const hard = [...places].sort((a, b) => b.staminaCost - a.staminaCost).map((p) => p.id)
ex('체력 바닥(체력 낮은 가족, 소모 큰 장소 하루 6곳)', { ...mkGuest('family'), stamina: 50 }, full(mkGuest('family'), hard, 6, 360))
ex('필수 장소 누락(아무 장소 없음)', mkGuest('couple'), createItinerary())
const noMust = (() => { const g = mkGuest('solo-m'); const rest = places.filter((p) => !requiredIds(g).includes(p.id)).map((p) => p.id); return { g, it: full(g, rest, 2, 600) } })()
ex('필수 장소 누락(필수만 뺀 일정)', noMust.g, noMust.it)
const night = places.filter((p) => p.bestStartHour >= 18).map((p) => p.id)
ex('밤 장소만', mkGuest('family'), full(mkGuest('family'), night, 2, 19 * 60))
ex('같은 장소 반복 시도(수산시장 매일 3회)', mkGuest('solo-m'), full(mkGuest('solo-m'), ['fish-market'], 3, 540))
const photoIds = places.filter((p) => p.tags.includes('photo')).map((p) => p.id)
ex(`사진 장소 ${photoIds.length}곳 전부`, mkGuest('couple'), full(mkGuest('couple'), photoIds, 3, 600))
// 같은 장소 반복을 규칙 우회 없이 직접 밀어 넣는다. 규칙 검사가 없는 경로에서도 크래시가 없는지 본다.
{
  const g = mkGuest('solo-m')
  let it = createItinerary()
  for (const [d, s] of [[1, 540], [1, 660], [1, 780], [2, 540]] as const) it = withPlace(it, d, 'history-museum', s)
  ex('같은 장소 강제 중복 배치(검사 우회)', g, it)
}
// 0시 집결 등 자동 완성 재현율
console.log('\n## 자동 완성 재현율 300판')
const stat = { midnight: 0, dup: 0, missing: 0, anyBad: 0, over: 0 }
for (let i = 0; i < 300; i++) {
  const g = mkGuest(['family', 'couple', 'solo-m', 'solo-f'][i % 4])
  const it = autoFill(createItinerary(), g, places)
  const mid = it.days.some((_d, k) => { const r = dayRange(it, k, places); return r && r.start === 0 })
  const ids = it.days.flatMap((d) => d.placements.map((p) => p.placeId))
  const dup = new Set(ids).size !== ids.length
  const miss = missingRequired(it, g).length > 0
  stat.midnight += +mid; stat.dup += +dup; stat.missing += +miss; stat.anyBad += +(mid || dup || miss); stat.over += +isOverBudget(it, g, places)
}
console.log(JSON.stringify(stat))
void formatMinute; void kindOf; void dayLegs
{
  const g = mkGuest('couple')
  const it = autoFill(createItinerary(), g, places)
  it.days.forEach((d, i) => console.log(i, sortedPlacements(d).map((p) => `${p.placeId}@${formatMinute(p.startMinute)}`).join(', '), JSON.stringify(dayRange(it, i, places))))
  const dd = new Map<number, number>()
  for (let n = 0; n < 300; n++) { const gg = mkGuest('couple'); const x = autoFill(createItinerary(), gg, places); x.days.forEach((_d, k) => { const r = dayRange(x, k, places); if (r && r.start === 0) dd.set(k, (dd.get(k) ?? 0) + 1) }) }
  console.log('0시 집결 일차별', JSON.stringify([...dd]))
}
{
  let nonFoodDup = 0
  for (let n = 0; n < 300; n++) {
    const x = autoFill(createItinerary(), mkGuest(['family', 'couple', 'solo-m', 'solo-f'][n % 4]), places)
    const ids = x.days.flatMap((d) => d.placements.map((p) => p.placeId))
    const seen = new Set<string>()
    for (const id of ids) { if (seen.has(id) && !places.find((p) => p.id === id)!.tags.includes('food')) nonFoodDup++; seen.add(id) }
  }
  console.log('맛집 아닌 장소 중복 건수', nonFoodDup)
}
