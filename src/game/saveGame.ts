import { cities } from '../data/cities'
import type { GameEvent } from '../data/events'
import { guestDefs } from '../data/guests'
import { places } from '../data/places'
import type { Guest } from '../data/types'
import type { Itinerary } from './itinerary'
import type { ProposalBonus } from './proposal'
import { hashSeed } from './rng'
import type { MiniPick, PickRecord } from './runEffects'
import type { DialoguePick } from './planDialogue'

// 진행 중인 판을 이 브라우저에 저장한다. 새로 고쳐도 같은 자리에서 이어 한다.
// 그림 주소는 배포마다 바뀌므로 저장하지 않는다. 이어할 때 다시 계산한다.
export const SAVE_KEY = 'travel-guide-simulator.save'
// 버전 6은 날마다 하이라이트 장소(highlight)를 더했다. 버전 5까지는 하이라이트가 없는 것으로 읽는다. 버전 4는 체크인 시각이 카드 위치(null은 자동)로 바뀌었다. 버전 3은 판 시드와 플레이어의 선택과 미니게임 점수를 더했다. 버전 1과 2는 읽을 때 올린다.
// 버전 7은 일정 상담 선택 값이 형식 번호와 버튼 글자(예 3.A)로 바뀐 판이다. 옛 선택(a1 같은 값)은 legacyDialogue 에 보관하고 상담부터 다시 시작한다.
export const SAVE_VERSION = 7
export const SAVE_SCREENS = ['guest', 'city', 'talk', 'plan', 'guide', 'summary'] as const
export type SaveScreen = (typeof SAVE_SCREENS)[number]

export interface SavedGame {
  v: number
  savedAt: string
  screen: SaveScreen
  round: number
  // 그림 주소(portraits)는 저장하지 않는다.
  guest: Omit<Guest, 'portraits'>
  cityId: string | null
  itinerary: Itinerary | null
  bonus: ProposalBonus
  rolled: Record<string, GameEvent[]>
  // 판 시드. 같은 시드와 같은 입력이면 같은 판이 재현된다.
  seed: number
  picks: PickRecord[]
  minis: MiniPick[]
  // 손님과의 대화에서 물어본 화제이다.
  asked: string[]
  // 추리 대화의 선택 기록이다. 옛 저장에는 없고 빈 목록으로 읽는다.
  dialogue: DialoguePick[]
  // 버전 6 이전의 상담 선택이다. 읽지는 않고 보관만 한다. 있으면 상담부터 다시 시작했다는 안내를 보인다.
  legacyDialogue?: DialoguePick[]
}

export interface SaveInput {
  screen: string
  round: number
  guest: Guest | null
  cityId: string | null
  itinerary: Itinerary | null
  bonus: ProposalBonus
  rolled: Record<string, GameEvent[]>
  seed: number
  picks: PickRecord[]
  minis: MiniPick[]
  asked?: string[]
  dialogue?: DialoguePick[]
}

export interface SaveContext {
  guestIds: Set<string>
  cityIds: Set<string>
  placeIds: Set<string>
}

const defaultContext = (): SaveContext => ({
  guestIds: new Set(guestDefs.map((d) => d.id)),
  cityIds: new Set(cities.map((c) => c.id)),
  placeIds: new Set(places.map((p) => p.id)),
})

const isScreen = (s: unknown): s is SaveScreen => (SAVE_SCREENS as readonly string[]).includes(s as string)
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const isStr = (s: unknown): s is string => typeof s === 'string'
const isStrArray = (a: unknown): a is string[] => Array.isArray(a) && a.every(isStr)

// 저장할 수 있는 판이면 저장용 값으로 바꾼다. 제목 화면과 비교 화면은 저장하지 않는다.
export function buildSave(input: SaveInput, now = new Date()): SavedGame | null {
  if (!isScreen(input.screen) || !input.guest) return null
  const { portraits: _portraits, ...guest } = input.guest
  void _portraits
  return {
    v: SAVE_VERSION,
    savedAt: now.toISOString(),
    screen: input.screen,
    round: input.round,
    guest,
    cityId: input.cityId,
    itinerary: input.itinerary,
    bonus: input.bonus,
    rolled: input.rolled,
    seed: input.seed,
    picks: input.picks,
    minis: input.minis,
    asked: input.asked ?? [],
    dialogue: input.dialogue ?? [],
  }
}

function itineraryOk(it: unknown, ctx: SaveContext): it is Itinerary {
  if (!it || typeof it !== 'object') return false
  const x = it as Itinerary
  if (!isNum(x.nights) || !Array.isArray(x.days) || x.days.length !== x.nights + 1) return false
  if (!Array.isArray(x.stays) || x.stays.length !== x.nights) return false
  for (const day of x.days) {
    if (!day || !Array.isArray(day.placements)) return false
    for (const pl of day.placements) {
      if (!isStr(pl.placeId) || !ctx.placeIds.has(pl.placeId) || !isNum(pl.startMinute) || !isNum(pl.durationMinutes)) return false
    }
    if (day.highlight !== undefined && !(isStr(day.highlight) && ctx.placeIds.has(day.highlight))) return false
    if (day.picks !== undefined && !(isStrArray(day.picks) && day.picks.every((id) => ctx.placeIds.has(id)))) return false
  }
  return true
}

// 굴린 이벤트 하나가 정산이 읽는 모양인지 본다. 손상된 값이 정산을 멈추지 않게 한다.
function eventOk(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const x = e as GameEvent
  return isStr(x.id) && isStr(x.text) && isNum(x.stamina) && isNum(x.satisfaction) && isNum(x.cost) && Array.isArray(x.choices)
}

function rolledOk(rolled: unknown): rolled is Record<string, GameEvent[]> {
  if (!rolled || typeof rolled !== 'object' || Array.isArray(rolled)) return false
  return Object.values(rolled).every((list) => Array.isArray(list) && list.every(eventOk))
}

// 저장 버전 1은 태그가 한글이었다. 영문 식별자로 바꿔 버전 2로 올린다. 태그 배열이 아닌 값은 건드리지 않는다.
const OLD_TAGS: Record<string, string> = { 맛집: 'food', 쇼핑: 'shopping', 사진: 'photo', 자연: 'nature', 휴식: 'rest', 역사: 'history', 가족: 'family', 체험: 'experience' }
const TAG_KEYS = new Set(['tags', 'preferredTags', 'fixedTags', 'tagPool'])
function migrateTags(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(migrateTags)
  if (!v || typeof v !== 'object') return v
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [k, TAG_KEYS.has(k) && Array.isArray(x) ? x.map((e) => (typeof e === 'string' ? (OLD_TAGS[e] ?? e) : e)) : migrateTags(x)]),
  )
}
export function migrateSave(s: unknown): unknown {
  if (!s || typeof s !== 'object') return s
  let cur = s as { v?: unknown; savedAt?: unknown; guest?: { id?: unknown; mustVisit?: unknown; [k: string]: unknown }; [k: string]: unknown }
  if (cur.v === 1) cur = { ...(migrateTags(cur) as object), v: 2 }
  // 버전 2에는 시드가 없다. 저장 시각과 손님으로 정해서 같은 저장이 늘 같은 시드를 갖게 한다.
  if (cur.v === 2) cur = { ...cur, v: 3, seed: hashSeed(`${String(cur.savedAt)}:${String(cur.guest?.id)}`), picks: [], minis: [] }
  // 버전 3의 체크인 시각은 숙소 설정값이었다. 지금은 체크인 카드 위치이다. 옛 값은 자동(하루 끝)으로 바꾼다.
  if (cur.v === 3) {
    const it = cur.itinerary as { stays?: { checkIn?: unknown }[] } | null | undefined
    cur = { ...cur, v: 4, itinerary: it && Array.isArray(it.stays) ? { ...it, stays: it.stays.map((s) => ({ ...s, checkIn: null })) } : it }
  }
  // 버전 4의 손님에는 숙소 선호와 추천 장소와 숨은 장소가 없다. 필수 장소 첫 칸을 숨은 장소로 옮기고 나머지는 비운다.
  if (cur.v === 4) {
    const g = cur.guest as { mustVisit?: unknown } | undefined
    const must = g && Array.isArray(g.mustVisit) ? (g.mustVisit as unknown[][]).flat().filter((x): x is string => typeof x === 'string') : []
    cur = { ...cur, v: 5, guest: g ? { ...g, mustVisit: must.length ? [[must[0]]] : [[]], lodgingPref: 'hotel', prefPlaces: {}, hiddenPlace: must[0] ?? '' } : g }
  }
  // 버전 5에는 하이라이트가 없다. 그날 미니게임이 없는 일정으로 읽는다.
  if (cur.v === 5) cur = { ...cur, v: 6 }
  // 버전 6의 상담 선택이 옛 값(a1과 ma2 같은 묶음 번호)이면 새 장면에서 읽을 수 없다. 보관하고 상담부터 다시 시작한다.
  // 이미 새 값(3.A 같은 모양)인 버전 6 저장은 그대로 올린다. 선호 퀴즈 기록(날이 음수)은 남긴다.
  if (cur.v === 6) {
    const d = Array.isArray(cur.dialogue) ? (cur.dialogue as { day?: unknown; choice?: unknown }[]) : []
    const isOld = d.some((p) => typeof p?.day === 'number' && p.day >= 0 && !(typeof p.choice === 'string' && /^(\d+|L)\.[A-CX]$/.test(p.choice)))
    if (isOld) {
      const keep = d.filter((p) => typeof p?.day === 'number' && p.day < 0)
      const restart = cur.screen === 'plan' || cur.screen === 'guide' || cur.screen === 'summary'
      cur = { ...cur, v: 7, dialogue: keep, legacyDialogue: d.filter((p) => typeof p?.day === 'number' && p.day >= 0), ...(restart ? { screen: 'plan', rolled: {}, picks: [], minis: [] } : {}) }
    } else cur = { ...cur, v: 7 }
  }
  return cur
}

const pickOk = (p: unknown): boolean => !!p && typeof p === 'object' && isNum((p as PickRecord).day) && isStr((p as PickRecord).placeId) && isStr((p as PickRecord).eventId) && isStr((p as PickRecord).choiceId)
const miniOk = (m: unknown): boolean => !!m && typeof m === 'object' && isNum((m as MiniPick).day) && isStr((m as MiniPick).placeId) && isNum((m as MiniPick).score)

// 저장된 글자를 읽어 검사한다. 모양이 다르거나 지금 데이터에 없는 장소와 손님이 있으면 쓰지 않는다.
export function parseSave(raw: string | null, ctx: SaveContext = defaultContext()): SavedGame | null {
  if (!raw) return null
  let s: SavedGame
  try {
    s = migrateSave(JSON.parse(raw)) as SavedGame
  } catch {
    return null
  }
  if (!s || typeof s !== 'object' || s.v !== SAVE_VERSION || !isScreen(s.screen) || !isNum(s.round)) return null
  const g = s.guest
  if (!g || !isStr(g.id) || !ctx.guestIds.has(g.id) || !isStr(g.name) || !isNum(g.stamina) || !isStrArray(g.preferredTags)) return null
  if (!isStrArray(g.sprites) || !Array.isArray(g.mustVisit)) return null
  for (const day of g.mustVisit) if (!isStrArray(day) || !day.every((id) => ctx.placeIds.has(id))) return null
  if (!isStr(g.lodgingPref) || !isStr(g.hiddenPlace) || (g.hiddenPlace !== '' && !ctx.placeIds.has(g.hiddenPlace))) return null
  if (!g.prefPlaces || typeof g.prefPlaces !== 'object' || !Object.values(g.prefPlaces).every((id) => isStr(id) && ctx.placeIds.has(id))) return null
  // 대화 단계 저장은 화제만 기억한다. 없으면 빈 목록이다.
  if (s.asked === undefined) s = { ...s, asked: [] }
  if (!isStrArray(s.asked)) return null
  if (s.dialogue === undefined) s = { ...s, dialogue: [] }
  if (!Array.isArray(s.dialogue) || !s.dialogue.every((p) => !!p && typeof p === 'object' && isNum(p.day) && isStr(p.choice) && (p.highlight === undefined || (isStr(p.highlight) && ctx.placeIds.has(p.highlight))))) return null
  const needsPlan = s.screen === 'plan' || s.screen === 'guide' || s.screen === 'summary'
  if (s.screen === 'talk' && (!s.cityId || !ctx.cityIds.has(s.cityId))) return null
  if (needsPlan && (!s.cityId || !ctx.cityIds.has(s.cityId) || !itineraryOk(s.itinerary, ctx))) return null
  if (!s.bonus || !isNum(s.bonus.stamina) || !isNum(s.bonus.budget)) return null
  if (!rolledOk(s.rolled)) return null
  if (!isNum(s.seed) || !Array.isArray(s.picks) || !s.picks.every(pickOk) || !Array.isArray(s.minis) || !s.minis.every(miniOk)) return null
  return s
}

export function loadSave(ctx?: SaveContext): SavedGame | null {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY), ctx)
  } catch {
    return null
  }
}

export function writeSave(s: SavedGame): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s))
  } catch {
    // 저장 실패는 무시한다. 게임 진행을 막지 않는다.
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {
    // 지우지 못해도 진행을 막지 않는다.
  }
}
