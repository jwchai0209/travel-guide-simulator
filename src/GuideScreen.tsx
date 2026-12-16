import { useState } from 'react'
import PlaceArt from './PlaceArt'
import MiniGame from './MiniGame'
import { PHOTO_MAX_PER_RUN, photoEffect } from './game/photo'
import { minigameOf } from './game/minigames'
import { kindOf, tierName } from './data/events'
import type { EventChoice, GameEvent } from './data/events'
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
  // 이벤트와 미니게임이 속한 장소이다.
  placeId?: string
  // 사진 타이밍 미니게임 카드이다.
  photoKey?: string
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
  // 선택 기록. 키는 이벤트 카드 키이고 값은 선택지 id이다.
  const [chosen, setChosen] = useState<Record<string, string>>({})
  // 미니게임 기록. 값은 평균 점수이고 건너뛰면 null이다.
  const [photos, setPhotos] = useState<Record<string, number | null>>({})
  // 사진 장소 체류 중 앞에서부터 상한 횟수만큼만 미니게임이 발동한다.
  const photoKeys = itinerary.days.flatMap((_d, d) => buildSteps(itinerary, d, places).filter((s) => s.kind === 'stay' && !!minigameOf(places.find((p) => p.id === s.placeId))).map((s) => `${d}-${s.key}`)).slice(0, PHOTO_MAX_PER_RUN)
  const cardsOf = (d: number): Card[] =>
    (() => {
      const steps = buildSteps(itinerary, d, places)
      // 선택지 이벤트는 장소로 이동할 때 뜬다. 이동 단계가 없으면 도착 단계에 붙는다.
      const idOf = (st: Step) => st.key.replace(/-(move|arrive|stay)$/, '')
      const carrier = (st: Step) => (st.kind === 'move' && st.key !== 'return') || (st.kind === 'arrive' && !steps.some((x) => x.kind === 'move' && idOf(x) === idOf(st)))
      return steps.flatMap((step): Card[] => {
        const pid = idOf(step)
        const evs = carrier(step) ? rolled[eventKey(d, pid)] ?? [] : []
        const pk = `${d}-${step.key}`
        return [{ key: step.key, step }, ...evs.map((e, i) => ({ key: `${d}-${step.key}-${e.id}-${i}`, step, placeId: pid, event: e, eventKey: `${d}-${step.key}-${e.id}-${i}` })), ...(photoKeys.includes(pk) ? [{ key: `${pk}-photo`, step, photoKey: pk }] : [])]
      })
    })()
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
  const choiceOf = (e: GameEvent | undefined, k: string | undefined): EventChoice | undefined => e?.choices.find((c) => c.id === (k ? chosen[k] : undefined))
  // 지금까지 드러난 이벤트와 선택 효과를 모은다. 현재 카드의 이벤트도 포함한다.
  const shown: { e: GameEvent; k: string }[] = []
  for (let d = 0; d <= day; d++) {
    cardsOf(d).forEach((c, i) => {
      if (c.event && c.eventKey && (d < day || i <= cursor)) shown.push({ e: c.event, k: c.eventKey })
    })
  }
  // 지금까지 끝낸 미니게임 효과이다. 점수가 있는 것만 반영한다.
  const photoSum = (k: 'stamina' | 'satisfaction' | 'cost') => photoKeys.reduce((a, pk) => (photos[pk] == null ? a : a + photoEffect(photos[pk], guest)[k]), 0)
  const sumOf = (k: 'stamina' | 'satisfaction' | 'cost') => shown.reduce((a, x) => a + x.e[k] + (choiceOf(x.e, x.k)?.[k] ?? 0), 0) + photoSum(k)
  const needChoice = (!!card?.eventKey && !chosen[card.eventKey]) || (!!card?.photoKey && !(card.photoKey in photos))

  const finish = () => {
    // 선택 효과는 정산에 반영하도록 장소 이벤트 목록에 덧붙인다.
    const out: Record<string, GameEvent[]> = Object.fromEntries(Object.entries(rolled).map(([k, v]) => [k, [...v]]))
    itinerary.days.forEach((_d, d) => {
      for (const c of cardsOf(d)) {
        const ch = choiceOf(c.event, c.eventKey)
        if (!ch || !c.placeId) continue
        const key = eventKey(d, c.placeId)
        out[key] = [...(out[key] ?? []), { id: `choice-${ch.id}`, tier: 'neutral1', text: `선택. ${ch.label}`, stamina: ch.stamina, satisfaction: ch.satisfaction, cost: ch.cost, choices: [] }]
      }
    })
    // 미니게임 효과도 같은 방식으로 덧붙인다.
    for (const [pk, score] of Object.entries(photos)) {
      if (score == null) continue
      const [d, ...rest] = pk.split('-')
      const placeId = rest.join('-').replace(/-stay$/, '')
      const fx = photoEffect(score, guest)
      const key = eventKey(Number(d), placeId)
      out[key] = [...(out[key] ?? []), { id: `photo-${pk}`, tier: 'neutral1', text: `미니게임 ${score}점`, ...fx, choices: [] }]
    }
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
      <div className="guide-head">
      <h1>가이드 진행. {guest.name}, {city.name}</h1>
      <p>{day + 1}일차 / {itinerary.days.length}일{isRentalDay(itinerary, day) ? '. 렌터카 대여일' : ''}{range ? `. 집결 ${formatMinute(range.start)}, 해산 ${formatMinute(range.end)}` : ''}</p>
      </div>
      <section className="guide-art" aria-label="장소 일러스트">
        {place ? <PlaceArt place={place} playing /> : <span className="guide-art-empty">{done ? '하루 일정이 끝났습니다' : '장소 없음'}</span>}
        <span key={`${day}-${cursor}`} className={`guide-guest ${moving ? 'walking' : ''}`} role="img" aria-label={`손님 ${guest.name}`}>{guest.portraits.length > 0 ? guest.portraits.map((u) => <img key={u} src={u} alt="" />) : guest.icon}</span>
        {card && needChoice && (
          <div className="guide-modal" role="dialog" aria-modal="false" aria-label={card.photoKey ? '미니게임' : '선택지'}>
            {card.photoKey ? (
              <>
                {(() => {
                  const mg = minigameOf(places.find((p) => p.id === card.step.placeId))
                  return mg ? (
                    <>
                      <h2>미니게임. {mg.name}</h2>
                      <MiniGame game={mg} onDone={(sc) => setPhotos({ ...photos, [card.photoKey ?? '']: sc })} onSkip={() => setPhotos({ ...photos, [card.photoKey ?? '']: null })} />
                    </>
                  ) : null
                })()}
              </>
            ) : card.event ? (
              <>
                <h2>이벤트 ({tierName(card.event.tier)})</h2>
                <p>{formatMinute(card.step.from)}. {card.event.text}</p>
                <p>기본 효과. 체력 {delta(card.event.stamina)}, 만족도 {delta(card.event.satisfaction)}, 비용 {card.event.cost >= 0 ? '+' : '-'}{formatWon(Math.abs(card.event.cost))}</p>
                <div className="guide-choices" role="group" aria-label="선택지">
                  {card.event.choices.map((c) => (
                    <button key={c.id} type="button" className="ghost" onClick={() => card.eventKey && setChosen({ ...chosen, [card.eventKey]: c.id })}>
                      {c.label}. 체력 {delta(c.stamina)}, 만족도 {delta(c.satisfaction)}{c.cost > 0 ? `, 비용 +${formatWon(c.cost)}` : ''}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        )}
      </section>
      <div className="guide-hud">
      {cards.length === 0 && <p>이 날은 배치한 장소가 없습니다.</p>}
      {card && (
        <article className={`guide-card ${card.event ? kindOf(card.event.tier) : card.step.kind}`} aria-live="polite">
          <p className="guide-card-count">{cursor + 1} / {cards.length}</p>
          {card.photoKey ? (
            <p>{!(card.photoKey in photos) ? '미니게임 중입니다.' : photos[card.photoKey] == null ? '미니게임을 건너뛰었습니다.' : `미니게임 ${photos[card.photoKey]}점. 만족도 ${delta(photoEffect(photos[card.photoKey] ?? 0, guest).satisfaction)}, 체력 ${delta(photoEffect(photos[card.photoKey] ?? 0, guest).stamina)}, 비용 ${delta(photoEffect(photos[card.photoKey] ?? 0, guest).cost / 1000)}천 원`}</p>
          ) : card.event ? (
            <p>{formatMinute(card.step.from)}. {card.event.text}{choiceOf(card.event, card.eventKey) ? ` 선택. ${choiceOf(card.event, card.eventKey)?.label}` : ' 선택지를 고르세요.'}</p>
          ) : (
            <p><strong>{KIND_LABEL[card.step.kind]}.</strong> {card.step.kind === 'arrive' ? formatMinute(card.step.from) : `${formatMinute(card.step.from)}부터 ${formatMinute(card.step.to)}까지`}. {card.step.text}</p>
          )}
        </article>
      )}
      <details className="guide-status-box">
      <summary>상태 보기</summary>
      <section className="guide-status" aria-label="상태">
        <p>이벤트 반영. 체력 {Math.max(0, Math.round(st.end + sumOf('stamina')))}, 평가 점수 {Math.min(100, Math.max(0, Math.round(sa.end + sumOf('satisfaction'))))}, 이벤트 비용 {formatWon(sumOf('cost'))}</p>
        <p>체력. 시작 {Math.round(st.start)}에서 하루 끝 {Math.round(st.end)}까지. 변화 {delta(st.end - st.start)}{st.night > 0 ? `. 밤 회복 ${delta(st.night)}` : ''}</p>
        <p>만족도. {Math.round(sa.start)}에서 {Math.round(sa.end)}까지. 변화 {delta(sa.end - sa.start)}. 선호 장소 {delta(sa.match)}, 적합 시간대 가점 {delta(sa.bonus)}, 감점 {delta(-sa.penalty)}</p>
        <p>비용. 오늘 {formatWon(costs[day])}. 누적 {formatWon(costTotal)}</p>
      </section>
      </details>
      <div className="row">
        <button type="button" className="cta" disabled={needChoice} onClick={next}>
          {needChoice ? (card?.photoKey ? '미니게임을 마치거나 건너뛰세요' : '선택지를 고르세요') : !done ? '다음 카드 ▶' : lastDay ? '정산 보기 ▶' : `${day + 2}일차로 ▶`}
        </button>
      </div>
      </div>
    </main>
  )
}
