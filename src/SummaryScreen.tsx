import { useState } from 'react'
import { flightCost, formatWon, dayRange, endMinute, formatMinute, isRentalDay, earlyCheckInCost, lodgingCost, missingRequired, rentalCost, rentalDays, sortedPlacements, stayLodging, ticketOf } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { GameEvent } from './data/events'
import { tierName } from './data/events'
import { settle } from './game/settlement'
import type { City, Guest, Place } from './data/types'
import { t } from './strings'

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
      <h1>{t('ui.summary.title')}</h1>
      <ul>
        <li>
          <h2>{t('ui.summary.final', { grade: result.grade, score: result.score })}</h2>
          <p>{t('ui.summary.review', { review: result.review })}</p>
          <p>{t('ui.summary.fee', { fee: formatWon(result.fee), base: formatWon(result.baseFee) })}</p>
          {result.overBudget && <p>{t('ui.summary.over_budget', { points: result.budgetPenalty })}</p>}
          {result.staminaPenalty > 0 && <p>{t('ui.summary.stamina_out', { points: result.staminaPenalty })}</p>}
        </li>
        {result.days.map((d, i) => (
          <li key={`s${i}`}>
            <h2>{t('ui.summary.day_settle', { day: i + 1, score: sign(d.eventScore) })}</h2>
            <p>{t('ui.summary.day_stats', { stamina: d.stamina, satisfaction: d.satisfaction, cost: formatWon(d.cost), eventCost: `${d.eventCost >= 0 ? '+' : '-'}${formatWon(Math.abs(d.eventCost))}` })}</p>
            {d.events.length === 0 ? <p>{t('ui.summary.no_events')}</p> : d.events.map((e, k) => <p key={k}>{t('ui.summary.event_line', { tier: tierName(e.tier), text: e.text, satisfaction: sign(e.satisfaction) })}</p>)}
          </li>
        ))}
        <li>
          <h2>{t('ui.summary.trip_title', { guest: guest.name, city: city.name })}</h2>
          <p>{t('ui.summary.trip_length', { nights: itinerary.nights, days: itinerary.nights + 1 })}</p>
          <p>{t('ui.summary.lodging', { stays: itinerary.stays.map((_s, n) => t('ui.summary.lodging_night', { night: n + 1, name: stayLodging(itinerary, n).name })).join(', '), nights: itinerary.nights, cost: formatWon(lodgingCost(itinerary)), early: formatWon(earlyCheckInCost(itinerary)) })}</p>
          <p>{t('ui.summary.rental', { days: rentalDays(itinerary), cost: formatWon(rentalCost(itinerary)) })}</p>
          <p>{t('ui.summary.flight', { name: ticket.name, arrival: formatMinute(ticket.arrivalMinute), departure: formatMinute(ticket.departureMinute), cost: formatWon(flightCost(itinerary, guest)) })}</p>
        </li>
        {itinerary.days.map((d, i) => {
          const range = dayRange(itinerary, i, places)
          return (
            <li key={i}>
              <h2>{t('ui.summary.day_title', { day: i + 1 })}{isRentalDay(itinerary, i) ? t('ui.summary.day_rental') : ''}{range ? t('ui.summary.day_range', { start: formatMinute(range.start), end: formatMinute(range.end) }) : ''}</h2>
              {i === itinerary.days.length - 1 && missingRequired(itinerary, guest).length > 0 && <p>{t('ui.summary.missing_required', { places: missingRequired(itinerary, guest).map((id) => places.find((p) => p.id === id)?.name ?? id).join(', ') })}</p>}
              {range === null ? <p>{t('ui.summary.no_places')}</p> : sortedPlacements(d).map((pl) => (
                <p key={pl.placeId}>
                  {t('ui.summary.place_line', { start: formatMinute(pl.startMinute), end: formatMinute(endMinute(pl)), name: places.find((p) => p.id === pl.placeId)?.name ?? pl.placeId })}
                </p>
              ))}
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onRestart}>{t('ui.common.to_title')}</button>
    </main>
  )
}
