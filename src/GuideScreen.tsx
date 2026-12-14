import { useState } from 'react'
import { kindOf, tierName } from './data/events'
import type { GameEvent } from './data/events'
import { eventKey, rollItinerary } from './game/events'
import { modeById } from './data/transport'
import { dayCost, dayLegs, dayRange, endMinute, formatMinute, formatWon, isRentalDay, satisfactionTimeline, sortedPlacements, staminaTimeline } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { City, Guest, Place } from './data/types'

interface Props {
  guest: Guest
  city: City
  places: Place[]
  itinerary: Itinerary
  onFinish: (rolled: Record<string, GameEvent[]>) => void
}

interface Step {
  key: string
  placeId?: string
  kind: 'move' | 'arrive' | 'stay'
  from: number
  to: number
  text: string
}

// 하루 일정을 이동, 도착, 체류 순서의 단계 목록으로 펼친다. 이벤트는 체류 단계에 붙는다.
function buildSteps(it: Itinerary, dayIndex: number, places: Place[]): Step[] {
  const legs = dayLegs(it, dayIndex, places)
  const nameOf = (id: string) => places.find((p) => p.id === id)?.name ?? id
  const steps: Step[] = []
  for (const pl of sortedPlacements(it.days[dayIndex])) {
    const leg = legs.find((l) => l.to?.placeId === pl.placeId)
    if (leg) {
      steps.push({ key: `${pl.placeId}-move`, kind: 'move', from: pl.startMinute - leg.minutes, to: pl.startMinute, text: `${leg.fromPlace.name}에서 ${nameOf(pl.placeId)}까지 ${modeById(leg.mode).name}로 이동` })
    }
    steps.push({ key: `${pl.placeId}-arrive`, kind: 'arrive', from: pl.startMinute, to: pl.startMinute, text: `${nameOf(pl.placeId)} 도착` })
    steps.push({ key: `${pl.placeId}-stay`, placeId: pl.placeId, kind: 'stay', from: pl.startMinute, to: endMinute(pl), text: `${nameOf(pl.placeId)} 체류` })
  }
  const back = legs.find((l) => l.kind === 'return')
  const last = sortedPlacements(it.days[dayIndex]).at(-1)
  if (back && last) {
    steps.push({ key: 'return', kind: 'move', from: endMinute(last), to: endMinute(last) + back.minutes, text: `${back.fromPlace.name}에서 숙소(${back.toPlace.name})까지 ${modeById(back.mode).name}로 이동` })
  }
  return steps
}

const KIND_LABEL = { move: '이동', arrive: '도착', stay: '체류' } as const

export default function GuideScreen({ guest, city, places, itinerary, onFinish }: Props) {
  const [day, setDay] = useState(0)
  const [cursor, setCursor] = useState(0)
  const [rolled] = useState(() => rollItinerary(itinerary, guest, places))
  const steps = buildSteps(itinerary, day, places)
  const range = dayRange(itinerary, day, places)
  const lastDay = day === itinerary.days.length - 1
  const stamina = staminaTimeline(itinerary, guest, places)
  const satisfaction = satisfactionTimeline(itinerary, guest, places)
  const costs = itinerary.days.map((_d, i) => dayCost(itinerary, i, guest, places))
  const costTotal = costs.slice(0, day + 1).reduce((a, b) => a + b, 0)
  const st = stamina[day]
  const sa = satisfaction[day]
  const delta = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n)}`
  // 체류 단계를 지나면 그 장소의 이벤트가 드러나 상태에 반영된다.
  const eventsOf = (d: number, upTo: number): GameEvent[] =>
    buildSteps(itinerary, d, places).flatMap((s, i) => (s.placeId && i < upTo ? rolled[eventKey(d, s.placeId)] ?? [] : []))
  const prior = Array.from({ length: day }, (_v, d) => eventsOf(d, Infinity)).flat()
  const today = eventsOf(day, cursor + 1)
  const sum = (list: GameEvent[], k: 'stamina' | 'satisfaction' | 'cost') => list.reduce((a, e) => a + e[k], 0)
  const done = steps.length === 0 || cursor >= steps.length

  const next = () => {
    if (!done) return setCursor(cursor + 1)
    if (lastDay) return onFinish(rolled)
    setDay(day + 1)
    setCursor(0)
  }

  return (
    <main className="places guide">
      <h1>가이드 진행. {guest.name}, {city.name}</h1>
      <p>{day + 1}일차 / {itinerary.days.length}일{isRentalDay(itinerary, day) ? '. 렌터카 대여일' : ''}{range ? `. 집결 ${formatMinute(range.start)}, 해산 ${formatMinute(range.end)}` : ''}</p>
      {steps.length === 0 && <p>이 날은 배치한 장소가 없습니다.</p>}
      <ol className="guide-steps" aria-label={`${day + 1}일차 진행`}>
        {steps.map((s, i) => (
          <li key={s.key} className={`guide-step ${s.kind} ${i < cursor ? 'past' : i === cursor ? 'now' : 'later'}`} aria-current={i === cursor ? 'step' : undefined}>
            <span className="guide-kind">{KIND_LABEL[s.kind]}</span>
            <span>
              {s.kind === 'arrive' ? formatMinute(s.from) : `${formatMinute(s.from)}부터 ${formatMinute(s.to)}까지`}. {s.text}
              {s.placeId && i <= cursor && (rolled[eventKey(day, s.placeId)] ?? []).map((e) => (
                <span key={e.id} className={`guide-event ${kindOf(e.tier)}`}>
                  이벤트 ({tierName(e.tier)}). {e.text}. 체력 {delta(e.stamina)}, 만족도 {delta(e.satisfaction)}, 비용 {e.cost >= 0 ? '+' : '-'}{formatWon(Math.abs(e.cost))}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <section className="guide-status" aria-label="상태">
        <p>이벤트 반영. 체력 {Math.max(0, Math.round(st.end + sum(prior, 'stamina') + sum(today, 'stamina')))}, 만족도 {Math.min(100, Math.max(0, Math.round(sa.end + sum(prior, 'satisfaction') + sum(today, 'satisfaction'))))}, 이벤트 비용 {formatWon(sum([...prior, ...today], 'cost'))}</p>
        <p>체력. 시작 {Math.round(st.start)}에서 하루 끝 {Math.round(st.end)}까지. 변화 {delta(st.end - st.start)}{st.night > 0 ? `. 밤 회복 ${delta(st.night)}` : ''}</p>
        <p>만족도. {Math.round(sa.start)}에서 {Math.round(sa.end)}까지. 변화 {delta(sa.end - sa.start)}. 선호 장소 {delta(sa.match)}, 감점 {delta(-sa.penalty)}</p>
        <p>비용. 오늘 {formatWon(costs[day])}. 누적 {formatWon(costTotal)}</p>
      </section>
      <div className="row">
        <button type="button" className="cta" onClick={next}>
          {!done ? '다음 진행 ▶' : lastDay ? '정산 보기 ▶' : `${day + 2}일차로 ▶`}
        </button>
      </div>
    </main>
  )
}
