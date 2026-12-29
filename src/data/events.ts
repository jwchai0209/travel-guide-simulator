import { t } from '../strings'
import raw from './events.json'
import { ACTION_KINDS } from './eventActions'
import type { EventAction } from './eventActions'
import type { Tag } from './types'

export type EventTier = 'positive1' | 'positive2' | 'positive3' | 'neutral1' | 'neutral2' | 'neutral3' | 'negative1' | 'negative2' | 'negative3' | 'rare' | 'veryRare'
export type EventKind = 'positive' | 'neutral' | 'negative' | 'special'

// 선택지 수치도 임시값이다. 체력과 만족도와 비용은 이벤트와 같은 단위이다.
export interface EventChoice {
  id: string
  label: string
  stamina: number
  satisfaction: number
  cost: number
}

// 체력과 만족도는 증감이고 비용은 원 단위 증감이다. 음수 비용은 절약이다.
// tags가 있으면 그 태그를 가진 장소에서만, 시간 범위가 있으면 그 시간대에만 나온다.
export interface GameEvent {
  id: string
  tier: EventTier
  text: string
  stamina: number
  satisfaction: number
  cost: number
  tags?: Tag[]
  fromHour?: number
  toHour?: number
  choices: EventChoice[]
  // 있으면 이 손님 유형에게만 나오는 전용 이벤트이다.
  guestIds?: string[]
  // 맥락 조건이다. 방금 온 이동 수단이 목록에 있을 때, 손님이 이 인원 이상일 때, 그날 첫 장소일 때, 장소 구역이 목록에 있을 때, 직전 장소가 식사 장소가 아닐 때만 나온다.
  afterModes?: string[]
  minParty?: number
  firstOfDay?: boolean
  zones?: string[]
  skipAfterMeal?: boolean
  // 있으면 선택지 대신 짧은 조작을 한다. 결과가 선택지 하나로 정해진다.
  action?: EventAction
}

export const TIERS: EventTier[] = ['positive1', 'positive2', 'positive3', 'neutral1', 'neutral2', 'neutral3', 'negative1', 'negative2', 'negative3', 'rare', 'veryRare']
export const kindOf = (tier: EventTier): EventKind => (tier === 'rare' || tier === 'veryRare' ? 'special' : (tier.replace(/\d$/, '') as EventKind))
export const KIND_NAME: Record<EventKind, string> = {
  positive: t('ui.event.kind.positive'),
  neutral: t('ui.event.kind.neutral'),
  negative: t('ui.event.kind.negative'),
  special: t('ui.event.kind.special'),
}
export const tierName = (tier: EventTier) =>
  tier === 'rare' ? t('ui.event.tier.rare') : tier === 'veryRare' ? t('ui.event.tier.very_rare') : t('ui.event.tier.stage', { kind: KIND_NAME[kindOf(tier)], n: tier.slice(-1) })

function validate(list: GameEvent[]): GameEvent[] {
  const ids = new Set<string>()
  for (const e of list) {
    if (ids.has(e.id)) throw new Error(`events.json: 중복 id ${e.id}`)
    ids.add(e.id)
    if (!TIERS.includes(e.tier)) throw new Error(`events.json: ${e.id}의 알 수 없는 단계 ${e.tier}`)
    if (!e.choices || e.choices.length < 2) throw new Error(`events.json: ${e.id}의 선택지가 2개 미만`)
    if (e.action) {
      if (!ACTION_KINDS.includes(e.action.kind)) throw new Error(`events.json: ${e.id}의 알 수 없는 행동 ${e.action.kind}`)
      for (const id of Object.values(e.action.map)) if (!e.choices.some((c) => c.id === id)) throw new Error(`events.json: ${e.id}의 행동 결과 ${id} 선택지가 없음`)
    }
    if (e.guestIds && kindOf(e.tier) !== 'special') throw new Error(`events.json: ${e.id}의 전용 이벤트는 특별 이벤트 풀에 둔다`)
  }
  return list
}

export const events = validate(raw as GameEvent[])
