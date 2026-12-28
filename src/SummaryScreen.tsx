import { useEffect, useState } from 'react'
import { flightCost, formatWon, dayRange, endMinute, formatMinute, isRentalDay, earlyCheckInCost, lodgingCost, missingRequired, requiredIds, rentalCost, rentalDays, sortedPlacements, stayLodging, ticketOf } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { GameEvent } from './data/events'
import { tierName } from './data/events'
import { settle } from './game/settlement'
import * as playLog from './game/playLog'
import type { City, Guest, Place } from './data/types'
import { streamRng } from './game/rng'
import { STREAM, buildRunRecord } from './game/runRecord'
import { trustOf } from './game/planDialogue'
import type { RunInput } from './game/runRecord'
import { t } from './strings'
import GrowthPanel from './GrowthPanel'
import { buildRunFacts, recordRun } from './game/profile'
import Cta from './ui/Cta'
import { ReceiptLine, ReceiptPanel } from './ui/Panels'
import { gradeBadge } from './ui/resources'

interface Props {
  guest: Guest
  city: City
  places: Place[]
  itinerary: Itinerary
  rolled: Record<string, GameEvent[]>
  // 판 재현에 필요한 입력이다.
  run: RunInput
  onRestart: () => void
}

export default function SummaryScreen({ guest, city, places, itinerary, rolled, run, onRestart }: Props) {
  const ticket = ticketOf(itinerary)
  const [result] = useState(() => settle(itinerary, guest, city, places, rolled, streamRng(run.seed, STREAM.review), trustOf(guest, run.dialogue, itinerary.days.length)))
  // 정산에 도달하면 프로필에 한 번 반영한다. 같은 판은 한 번만 센다.
  const [growth] = useState(() => recordRun(buildRunFacts({ key: `${run.seed}:${run.round}`, at: new Date().toISOString(), guest, itinerary, result, minis: run.minis })))
  // 정산에 도달하면 게임 결과를 저장하고 세션을 완료로 표시한다.
  useEffect(() => {
    const placeDays = playLog.summarizeItinerary(itinerary)
    playLog.recordRun(buildRunRecord(run, { score: result.score, grade: result.grade, fee: result.fee }))
    playLog.complete({
      guestId: guest.id,
      cityId: city.id,
      nights: itinerary.nights,
      days: result.days.map((d, i) => ({ places: placeDays[i] ?? [], eventScore: d.eventScore, events: d.events.map((e) => ({ id: e.id, tier: e.tier, satisfaction: e.satisfaction })) })),
      score: result.score,
      grade: result.grade,
      fee: result.fee,
    })
  }, [city.id, guest.id, itinerary, result, run])
  const sign = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n)}`
  return (
    <main className="desk-screen summary-screen">
      <div className="desk-scroll summary-grid">
        <div className="summary-receipt">
        <ReceiptPanel title={t('ui.summary.receipt_title')}>
          <div className="grade-stamp" data-grade={result.grade} role="img" aria-label={t('ui.summary.final', { grade: result.grade, score: result.score })}>
            <img src={gradeBadge[result.grade]} alt="" />
            <span className="grade-letter">{result.grade}</span>
          </div>
          <ReceiptLine label={t('ui.summary.score_label')} value={String(result.score)} />
          <ReceiptLine label={t('ui.summary.base_label')} value={formatWon(result.baseFee)} />
          <ReceiptLine label={t('ui.summary.tip_label')} value={formatWon(result.tipFee)} />
          {result.trustTip > 0 && <ReceiptLine label={t('ui.summary.trust_tip_label')} value={formatWon(result.trustTip)} />}
          {result.overBudget && <ReceiptLine label={t('ui.summary.budget_cut')} value={`-${result.budgetPenalty}`} />}
          {result.staminaPenalty > 0 && <ReceiptLine label={t('ui.summary.stamina_cut')} value={`-${result.staminaPenalty}`} />}
          <ReceiptLine strong label={t('ui.summary.fee_label')} value={formatWon(result.fee)} />
          <p className="receipt-review">{t('ui.summary.review', { review: result.review })}</p>
          <p className="receipt-cut">{t('ui.summary.cut_line')}</p>
          {result.days.map((d, i) => (
            <ReceiptLine key={`s${i}`} label={t('ui.summary.day_line', { day: i + 1 })} value={sign(d.eventScore)} />
          ))}
        </ReceiptPanel>
        <details className="receipt-detail">
          <summary>{t('ui.summary.detail_toggle')}</summary>
          <ReceiptPanel>
            {result.days.map((d, i) => (
              <div key={`d${i}`}>
                <h3>{t('ui.summary.day_settle', { day: i + 1, score: sign(d.eventScore) })}</h3>
                <p>{t('ui.summary.day_stats', { stamina: d.stamina, satisfaction: d.satisfaction, cost: formatWon(d.cost), eventCost: `${d.eventCost >= 0 ? '+' : '-'}${formatWon(Math.abs(d.eventCost))}` })}</p>
                {d.events.length === 0 ? <p>{t('ui.summary.no_events')}</p> : d.events.map((e, k) => <p key={k}>{t('ui.summary.event_line', { tier: tierName(e.tier), text: e.text, satisfaction: sign(e.satisfaction) })}</p>)}
              </div>
            ))}
            <h3>{t('ui.summary.trip_title', { guest: guest.name, city: city.name })}</h3>
            <p>{t('ui.summary.trip_length', { nights: itinerary.nights, days: itinerary.nights + 1 })}</p>
            <p>{t('ui.summary.lodging', { stays: itinerary.stays.map((_s, n) => t('ui.summary.lodging_night', { night: n + 1, name: stayLodging(itinerary, n).name })).join(', '), nights: itinerary.nights, cost: formatWon(lodgingCost(itinerary)), early: formatWon(earlyCheckInCost(itinerary, places)) })}</p>
            <p>{t('ui.summary.rental', { days: rentalDays(itinerary), cost: formatWon(rentalCost(itinerary)) })}</p>
            <p>{t('ui.summary.flight', { name: ticket.name, arrival: formatMinute(ticket.arrivalMinute), departure: formatMinute(ticket.departureMinute), cost: formatWon(flightCost(itinerary, guest)) })}</p>
            {itinerary.days.map((d, i) => {
              const range = dayRange(itinerary, i, places)
              return (
                <div key={i}>
                  <h3>{t('ui.summary.day_title', { day: i + 1 })}{isRentalDay(itinerary, i) ? t('ui.summary.day_rental') : ''}{range ? t('ui.summary.day_range', { start: formatMinute(range.start), end: formatMinute(range.end) }) : ''}</h3>
                  {i === itinerary.days.length - 1 && <p>{t('ui.summary.must_result', { hit: requiredIds(guest).length - missingRequired(itinerary, guest).length, total: requiredIds(guest).length })}{missingRequired(itinerary, guest).length > 0 && ` ${t('ui.summary.missing_required', { places: missingRequired(itinerary, guest).map((id) => places.find((p) => p.id === id)?.name ?? id).join(', ') })}`}</p>}
                  {range === null ? <p>{t('ui.summary.no_places')}</p> : sortedPlacements(d).map((pl) => (
                    <p key={pl.placeId}>{t('ui.summary.place_line', { start: formatMinute(pl.startMinute), end: formatMinute(endMinute(pl)), name: places.find((p) => p.id === pl.placeId)?.name ?? pl.placeId })}</p>
                  ))}
                </div>
              )
            })}
          </ReceiptPanel>
        </details>
        </div>
        <GrowthPanel profile={growth.profile} last={growth.last} />
      </div>
      <Cta boundary onClick={onRestart}>{t('ui.summary.next_guest')}</Cta>
    </main>
  )
}
