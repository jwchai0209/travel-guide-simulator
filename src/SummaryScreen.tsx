import { useState } from 'react'
import { flightCost, formatWon, dayRange, endMinute, formatMinute, isRentalDay, earlyCheckInCost, lodgingCost, missingRequired, rentalCost, rentalDays, sortedPlacements, stayLodging, ticketOf } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { GameEvent } from './data/events'
import { tierName } from './data/events'
import { settle } from './game/settlement'
import type { City, Guest, Place } from './data/types'

interface Props {
  guest: Guest
  city: City
  places: Place[]
  itinerary: Itinerary
  rolled: Record<string, GameEvent[]>
  onRestart: () => void
}

export default function SummaryScreen({ guest, city, places, itinerary, rolled, onRestart }: Props) {
  const ticket = ticketOf(itinerary)
  const [result] = useState(() => settle(itinerary, guest, city, places, rolled))
  const sign = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n)}`
  return (
    <main className="places">
      <h1>정산</h1>
      <ul>
        <li>
          <h2>최종 등급 {result.grade}. 점수 {result.score}</h2>
          <p>손님 후기. "{result.review}"</p>
          <p>가이드비 {formatWon(result.fee)}. 기본 {formatWon(result.baseFee)}에 등급 보정을 곱했습니다.</p>
          {result.overBudget && <p>예산을 넘겨 {result.budgetPenalty}점이 깎였습니다.</p>}
          {result.staminaPenalty > 0 && <p>체력이 바닥난 날이 있어 {result.staminaPenalty}점이 깎였습니다.</p>}
        </li>
        {result.days.map((d, i) => (
          <li key={`s${i}`}>
            <h2>{i + 1}일차 정산. 이벤트 점수 {sign(d.eventScore)}</h2>
            <p>하루 끝 체력 {d.stamina}, 만족도 {d.satisfaction}, 비용 {formatWon(d.cost)}. 이벤트 비용 {d.eventCost >= 0 ? '+' : '-'}{formatWon(Math.abs(d.eventCost))}</p>
            {d.events.length === 0 ? <p>발생한 이벤트가 없습니다.</p> : d.events.map((e, k) => <p key={k}>이벤트 ({tierName(e.tier)}). {e.text}. 만족도 {sign(e.satisfaction)}</p>)}
          </li>
        ))}
        <li>
          <h2>{guest.name}, {city.name}</h2>
          <p>{itinerary.nights}박 {itinerary.nights + 1}일</p>
          <p>숙소 {itinerary.stays.map((_s, n) => `${n + 1}박째 ${stayLodging(itinerary, n).name}`).join(', ')}. {itinerary.nights}박 {formatWon(lodgingCost(itinerary))}. 얼리 체크인 {formatWon(earlyCheckInCost(itinerary))}</p>
          <p>렌터카 {rentalDays(itinerary)}일. {formatWon(rentalCost(itinerary))}</p>
          <p>{ticket.name}. 첫날 도착 {formatMinute(ticket.arrivalMinute)}, 마지막날 출발 {formatMinute(ticket.departureMinute)}. 항공권 {formatWon(flightCost(itinerary, guest))}</p>
        </li>
        {itinerary.days.map((d, i) => {
          const range = dayRange(itinerary, i, places)
          return (
            <li key={i}>
              <h2>{i + 1}일차{isRentalDay(itinerary, i) ? ' 렌터카' : ''}{range ? `. 집결 ${formatMinute(range.start)}, 해산 ${formatMinute(range.end)}` : ''}</h2>
              {i === itinerary.days.length - 1 && missingRequired(itinerary, guest).length > 0 && <p>손님 필수 장소가 빠졌습니다. {missingRequired(itinerary, guest).map((id) => places.find((p) => p.id === id)?.name ?? id).join(', ')}</p>}
              {range === null ? <p>배치한 장소가 없습니다.</p> : sortedPlacements(d).map((pl) => (
                <p key={pl.placeId}>
                  {formatMinute(pl.startMinute)}부터 {formatMinute(endMinute(pl))}까지. {places.find((p) => p.id === pl.placeId)?.name}
                </p>
              ))}
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onRestart}>제목으로</button>
    </main>
  )
}
