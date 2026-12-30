import { balance } from '../data/balance'
import { CHECK_IN } from '../data/lodgings'
import plan from '../data/planScenes.json'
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
  isInBestHours,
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
import { TALK_CLUE_AT, knownPrefs } from './talk'
import { applySegment } from './daySegments'

// 추리 대화로 일정을 만든다. 날짜마다 손님의 말 두 줄을 듣고 제안 셋 중 하나를 고르면 그 제안이 그날 일정이 된다.
// 장면은 형식(조건 교차와 양보 읽기 등)과 손님 유형별로 미리 써 둔 것이다. 제안마다 정답과 무난과 오답이 정해져 있다.
// 제안 평가가 신뢰를 쌓는다. 모든 계산은 손님과 선택 기록만으로 같은 결과를 낸다.
export type Pace = 'light' | 'normal' | 'packed'
export type DialogueGrade = 'right' | 'ok' | 'wrong'

// 손님에게 보이는 제안 하나이다. 장소와 속도와 첫날 체크인은 일정을 만들 때 쓴다.
export interface DialogueChoice {
  // 형식 번호와 버튼 글자이다. 예: 3.A. 교체안은 글자가 X이다.
  id: string
  labelKey: string
  tags: Tag[]
  pace: Pace
  // 첫날에 숙소 체크인을 먼저 하는 제안이다.
  checkInFirst: boolean
  // 제안 문구에 맞는 장소 목록이다. 있으면 이 안에서만 장소를 고른다. 없으면 태그로 고른다.
  places?: string[]
  grade: DialogueGrade
}
export interface DialogueScene {
  // 형식 번호와 손님 유형이다. 예: 3-family.
  id: string
  role: 'arrive' | 'mid' | 'last'
  form: string
  // 말 두 줄과 수첩 한 줄의 문구 키이다.
  cueKeys: string[]
  noteKey?: string
  choices: DialogueChoice[]
}
interface FormButton {
  tags: Tag[]
  pace: Pace
  checkInFirst: boolean
  places?: string[]
}
interface SceneRow {
  id: string
  form: string
  guest: string
  order: string
  repl: boolean
  // 3번 전날 변주 장면이 전제하는 어제 일정이다. photo는 바다에서 사진, walk는 바다에서 걷기이다.
  yday?: 'photo' | 'walk'
}
const PLAN = plan as unknown as { replace: Record<string, string | null>; forms: Record<string, Record<string, FormButton>>; scenes: SceneRow[] }
const GRADES: DialogueGrade[] = ['right', 'ok', 'wrong']
// 날짜 하나의 선택 기록이다. highlight 는 그날 하이라이트로 정한 장소이다.
export interface DialoguePick {
  day: number
  choice: string
  highlight?: string
}

const B = balance.dialogue
// 손님 id를 장면 표의 유형으로 바꾼다. 혼자 여행자는 남녀가 같은 유형이다.
export const guestType = (guest: Guest): string => (guest.id.startsWith('solo') ? 'solo' : guest.id)
// 가운데 날들이 쓰는 형식 순서이다. 둘째 날 양보 읽기, 셋째 날 전날 변주이고 날이 더 길면 나머지 형식이 이어진다.
const MID_FORMS = ['2', '3', '4', '5', '6', '7', '8', '9', '10']
const formOf = (day: number, days: number): string => (day <= 0 ? '1' : day >= days - 1 ? 'L' : MID_FORMS[(day - 1) % MID_FORMS.length])

// 어제 확정된 일정의 요약이다. 3번 전날 변주가 이 값으로 쓸 수 있는지 정한다.
export interface Yesterday {
  sea: boolean
  photo: boolean
}
const SEA_ZONES = ['beach', 'port']
// 어제 일정에서 바다 장소가 있었는지와 그중 사진 장소가 있었는지 본다. 어제 장소가 없으면 null이다.
export function yesterdayOf(it: Itinerary, day: number, places: Place[]): Yesterday | null {
  if (day < 0 || day >= it.days.length) return null
  const ids = it.days[day].placements.map((pl) => pl.placeId)
  if (ids.length === 0) return null
  const sea = ids.map((id) => places.find((p) => p.id === id)).filter((p): p is Place => !!p && SEA_ZONES.includes(p.zoneId))
  return { sea: sea.length > 0, photo: sea.some((p) => p.tags.includes('photo')) }
}

// 형식과 손님 유형으로 장면을 만든다. 날짜와 어제 일정에 기대지 않는 순수한 값이다.
export function sceneFor(form: string, guest: Guest): DialogueScene {
  const type = guestType(guest)
  const row = PLAN.scenes.find((r) => r.form === form && r.guest === type) ?? PLAN.scenes.find((r) => r.form === form)!
  const buttons = PLAN.forms[form]
  const replaced = row.repl ? PLAN.replace[form] : null
  const choices = [...row.order].map((letter, i): DialogueChoice => {
    const key = letter === replaced ? 'X' : letter
    const btn = buttons[key]
    return { id: `${form}.${key}`, labelKey: `dialogue.form.${form}.${key}`, tags: btn.tags, pace: btn.pace, checkInFirst: btn.checkInFirst, places: btn.places, grade: GRADES[i] }
  })
  const base = `dialogue.scene.${row.id}`
  return { id: row.id, role: form === '1' ? 'arrive' : form === 'L' ? 'last' : 'mid', form, cueKeys: [`${base}.0`, `${base}.1`], noteKey: has(`${base}.note`) ? `${base}.note` : undefined, choices }
}

// 날짜에 맞는 장면이다. 첫날은 조건 교차, 마지막 날은 출발이고 그 사이는 형식 순서를 따른다.
// 3번 전날 변주는 어제 확정된 일정이 문안과 맞을 때만 낸다. 맞지 않으면 다음 형식으로 바꾼다. 어제 일정을 모르면(null이 아닌 undefined) 그대로 낸다.
export function sceneOf(day: number, days: number, guest: Guest, yesterday?: Yesterday | null): DialogueScene {
  let form = formOf(day, days)
  if (form === '3' && yesterday !== undefined) {
    const need = PLAN.scenes.find((r) => r.form === '3' && r.guest === guestType(guest))?.yday
    if (!yesterday || !yesterday.sea || (need === 'photo') !== yesterday.photo) form = '4'
  }
  return sceneFor(form, guest)
}
const has = (key: string): boolean => t(key) !== key

// 손님 체력에 어울리는 다니는 속도이다. 개발용 자동 선택과 시험이 쓴다.
export function idealPace(guest: Guest): Pace {
  return guest.stamina < B.paceCuts.light ? 'light' : guest.stamina < B.paceCuts.normal ? 'normal' : 'packed'
}

// 제안 셋의 보이는 순서이다. 정답이 늘 같은 자리에 오지 않도록 장면과 날짜로 돌린다. 시드 없이 같은 결과이다.
export function choicesFor(_guest: Guest, scene: DialogueScene, day: number): DialogueChoice[] {
  const n = scene.choices.length
  let h = day * 31
  for (const ch of scene.id) h = (h * 33 + ch.charCodeAt(0)) % 9973
  const start = h % n
  const flip = Math.floor(h / n) % 2 === 1
  const rotated = scene.choices.map((_c, i) => scene.choices[(i + start) % n])
  return flip ? rotated.reverse() : rotated
}

// 제안 평가이다. 장면에 정해 둔 값이다.
export const gradeChoice = (_guest: Guest, _scene: DialogueScene, choice: DialogueChoice): DialogueGrade => choice.grade

// 선택 값에 형식 번호가 들어 있어 어제 일정에 기대지 않고 장면을 되살린다. 장면 인수는 옛 호출과 맞추려고 남겼다.
export const choiceOf = (guest: Guest, _scene: DialogueScene | null, day: number, id: string): DialogueChoice | undefined => {
  const form = id.split('.')[0]
  if (!PLAN.forms[form]) return undefined
  const scene = sceneFor(form, guest)
  return choicesFor(guest, scene, day).find((c) => c.id === id)
}

// 제안 문구이다.
export const choiceLabel = (_scene: DialogueScene, choice: DialogueChoice): string => t(choice.labelKey)

// 선택 기록에서 신뢰를 센다. 모르는 선택은 센 점수가 없다.
export function trustOf(guest: Guest, picks: DialoguePick[] | undefined, _days: number): number {
  let sum = 0
  for (const p of picks ?? []) {
    // 선호 퀴즈를 맞히면 날이 -1이고 choice 가 quiz:태그 인 기록이 남는다.
    if (p.day < 0) {
      if (p.choice.startsWith('quiz:')) sum += B.points.quiz
      continue
    }
    const c = choiceOf(guest, null, p.day, p.choice)
    if (c) sum += B.points[c.grade]
  }
  return sum
}
export function gradeCounts(guest: Guest, picks: DialoguePick[] | undefined, _days: number): Record<DialogueGrade, number> {
  const out: Record<DialogueGrade, number> = { right: 0, ok: 0, wrong: 0 }
  for (const p of picks ?? []) {
    if (p.day < 0) continue
    const c = choiceOf(guest, null, p.day, p.choice)
    if (c) out[c.grade]++
  }
  return out
}

// 장면에서 손님이 하는 말의 문구 키이다. 수첩 한 줄이 있으면 앞에 붙는다. 장면마다 정해져 있어 시드를 쓰지 않는다.
export const cuesOf = (_guest: Guest, scene: DialogueScene, _day: number, _seed: number): string[] => [...(scene.noteKey ? [scene.noteKey] : []), ...scene.cueKeys]

// 제안에 어울리는 장소 순서이다. 제안의 태그가 많이 겹치는 곳이 앞이고 손님 취향과 숨은 장소와 숙소 근처가 가점이다.
// 제안에 장소 목록이 있으면 그 안의 장소만 고른다. 실내 전시 제안에 야외 장소가 오지 않게 하기 위해서이다.
function rankPlaces(it: Itinerary, d: number, choice: DialogueChoice, guest: Guest, places: Place[]): Place[] {
  const zone = stayLodging(it, Math.min(d, it.nights - 1)).zoneId
  const home = homeEnd(it, d).zoneId
  // 그날 들어갈 수 있는 가장 이른 자리가 추천 시간 안이면 가점이다. 늦은 도착 날 저녁에 낮 장소가 들어가 감점이 붙지 않게 한다(2026-12-31).
  // 자리 찾기가 무거워 장소마다 한 번만 계산한다.
  const fitCache = new Map<string, boolean>()
  const fitsNow = (p: Place) => {
    const hit = fitCache.get(p.id)
    if (hit !== undefined) return hit
    const slot = nextBandSlot(it, d, p, places)
    const v = slot !== null && isInBestHours(newPlacement(p.id, slot, places), places)
    fitCache.set(p.id, v)
    return v
  }
  const score = (p: Place) =>
    3 * p.tags.filter((t) => choice.tags.includes(t)).length + matchedTags(p, guest).length + (p.id === guest.hiddenPlace ? 4 : 0) + (p.zoneId === zone || p.zoneId === home ? 1 : 0) + (fitsNow(p) ? 3 : 0)
  return places
    .filter((p) => (choice.places ? choice.places.includes(p.id) : p.tags.some((t) => choice.tags.includes(t))) && !isUsedElsewhere(it, d, p.id, places))
    // 추천 시간 안에 들어가는 장소를 먼저 쓴다. 늦게 도착한 날 저녁에 새벽 투어를 넣지 않게 한다(QA 136). 맞는 곳이 없으면 점수 순이다.
    .sort((a, b) => Number(fitsNow(b)) - Number(fitsNow(a)) || score(b) - score(a) || a.id.localeCompare(b.id))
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

// 히든 장소 질문이다. 대화에서 손님 선호와 숙소와 장소 단서를 모두 알아냈으면 둘째 날 상담에서 그 장소에 들를지 묻는다.
// 답은 날이 HIDDEN_PICK_DAY 인 기록으로 남는다. choice 는 hidden:날짜:yes 또는 hidden:날짜:no 이다. 신뢰와 날짜 수에는 세지 않는다.
export const HIDDEN_PICK_DAY = -2
export const HIDDEN_ASK_DAY = 1
export const hiddenPickId = (day: number, yes: boolean): string => `hidden:${day}:${yes ? 'yes' : 'no'}`
export const hiddenPickOf = (picks: DialoguePick[]): DialoguePick | undefined => picks.find((p) => p.day === HIDDEN_PICK_DAY && p.choice.startsWith('hidden:'))
const hiddenYesDay = (picks: DialoguePick[]): number | null => {
  const p = hiddenPickOf(picks)
  if (!p) return null
  const [, d, yes] = p.choice.split(':')
  return yes === 'yes' ? Number(d) : null
}
// 질문을 낼 수 있는지 본다. 선호 태그와 숙소를 모두 알고 장소 단서를 들은 손님이어야 한다.
export function hiddenAskable(guest: Guest, asked: string[], days: number): boolean {
  if (days <= HIDDEN_ASK_DAY + 1 || !guest.hiddenPlace) return false
  const k = knownPrefs(guest, asked)
  return asked.length >= TALK_CLUE_AT && k.lodging && guest.preferredTags.every((tag) => k.tags.includes(tag))
}

// 선택 기록으로 일정을 만든다. 항공권과 숙소와 렌터카는 그대로 두고 날짜별 장소와 체크인 카드와 하이라이트만 다시 만든다.
export function compileDialogue(base: Itinerary, picks: DialoguePick[], guest: Guest, places: Place[]): Itinerary {
  let cur: Itinerary = {
    ...base,
    stays: base.stays.map((s) => ({ ...s, checkIn: null })),
    days: base.days.map((d) => ({ placements: [], picks: [], rental: d.rental })),
  }
  const days = base.days.length
  const hiddenDay = hiddenYesDay(picks)
  const hidden = places.find((p) => p.id === guest.hiddenPlace)
  for (const pick of [...picks].sort((a, b) => a.day - b.day)) {
    if (pick.day < 0 || pick.day >= days) continue
    const choice = choiceOf(guest, null, pick.day, pick.choice)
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
    // 히든 장소에 들르기로 했으면 그날 일정 뒤에 붙인다. 이미 다른 날에 있거나 넣을 수 없으면 넣지 않는다.
    if (hiddenDay === pick.day && hidden && !cur.days.some((x) => x.placements.some((pl) => pl.placeId === hidden.id))) {
      const next = addPlace(cur, pick.day, hidden, guest, places)
      if (next) cur = next
    }
    const placed = cur.days[pick.day].placements.map((pl) => pl.placeId)
    if (pick.highlight && placed.includes(pick.highlight)) cur = { ...cur, days: cur.days.map((x, i) => (i === pick.day ? { ...x, highlight: pick.highlight } : x)) }
    // 플레이어가 구간마다 고른 장소와 휴식을 상담 결과 위에 덮는다. 같은 구간은 마지막 선택만 쓴다.
    for (const sp of segPicksOf(picks, pick.day)) cur = applySegment(cur, pick.day, sp.seg, sp.placeId, guest, places)
    // 구간에서 추가한 장소에 별을 달았으면 구간을 덮은 뒤에 별을 정한다(QA 136). 별 장소가 일정에서 빠졌으면 별을 비운다.
    const finalPlaced = cur.days[pick.day].placements.map((pl) => pl.placeId)
    const star = pick.highlight && finalPlaced.includes(pick.highlight) ? pick.highlight : undefined
    if (cur.days[pick.day].highlight !== star) cur = { ...cur, days: cur.days.map((x, i) => (i === pick.day ? { ...x, highlight: star } : x)) }
  }
  return cur
}

// 구간 선택 기록이다. 날이 SEG_PICK_DAY 이고 choice 는 seg:날짜:구간:장소 id 또는 seg:날짜:구간:rest 이다. 신뢰와 날짜 수에는 세지 않는다.
export const SEG_PICK_DAY = -3
export const segPickId = (day: number, seg: number, placeId: string | null): string => `seg:${day}:${seg}:${placeId ?? 'rest'}`
const parseSeg = (choice: string): { day: number; seg: number; placeId: string | null } | null => {
  const [tag, d, i, id] = choice.split(':')
  if (tag !== 'seg' || id === undefined) return null
  return { day: Number(d), seg: Number(i), placeId: id === 'rest' ? null : id }
}
export function segPicksOf(picks: DialoguePick[], day: number): { seg: number; placeId: string | null }[] {
  const last = new Map<number, string | null>()
  for (const p of picks) {
    if (p.day !== SEG_PICK_DAY) continue
    const r = parseSeg(p.choice)
    if (r && r.day === day) last.set(r.seg, r.placeId)
  }
  return [...last.entries()].sort((a, b) => a[0] - b[0]).map(([seg, placeId]) => ({ seg, placeId }))
}
// 구간 선택 하나를 더한다. 같은 날 같은 구간의 이전 선택은 지운다.
export function withSegPick(picks: DialoguePick[], day: number, seg: number, placeId: string | null): DialoguePick[] {
  const keep = picks.filter((p) => !(p.day === SEG_PICK_DAY && parseSeg(p.choice)?.day === day && parseSeg(p.choice)?.seg === seg))
  return [...keep, { day: SEG_PICK_DAY, choice: segPickId(day, seg, placeId) }]
}
// 날짜 기준 선택 기록의 날이다. 히든 장소와 구간 선택은 choice 안의 날짜이다. 다시 고르기에서 쓴다.
export function pickDayOf(p: DialoguePick): number {
  if (p.day === HIDDEN_PICK_DAY || p.day === SEG_PICK_DAY) return Number(p.choice.split(':')[1])
  return p.day
}

// 날짜마다 고르는 방식이다. best는 정답이 있으면 정답이고 worst는 오답이다. 개발용 자동 선택과 시험이 쓴다.
export type PickStrategy = 'best' | 'worst' | 'first'
const RANK: Record<DialogueGrade, number> = { right: 2, ok: 1, wrong: 0 }
export function autoPicks(base: Itinerary, guest: Guest, places: Place[], strategy: PickStrategy = 'best'): DialoguePick[] {
  const days = base.days.length
  const picks: DialoguePick[] = []
  for (let day = 0; day < days; day++) {
    const scene = sceneOf(day, days, guest, yesterdayOf(compileDialogue(base, picks, guest, places), day - 1, places))
    const choices = choicesFor(guest, scene, day)
    const ranked = [...choices].sort((a, b) => (RANK[gradeChoice(guest, scene, b)] - RANK[gradeChoice(guest, scene, a)]) * (strategy === 'worst' ? -1 : 1))
    const choice = strategy === 'first' ? choices[0] : ranked[0]
    const trial = compileDialogue(base, [...picks, { day, choice: choice.id }], guest, places)
    const first = [...trial.days[day].placements].sort((a, b) => a.startMinute - b.startMinute)[0]
    picks.push({ day, choice: choice.id, highlight: first?.placeId })
  }
  return picks
}
