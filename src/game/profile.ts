import { guestDefs } from '../data/guests'
import type { Guest } from '../data/types'
import { GRADES, applyRun, emptyProfile } from './growth'
import type { LastGain, Profile, RunFacts } from './growth'
import { missingRequired, requiredIds } from './itinerary'
import type { Itinerary } from './itinerary'
import type { MiniPick } from './runEffects'
import { GRADE_CUTS } from './settlement'
import type { Grade, Settlement } from './settlement'

// 성장 프로필을 이 브라우저에 저장한다. 계정 저장은 로그인 뒤에 더한다. 저장할 수 없으면 이번 접속 동안만 센다.
export const PROFILE_KEY = 'travel-guide-simulator.profile'
export const PROFILE_VERSION = 1

let memory: Profile | null = null

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

// 저장된 글자를 읽어 모양을 검사한다. 어긋나면 null이다.
export function parseProfile(raw: string | null): Profile | null {
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as Profile
    if (!p || p.v !== PROFILE_VERSION || !isNum(p.xp) || !isNum(p.balance) || !isNum(p.runs) || !isNum(p.scoreSum)) return null
    if (!p.gradeCounts || !GRADES.every((g) => isNum(p.gradeCounts[g]))) return null
    if (!Array.isArray(p.records) || !Array.isArray(p.eventsSeen) || !p.achievements || typeof p.achievements !== 'object') return null
    if (!p.guestBest || typeof p.guestBest !== 'object' || !p.tierSeen || typeof p.tierSeen !== 'object') return null
    return { ...emptyProfile(), ...p }
  } catch {
    return null
  }
}

export function loadProfile(): Profile {
  try {
    // 저장소를 읽을 수 있으면 저장소가 기준이다. 비어 있거나 깨졌으면 빈 프로필로 시작한다.
    return parseProfile(localStorage.getItem(PROFILE_KEY)) ?? emptyProfile()
  } catch {
    // 저장소를 쓸 수 없으면 이번 접속의 메모리 값을 쓴다.
    return memory ?? emptyProfile()
  }
}

function saveProfile(p: Profile) {
  memory = p
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p))
  } catch {
    // 저장 실패는 무시한다. 게임 진행을 막지 않는다.
  }
}

export function clearProfile() {
  memory = null
  try {
    localStorage.removeItem(PROFILE_KEY)
  } catch {
    // 지우지 못해도 진행을 막지 않는다.
  }
}

export const isHiddenGuest = (id: string): boolean => guestDefs.find((d) => d.id === id)?.hidden === true

// 정산 결과와 일정에서 업적이 읽는 사실을 모은다.
export function buildRunFacts(args: { key: string; at: string; guest: Guest; itinerary: Itinerary; result: Settlement; minis: MiniPick[] }): RunFacts {
  const { guest, itinerary, result } = args
  const required = requiredIds(guest)
  const events = result.days.flatMap((d) => d.events).filter((e) => !/^(choice-|photo-|proposal-bonus)/.test(e.id)).map((e) => ({ id: e.id, tier: e.tier }))
  return {
    key: args.key,
    at: args.at,
    guestId: guest.id,
    hidden: isHiddenGuest(guest.id),
    grade: result.grade,
    score: result.score,
    fee: result.fee,
    allRequired: required.length > 0 && missingRequired(itinerary, guest).length === 0,
    clean: result.staminaPenalty === 0 && !result.overBudget,
    events,
    bestMini: args.minis.reduce((m, x) => Math.max(m, x.score), 0),
  }
}

// 한 판을 프로필에 반영하고 저장한다. 같은 판은 한 번만 반영한다.
export function recordRun(facts: RunFacts): { profile: Profile; last: LastGain; applied: boolean } {
  const cuts = GRADE_CUTS as [Grade, number][]
  const res = applyRun(loadProfile(), facts, cuts)
  if (res.applied) saveProfile(res.profile)
  return res
}
