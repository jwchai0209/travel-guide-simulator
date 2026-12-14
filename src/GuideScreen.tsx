import { useState } from 'react'
import PlaceArt from './PlaceArt'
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

// 카드 한 장. 단계 카드이거나, 체류 뒤에 붙는 이벤트 카드이다.
interface Card {
  key: string
  step: Step
  event?: GameEvent
  eventKey?: string
}

interface Choice {
  id: string
  label: string
  stamina: number
  satisfaction: number
  cost: number
}

// 임시 수치이다. 이벤트 카드마다 같은 선택지가 나온다.
const CHOICES: Choice[] = [
  { id: 'ask', label: '손님 의견을 묻고 따른다', stamina: -1, satisfaction: 3, cost: 0 },
  { id: 'handle', label: '가이드가 알아서 수습한다', stamina: 0, satisfaction: 1, cost: 0 },
  { id: 'pay', label: '비용을 들여 편하게 해결한다', stamina: 2, satisfaction: 2, cost: 10000 },
  { id: 'skip', label: '신경 쓰지 않고 진행한다', stamina: 0, satisfaction: -2, cost: 0 },
]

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
  // 선택 기록. 키는 이벤트 카드 키이고 값은 선택지 id이다.
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const cardsOf = (d: number): Card[] =>
    buildSteps(itinerary, d, places).flatMap((step): Card[] => {
      const evs = step.placeId ? rolled[eventKey(d, step.placeId)] ?? [] : []
      return [{ key: step.key, step }, ...evs.map((e, i) => ({ key: `${d}-${step.key}-${e.id}-${i}`, step, event: e, eventKey: `${d}-${step.key}-${e.id}-${i}` }))]
    })
  const cards = cardsOf(day)
  const range = dayRange(itinerary, day, places)
  const lastDay = day === itinerary.days.length - 1
  const stamina = staminaTimeline(itinerary, guest, places)
  const satisfaction = satisfactionTimeline(itinerary, guest, places)
  const costs = itinerary.days.map((_d, i) => dayCost(itinerary, i, guest, places))
  const costTotal = costs.slice(0, day + 1).reduce((a, b) => a + b, 0)
  const st = stamina[day]
  const sa = satisfaction[day]
  const delta = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n)}`
  const done = cards.length === 0 || cursor >= cards.length
  const card = done ? undefined : cards[cursor]
  const choiceOf = (k: string | undefined) => CHOICES.find((c) => c.id === (k ? chosen[k] : undefined))
  // 지금까지 드러난 이벤트와 선택 효과를 모은다. 현재 카드의 이벤트도 포함한다.
  const shown: { e: GameEvent; k: string }[] = []
  for (let d = 0; d <= day; d++) {
    cardsOf(d).forEach((c, i) => {
      if (c.event && c.eventKey && (d < day || i <= cursor)) shown.push({ e: c.event, k: c.eventKey })
    })
  }
  const sumOf = (k: 'stamina' | 'satisfaction' | 'cost') => shown.reduce((a, x) => a + x.e[k] + (choiceOf(x.k)?.[k] ?? 0), 0)
  const needChoice = !!card?.eventKey && !chosen[card.eventKey]

  const finish = () => {
    // 선택 효과는 정산에 반영하도록 장소 이벤트 목록에 덧붙인다.
    const out: Record<string, GameEvent[]> = Object.fromEntries(Object.entries(rolled).map(([k, v]) => [k, [...v]]))
    itinerary.days.forEach((_d, d) => {
      for (const c of cardsOf(d)) {
        const ch = choiceOf(c.eventKey)
        if (!ch || !c.step.placeId) continue
        const key = eventKey(d, c.step.placeId)
        out[key] = [...(out[key] ?? []), { id: `choice-${ch.id}`, tier: 'neutral1', text: `선택. ${ch.label}`, stamina: ch.stamina, satisfaction: ch.satisfaction, cost: ch.cost }]
      }
    })
    onFinish(out)
  }

  const next = () => {
    if (needChoice) return
    if (!done) return setCursor(cursor + 1)
    if (lastDay) return finish()
    setDay(day + 1)
    setCursor(0)
  }

  // 일러스트 배경은 현재 카드의 장소이다. 이동 카드는 도착지 그림을 쓴다.
  const artPlace = card?.step.placeId ?? card?.step.key.replace(/-(move|arrive|stay)$/, '')
  const place = places.find((p) => p.id === artPlace) ?? null
  const moving = card?.step.kind === 'move' && !card.event

  return (
    <main className="places guide">
      <h1>가이드 진행. {guest.name}, {city.name}</h1>
      <p>{day + 1}일차 / {itinerary.days.length}일{isRentalDay(itinerary, day) ? '. 렌터카 대여일' : ''}{range ? `. 집결 ${formatMinute(range.start)}, 해산 ${formatMinute(range.end)}` : ''}</p>
      <section className="guide-art" aria-label="장소 일러스트">
        {place ? <PlaceArt place={place} playing /> : <span className="guide-art-empty">{done ? '하루 일정이 끝났습니다' : '장소 없음'}</span>}
        <span key={`${day}-${cursor}`} className={`guide-guest ${moving ? 'walking' : ''}`} role="img" aria-label={`손님 ${guest.name}`}>{guest.icon}</span>
      </section>
      {cards.length === 0 && <p>이 날은 배치한 장소가 없습니다.</p>}
      {card && (
        <article className={`guide-card ${card.event ? kindOf(card.event.tier) : card.step.kind}`} aria-live="polite">
          <p className="guide-card-count">{cursor + 1} / {cards.length}</p>
          {card.event ? (
            <>
              <h2>이벤트 ({tierName(card.event.tier)})</h2>
              <p>{formatMinute(card.step.from)}. {card.event.text}</p>
              <p>기본 효과. 체력 {delta(card.event.stamina)}, 만족도 {delta(card.event.satisfaction)}, 비용 {card.event.cost >= 0 ? '+' : '-'}{formatWon(Math.abs(card.event.cost))}</p>
              <div className="guide-choices" role="group" aria-label="선택지">
                {CHOICES.map((c) => (
                  <button key={c.id} type="button" className={chosen[card.eventKey ?? ''] === c.id ? 'cta' : 'ghost'} disabled={!!chosen[card.eventKey ?? ''] && chosen[card.eventKey ?? ''] !== c.id} onClick={() => card.eventKey && setChosen({ ...chosen, [card.eventKey]: c.id })}>
                    {c.label}. 체력 {delta(c.stamina)}, 만족도 {delta(c.satisfaction)}{c.cost > 0 ? `, 비용 +${formatWon(c.cost)}` : ''}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2>{KIND_LABEL[card.step.kind]}</h2>
              <p>{card.step.kind === 'arrive' ? formatMinute(card.step.from) : `${formatMinute(card.step.from)}부터 ${formatMinute(card.step.to)}까지`}. {card.step.text}</p>
            </>
          )}
        </article>
      )}
      <section className="guide-status" aria-label="상태">
        <p>이벤트 반영. 체력 {Math.max(0, Math.round(st.end + sumOf('stamina')))}, 평가 점수 {Math.min(100, Math.max(0, Math.round(sa.end + sumOf('satisfaction'))))}, 이벤트 비용 {formatWon(sumOf('cost'))}</p>
        <p>체력. 시작 {Math.round(st.start)}에서 하루 끝 {Math.round(st.end)}까지. 변화 {delta(st.end - st.start)}{st.night > 0 ? `. 밤 회복 ${delta(st.night)}` : ''}</p>
        <p>만족도. {Math.round(sa.start)}에서 {Math.round(sa.end)}까지. 변화 {delta(sa.end - sa.start)}. 선호 장소 {delta(sa.match)}, 감점 {delta(-sa.penalty)}</p>
        <p>비용. 오늘 {formatWon(costs[day])}. 누적 {formatWon(costTotal)}</p>
      </section>
      <div className="row">
        <button type="button" className="cta" disabled={needChoice} onClick={next}>
          {needChoice ? '선택지를 고르세요' : !done ? '다음 카드 ▶' : lastDay ? '정산 보기 ▶' : `${day + 2}일차로 ▶`}
        </button>
      </div>
    </main>
  )
}
