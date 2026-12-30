import { cities } from '../data/cities'
import type { GameEvent } from '../data/events'
import { pickGuest } from '../data/guests'
import { places as allPlaces } from '../data/places'
import type { Guest } from '../data/types'
import { rollItinerary, withTrustChoices } from './events'
import { trustOf } from './planDialogue'
import type { DialoguePick } from './planDialogue'
import type { Itinerary } from './itinerary'
import { validateItinerary } from './itineraryRules'
import type { Violation } from './itineraryRules'
import type { ProposalBonus } from './proposal'
import { streamRng } from './rng'
import { applyRunEffects } from './runEffects'
import type { MiniPick, PickRecord } from './runEffects'
import { settle } from './settlement'
import type { Settlement } from './settlement'

// 한 판의 입력 기록이다. 시드와 플레이어의 입력만 담는다. 손님과 이벤트와 점수는 담지 않고 시드로 다시 만든다.
// 같은 기록은 같은 점수를 낸다. 이 성질이 서버의 점수 검증과 변조 확인의 바탕이다.
// 버전 2는 일정 상담 선택 값이 바뀐 기록이다. 버전 3은 이벤트 추첨이 하루 한 번과 맥락 조건으로 바뀐 기록이다. 버전 4는 이벤트 행동이 늘고 상담 제안이 장소 목록 안에서만 장소를 고르는 기록이다. 버전 5는 허기와 장소 행동 점수가 들어간 기록이다. 버전 6은 믿고 따라준다가 한 판에 한 번만 붙는 기록이다. 옛 기록은 점수를 다시 만들 수 없다.
export const RUN_RECORD_VERSION = 6

// 시드에서 갈라 쓰는 난수 수열의 이름이다. 서로의 뽑는 횟수에 영향을 받지 않는다.
export const STREAM = { guest: 'guest', events: 'events', review: 'review', minigame: 'minigame' } as const

export interface RunResult {
  score: number
  grade: string
  fee: number
}

export interface RunRecord {
  v: number
  // 기록을 만든 앱 버전이다. 데이터와 규칙이 바뀌면 같은 기록이 다른 점수를 낼 수 있어 함께 남긴다.
  app: string
  seed: number
  round: number
  cityId: string
  itinerary: Itinerary
  bonus: ProposalBonus
  picks: PickRecord[]
  minis: MiniPick[]
  // 추리 대화의 선택 기록이다. 옛 기록에는 없다. 일정과 신뢰가 이 기록에서 나온다.
  dialogue?: DialoguePick[]
  // 플레이어가 본 결과이다. 검증이 이 값과 다시 계산한 값을 비교한다.
  result: RunResult
}

export interface RunInput {
  seed: number
  round: number
  cityId: string
  itinerary: Itinerary
  bonus: ProposalBonus
  picks: PickRecord[]
  minis: MiniPick[]
  dialogue?: DialoguePick[]
}

const appVersion = () => (typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev')

export const buildRunRecord = (input: RunInput, result: RunResult): RunRecord => ({ v: RUN_RECORD_VERSION, app: appVersion(), ...input, result })

export interface Replay {
  guest: Guest
  rolled: Record<string, GameEvent[]>
  settlement: Settlement
}

// 기록에서 판을 다시 계산한다. 도시가 없으면 null이다.
export function replayRun(input: RunInput): Replay | null {
  const city = cities.find((c) => c.id === input.cityId)
  if (!city) return null
  const places = allPlaces.filter((p) => p.cityId === city.id)
  const guest = pickGuest(undefined, input.round, streamRng(input.seed, STREAM.guest))
  const trust = trustOf(guest, input.dialogue, input.itinerary.days.length)
  const rolled = withTrustChoices(rollItinerary(input.itinerary, guest, places, streamRng(input.seed, STREAM.events)), trust, input.itinerary)
  const out = applyRunEffects(rolled, input.itinerary, guest, input.bonus, input.picks, input.minis)
  const settlement = settle(input.itinerary, guest, city, places, out, streamRng(input.seed, STREAM.review), trust)
  return { guest, rolled, settlement }
}

export interface Verdict {
  ok: boolean
  reason?: 'city' | 'error' | 'illegal' | 'conflict' | 'mismatch' | 'version'
  expected?: RunResult
  // 일정 합법 검사의 불가능 위반이다. 있으면 기록을 받지 않는다.
  violations?: Violation[]
  // 시간 충돌이다. 화면은 충돌이 있으면 확정을 막으므로 정상 기록에는 없다. 있으면 기록을 받지 않는다.
  conflicts?: Violation[]
}

// 기록의 결과가 다시 계산한 결과와 같은지 본다. 규칙이 같은 앱 버전에서 만든 기록을 대상으로 한다.
export function verifyRun(rec: RunRecord): Verdict {
  try {
    if (rec.v < RUN_RECORD_VERSION) return { ok: false, reason: 'version' }
    const city = cities.find((c) => c.id === rec.cityId)
    if (!city) return { ok: false, reason: 'city' }
    const report = validateItinerary(rec.itinerary, allPlaces.filter((p) => p.cityId === city.id))
    if (report.hard.length > 0) return { ok: false, reason: 'illegal', violations: report.hard, conflicts: report.conflicts }
    if (report.conflicts.length > 0) return { ok: false, reason: 'conflict', conflicts: report.conflicts }
    const r = replayRun(rec)
    if (!r) return { ok: false, reason: 'city' }
    const expected: RunResult = { score: r.settlement.score, grade: r.settlement.grade, fee: r.settlement.fee }
    const same = expected.score === rec.result.score && expected.grade === rec.result.grade && expected.fee === rec.result.fee
    return same ? { ok: true, expected } : { ok: false, reason: 'mismatch', expected }
  } catch {
    return { ok: false, reason: 'error' }
  }
}
