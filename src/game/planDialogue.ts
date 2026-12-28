import { balance } from '../data/balance'
import { CHECK_IN } from '../data/lodgings'
import data from '../data/planDialogue.json'
import type { Guest, Place, Tag } from '../data/types'
import {
  CHECKIN_STAY_MINUTES,
  autoMode,
  checkPlacement,
  checkSpan,
  dayLegs,
  hasNewLodging,
  homeEnd,
  isRentalDay,
  isUsedElsewhere,
  matchedTags,
  newPlacement,
  nextBandSlot,
  pickedIds,
  staminaTimeline,
  stayLodging,
} from './itinerary'
import type { Itinerary } from './itinerary'
import { validateItinerary } from './itineraryRules'
import { t } from '../strings'
import { streamRng } from './rng'
import type { Rng } from './rng'

// 추리 대화로 일정을 만든다. 날짜마다 손님의 단서를 듣고 제안을 고르면 그 제안이 그날 일정이 된다.
// 제안 평가(정답과 무난과 오답)가 신뢰를 쌓는다. 모든 계산은 손님과 선택 기록만으로 같은 결과를 낸다.
export type Pace = 'light' | 'normal' | 'packed'
export type DialogueGrade = 'right' | 'ok' | 'wrong'

// 장면의 제안 묶음이다. 묶음 하나가 어울리는 태그 몇 개를 정한다. 속도와 체크인은 손님에 맞춰 묶음마다 따로 붙는다.
export interface DialogueGroup {
  id: string
  tags: Tag[]
}
export interface DialogueScene {
  id: string
  role: 'arrive' | 'mid' | 'last'
  groups: DialogueGroup[]
}
// 손님에게 보이는 제안 하나이다. 묶음에 속도와 첫날 체크인이 붙은 모양이다.
export interface DialogueChoice {
  id: string
  tags: Tag[]
  pace: Pace
  // 첫날에 숙소 체크인을 먼저 하는 제안이다.
  checkInFirst: boolean
}
const PACES: Pace[] = ['light', 'normal', 'packed']
// 날짜 하나의 선택 기록이다. highlight 는 그날 하이라이트로 정한 장소이다.
export interface DialoguePick {
  day: number
  choice: string
  highlight?: string
}

const SCENES = data.scenes as DialogueScene[]
const B = balance.dialogue

// 날짜에 맞는 장면이다. 첫날은 도착, 마지막 날은 출발, 그 사이는 두 장면을 번갈아 쓴다.
export function sceneOf(day: number, days: number): DialogueScene {
  if (day <= 0) return SCENES.find((s) => s.role === 'arrive')!
  if (day >= days - 1) return SCENES.find((s) => s.role === 'last')!
  const mids = SCENES.filter((s) => s.role === 'mid')
  return mids[(day - 1) % mids.length]
}

// 손님 체력에 어울리는 다니는 속도이다.
export function idealPace(guest: Guest): Pace {
  return guest.stamina < B.paceCuts.light ? 'light' : guest.stamina < B.paceCuts.normal ? 'normal' : 'packed'
}
// 첫날 짐부터 맡는 것이 어울리는 손님이다. 인원이 많거나 체력이 낮다.
export const needsCheckInFirst = (guest: Guest): boolean => guest.partySize >= 3 || guest.stamina < B.luggageStamina

// 장면의 제안 셋을 손님에 맞춰 만든다. 손님 취향과 겹치는 묶음 하나에 손님 체력에 어울리는 속도를 붙이고 나머지 둘에는 다른 속도를 붙인다.
// 첫날은 짐이 많은 손님이면 그 묶음에, 아니면 다른 묶음에 체크인 먼저를 붙인다. 그래서 정답이 항상 하나 있다.
// 보이는 순서와 어긋나는 속도는 날짜로 돌린다. 시드 없이 손님과 날짜만으로 정해진다.
export function choicesFor(guest: Guest, scene: DialogueScene, day: number): DialogueChoice[] {
  const n = scene.groups.length
  const ordered = scene.groups.map((_g, i) => scene.groups[(i + day) % n])
  const star = Math.max(0, ordered.findIndex((g) => g.tags.some((t) => guest.preferredTags.includes(t))))
  const ideal = idealPace(guest)
  const others = PACES.filter((p) => p !== ideal)
  if (day % 2 === 1) others.reverse()
  const checkIn = needsCheckInFirst(guest) ? star : (star + 1) % n
  let o = 0
  return ordered.map((g, i) => ({ id: g.id, tags: g.tags, pace: i === star ? ideal : others[o++ % others.length], checkInFirst: scene.role === 'arrive' && i === checkIn }))
}

// 제안 평가. 취향 태그가 하나라도 겹치고 속도(첫날은 짐 처리)가 맞으면 정답이다. 하나만 맞으면 무난이다.
export function gradeChoice(guest: Guest, scene: DialogueScene, choice: DialogueChoice): DialogueGrade {
  const tagFit = choice.tags.some((t) => guest.preferredTags.includes(t))
  const paceFit = scene.role === 'arrive' ? needsCheckInFirst(guest) === !!choice.checkInFirst : choice.pace === idealPace(guest)
  return tagFit && paceFit ? 'right' : tagFit || paceFit ? 'ok' : 'wrong'
}

export const choiceOf = (guest: Guest, scene: DialogueScene, day: number, id: string): DialogueChoice | undefined => choicesFor(guest, scene, day).find((c) => c.id === id)

// 제안 문구이다. 첫날은 앞머리가 붙고 묶음 문구와 속도 꼬리가 이어진다.
export function choiceLabel(scene: DialogueScene, choice: DialogueChoice): string {
  const lead = scene.role === 'arrive' ? `${t(choice.checkInFirst ? 'dialogue.plan.lead.checkin' : 'dialogue.plan.lead.direct')} ` : ''
  return `${lead}${t(`dialogue.plan.group.${choice.id}`)} ${t(`dialogue.plan.pace.${choice.pace}`)}`
}

// 선택 기록에서 신뢰를 센다. 모르는 선택은 센 점수가 없다.
export function trustOf(guest: Guest, picks: DialoguePick[] | undefined, days: number): number {
  let sum = 0
  for (const p of picks ?? []) {
    // 선호 퀴즈를 맞히면 날이 -1이고 choice 가 quiz:태그 인 기록이 남는다.
    if (p.day < 0) {
      if (p.choice.startsWith('quiz:')) sum += B.points.quiz
      continue
    }
    const scene = sceneOf(p.day, days)
    const c = choiceOf(guest, scene, p.day, p.choice)
    if (c) sum += B.points[gradeChoice(guest, scene, c)]
  }
  return sum
}
export function gradeCounts(guest: Guest, picks: DialoguePick[] | undefined, days: number): Record<DialogueGrade, number> {
  const out: Record<DialogueGrade, number> = { right: 0, ok: 0, wrong: 0 }
  for (const p of picks ?? []) {
    if (p.day < 0) continue
    const scene = sceneOf(p.day, days)
    const c = choiceOf(guest, scene, p.day, p.choice)
    if (c) out[gradeChoice(guest, scene, c)]++
  }
  return out
}

// 손님이 장면마다 흘리는 단서의 문구 키이다. 취향 하나와 체력이나 짐 하나이다. 같은 시드는 같은 단서를 낸다.
export function cuesOf(guest: Guest, scene: DialogueScene, day: number, seed: number): string[] {
  const rnd: Rng = streamRng(seed, `dialogue.${day}`)
  const pref = guest.preferredTags[Math.floor(rnd() * guest.preferredTags.length)]
  const second = scene.role === 'arrive' ? (needsCheckInFirst(guest) ? 'luggage_yes' : 'luggage_no') : { light: 'low', normal: 'mid', packed: 'high' }[idealPace(guest)]
  const v1 = Math.floor(rnd() * 2)
  const v2 = Math.floor(rnd() * 2)
  return [`dialogue.plan.cue.${pref}.${v1}`, `dialogue.plan.cue.${second}.${v2}`]
}

// 제안에 어울리는 장소 순서이다. 제안의 태그가 많이 겹치는 곳이 앞이고 손님 취향과 숨은 장소와 숙소 근처가 가점이다.
function rankPlaces(it: Itinerary, d: number, choice: DialogueChoice, guest: Guest, places: Place[]): Place[] {
  const zone = stayLodging(it, Math.min(d, it.nights - 1)).zoneId
  const home = homeEnd(it, d).zoneId
  const score = (p: Place) =>
    3 * p.tags.filter((t) => choice.tags.includes(t)).length + matchedTags(p, guest).length + (p.id === guest.hiddenPlace ? 4 : 0) + (p.zoneId === zone || p.zoneId === home ? 1 : 0)
  return places
    .filter((p) => p.tags.some((t) => choice.tags.includes(t)) && !isUsedElsewhere(it, d, p.id, places))
    .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))
}

// 장소 하나를 그날 일정 뒤에 자동 배치한다. 지도에서 누르는 것과 같은 규칙이다. 넣을 수 없거나 체력이 바닥나거나 시간이 겹치면 null이다.
function addPlace(it: Itinerary, d: number, place: Place, guest: Guest, places: Place[]): Itinerary | null {
  const withPick: Itinerary = { ...it, days: it.days.map((x, i) => (i === d ? { ...x, picks: [...pickedIds(x), place.id] } : x)) }
  const slot = nextBandSlot(withPick, d, place, places)
  if (slot === null || checkPlacement(withPick, d, place.id, slot, places) !== 'ok') return null
  const added: Itinerary = { ...withPick, days: withPick.days.map((x, i) => (i === d ? { ...x, placements: [...x.placements, newPlacement(place.id, slot, places)] } : x)) }
  const rental = isRentalDay(it, d)
  const into = dayLegs(added, d, places).find((l) => l.to?.placeId === place.id)
  const withMode: Itinerary = into && !rental
    ? { ...added, days: added.days.map((x, i) => (i === d ? { ...x, placements: x.placements.map((pl) => (pl.placeId === place.id ? { ...pl, travelMode: autoMode(into.fromPlace, into.toPlace) } : pl)) } : x)) }
    : added
  const ret = dayLegs(withMode, d, places).find((l) => l.kind === 'return')
  const done: Itinerary = ret && !rental ? { ...withMode, days: withMode.days.map((x, i) => (i === d ? { ...x, returnMode: autoMode(ret.fromPlace, ret.toPlace) } : x)) } : withMode
  if (staminaTimeline(done, guest, places)[d].end < 0) return null
  const report = validateItinerary(done, places)
  if (report.hard.length > 0 || report.conflicts.length > 0) return null
  return done
}

// 체크인 카드를 그날 가장 이른 자리에 놓는다. 새 숙소에 드는 날이 아니면 그대로이다.
function placeCheckInFirst(it: Itinerary, d: number, places: Place[]): Itinerary {
  if (!hasNewLodging(it, d)) return it
  const lodging = stayLodging(it, d)
  for (let m = CHECK_IN.min; m <= CHECK_IN.max; m += 30) {
    const next: Itinerary = { ...it, stays: it.stays.map((s, i) => (i === d ? { ...s, checkIn: m } : s)) }
    if (checkSpan(next, d, lodging.id, lodging.id, m, m + CHECKIN_STAY_MINUTES, places, next.stays[d].checkInMode) === 'ok') return next
  }
  return it
}

// 선택 기록으로 일정을 만든다. 항공권과 숙소와 렌터카는 그대로 두고 날짜별 장소와 체크인 카드와 하이라이트만 다시 만든다.
export function compileDialogue(base: Itinerary, picks: DialoguePick[], guest: Guest, places: Place[]): Itinerary {
  let cur: Itinerary = {
    ...base,
    stays: base.stays.map((s) => ({ ...s, checkIn: null })),
    days: base.days.map((d) => ({ placements: [], picks: [], rental: d.rental })),
  }
  const days = base.days.length
  for (const pick of [...picks].sort((a, b) => a.day - b.day)) {
    if (pick.day < 0 || pick.day >= days) continue
    const choice = choiceOf(guest, sceneOf(pick.day, days), pick.day, pick.choice)
    if (!choice) continue
    if (choice.checkInFirst) cur = placeCheckInFirst(cur, pick.day, places)
    const want = B.paceCount[choice.pace]
    let count = 0
    for (const place of rankPlaces(cur, pick.day, choice, guest, places)) {
      if (count >= want) break
      const next = addPlace(cur, pick.day, place, guest, places)
      if (next) {
        cur = next
        count++
      }
    }
    const placed = cur.days[pick.day].placements.map((pl) => pl.placeId)
    if (pick.highlight && placed.includes(pick.highlight)) cur = { ...cur, days: cur.days.map((x, i) => (i === pick.day ? { ...x, highlight: pick.highlight } : x)) }
  }
  return cur
}

// 날짜마다 고르는 방식이다. best는 정답이 있으면 정답이고 worst는 오답이다. 개발용 자동 선택과 시험이 쓴다.
export type PickStrategy = 'best' | 'worst' | 'first'
const RANK: Record<DialogueGrade, number> = { right: 2, ok: 1, wrong: 0 }
export function autoPicks(base: Itinerary, guest: Guest, places: Place[], strategy: PickStrategy = 'best'): DialoguePick[] {
  const days = base.days.length
  const picks: DialoguePick[] = []
  for (let day = 0; day < days; day++) {
    const scene = sceneOf(day, days)
    const choices = choicesFor(guest, scene, day)
    const ranked = [...choices].sort((a, b) => (RANK[gradeChoice(guest, scene, b)] - RANK[gradeChoice(guest, scene, a)]) * (strategy === 'worst' ? -1 : 1))
    const choice = strategy === 'first' ? choices[0] : ranked[0]
    const trial = compileDialogue(base, [...picks, { day, choice: choice.id }], guest, places)
    const first = [...trial.days[day].placements].sort((a, b) => a.startMinute - b.startMinute)[0]
    picks.push({ day, choice: choice.id, highlight: first?.placeId })
  }
  return picks
}
