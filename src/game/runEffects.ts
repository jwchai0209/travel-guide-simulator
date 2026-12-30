import { balance } from '../data/balance'
import airportData from '../data/airportSpots.json'
import type { GameEvent } from '../data/events'
import type { Guest } from '../data/types'
import { t } from '../strings'
import { eventKey } from './events'
import { sortedPlacements } from './itinerary'
import type { Itinerary } from './itinerary'
import { photoEffect } from './photo'
import type { ProposalBonus } from './proposal'

// 제보를 표시해 둔 다음 날 얻는 만족도이다.
export const TIP_ECHO_SATISFACTION = 3
// 하이라이트가 아닌 장소 행동의 기록이다. 이벤트 선택 기록과 같은 모양이고 eventId 가 이 값이며 choiceId 가 결과(good, ok, bad)이다.
export const VISIT_ACT_EVENT = 'visit-act'
// 이른 출발 날 공항 안에서 고른 곳이다. choiceId 가 장소 id 이고 wait 이면 탑승 대기이다. 손님 취향 태그면 만족도가 더 붙는다.
export const AIRPORT_SPOT_EVENT = 'airport-spot'
export const AIRPORT_SPOTS = airportData.spots
export const EARLY_DEPARTURE_HOUR = airportData.earlyDepartureHour
const VISIT_ACT_SATISFACTION: Record<string, number> = balance.visitAct

// 플레이어가 한 입력이 정산에 닿는 방식이다. 가이드 진행 화면의 끝과 판 재현이 같은 함수를 쓴다.

// 이벤트에서 고른 선택지이다. 날짜와 장소와 이벤트 식별자와 선택지 식별자로 가리킨다.
export interface PickRecord {
  day: number
  placeId: string
  eventId: string
  choiceId: string
}

// 점수를 얻은 미니게임이다. 체력 불이익을 곱한 뒤의 점수이다. 건너뛰거나 점수를 얻지 못한 것은 넣지 않는다.
export interface MiniPick {
  day: number
  placeId: string
  score: number
}

// 굴린 이벤트에 선택 효과와 미니게임 효과와 제안서 보너스를 덧붙여 정산이 읽는 모양으로 만든다.
export function applyRunEffects(
  rolled: Record<string, GameEvent[]>,
  it: Itinerary,
  guest: Guest,
  bonus: ProposalBonus,
  picks: PickRecord[],
  minis: MiniPick[],
): Record<string, GameEvent[]> {
  const out: Record<string, GameEvent[]> = Object.fromEntries(Object.entries(rolled).map(([k, v]) => [k, [...v]]))
  // 선택 효과는 장소 이벤트 목록에 덧붙인다.
  for (const p of picks) {
    const key = eventKey(p.day, p.placeId)
    // 공항 안 장소는 일정에 놓인 장소가 아니다. 정산은 배치된 장소의 이벤트만 읽으므로 여행의 마지막 배치에 붙인다.
    if (p.eventId === AIRPORT_SPOT_EVENT) {
      const spot = airportData.spots.find((x) => x.id === p.choiceId)
      const lastDay = [...it.days.keys()].reverse().find((d) => it.days[d].placements.length > 0)
      if (!spot || lastDay === undefined) continue
      const lastPl = sortedPlacements(it.days[lastDay]).at(-1)!
      const k = eventKey(lastDay, lastPl.placeId)
      const sat = spot.satisfaction + (guest.preferredTags.includes(spot.tag as never) ? airportData.likeBonus : 0)
      out[k] = [...(out[k] ?? []), { id: `airport-${spot.id}`, tier: 'positive1', text: t('ui.guide.airport_spot_event', { name: spot.name }), stamina: 0, satisfaction: sat, cost: spot.cost, choices: [] }]
      continue
    }
    // 장소 행동은 굴린 이벤트가 아니다. 결과별 만족도를 그 장소에 붙인다.
    if (p.eventId === VISIT_ACT_EVENT) {
      const sat = VISIT_ACT_SATISFACTION[p.choiceId]
      if (sat === undefined) continue
      out[key] = [...(out[key] ?? []), { id: `visit-act-${p.day}-${p.placeId}`, tier: 'neutral1', text: t('ui.guide.visit_act_event'), stamina: 0, satisfaction: sat, cost: 0, choices: [] }]
      continue
    }
    const ch = (rolled[key] ?? []).find((e) => e.id === p.eventId)?.choices.find((c) => c.id === p.choiceId)
    if (!ch) continue
    out[key] = [...(out[key] ?? []), { id: `choice-${ch.id}`, tier: 'neutral1', text: t('ui.guide.choice_event', { label: ch.label }), stamina: ch.stamina, satisfaction: ch.satisfaction, cost: ch.cost, choices: [] }]
  }
  // 제보 이어가기. 주민 제보를 지도에 표시해 둔 다음 날 첫 장소에서 표시한 자리를 알아본다. 기록(picks)만으로 정해진다.
  for (const p of picks) {
    if (p.eventId !== 'act-tip' || p.choiceId !== 'c1' || p.day + 1 >= it.days.length) continue
    const first = sortedPlacements(it.days[p.day + 1])[0]
    if (!first) continue
    const key = eventKey(p.day + 1, first.placeId)
    out[key] = [...(out[key] ?? []), { id: `tip-echo-${p.day + 1}`, tier: 'positive1', text: t('ui.guide.tip_echo_event'), stamina: 0, satisfaction: TIP_ECHO_SATISFACTION, cost: 0, choices: [] }]
  }
  // 미니게임 효과도 같은 방식으로 덧붙인다.
  for (const m of minis) {
    const fx = photoEffect(m.score, guest)
    const key = eventKey(m.day, m.placeId)
    out[key] = [...(out[key] ?? []), { id: `photo-${m.day}-${m.placeId}-stay`, tier: 'neutral1', text: t('minigame.guide.event_text', { score: m.score }), ...fx, choices: [] }]
  }
  // 최종 제안서 보너스도 같은 방식으로 덧붙인다. 정산은 장소 배치에 붙은 이벤트만 읽으므로 가장 이른 배치에 붙인다.
  if (bonus.stamina !== 0 || bonus.budget !== 0) {
    const d = it.days.findIndex((x) => x.placements.length > 0)
    const first = d >= 0 ? sortedPlacements(it.days[d])[0] : undefined
    if (first) {
      const key = eventKey(d, first.placeId)
      out[key] = [...(out[key] ?? []), { id: 'proposal-bonus', tier: 'positive1', text: t('ui.guide.proposal_bonus_event'), stamina: bonus.stamina, satisfaction: 0, cost: -bonus.budget, choices: [] }]
    }
  }
  return out
}
