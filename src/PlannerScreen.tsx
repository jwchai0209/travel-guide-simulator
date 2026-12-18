import { useState } from 'react'
import DayTable from './DayTable'
import Gauge from './Gauge'
import PuzzleMap from './PuzzleMap'
import type { MapRoute } from './PuzzleMap'
import TicketCard from './TicketCard'
import { tickets } from './data/flights'
import { AREA_LABEL, CHECK_IN_MINUTE, CHECK_OUT, DEPARTURE_LEAD_MINUTES, fixedLodgings, lodgingId, nightCost } from './data/lodgings'
import { pieceCount, routePoints } from './data/puzzleMap'
import { modeById, pickableModes, RENTAL_DAY_COST } from './data/transport'
import { zoneName } from './data/zones'
import {
  autoFill, checkInMinuteOf, earlyCheckInFee, REQUIRED_MISSING_PENALTY, budgetTotal, canSetMode, checkPlacement, dayBounds, dayLegs, dayPenalty, dayRange, dayWarnings,
  endMinute, findSlot, luggagePenalty, EARLY_CHECK_IN_ADVANCE, pushSpan, reorderDay, dayBonus, totalBonus, nextSlot, flightCost, formatMinute, formatWon, homeEnd, homeStart, isOverBudget, isRentalDay, itineraryCostParts, lodgingCost, missingRequired, newPlacement,
  rentalDays, requiredIds, requiredPenalty, sortedPlacements, staminaTimeline, stayLodging, stayMinutes, tagMatch, ticketOf, totalPenalty,
  travelMinutes,
} from './game/itinerary'
import { legCost, legFatigue, legMinutes } from './game/travel'
import type { Itinerary, PlaceCheck, RentalPlan, Stay } from './game/itinerary'
import type { BudgetLevel, Guest, Place, TicketGrade } from './data/types'
import { t } from './strings'
import Cta from './ui/Cta'
import Hud from './ui/Hud'
import Pin from './ui/Pin'
import { stamps, stickerOfTag, stickers } from './ui/resources'

const BUDGET_KEY: Record<BudgetLevel, string> = { low: 'ui.budget.low', medium: 'ui.budget.medium', high: 'ui.budget.high' }
const STEP_STAMP = [stamps.flight, stamps.port, stamps.hills, stamps.sea, stamps.tour] as const
const STEP_DESC = ['ui.planner.desc_flight', 'ui.planner.desc_lodging', 'ui.planner.desc_places', 'ui.planner.desc_table', 'ui.planner.desc_review'] as const
const STEP_KEYS = ['ui.planner.step_flight', 'ui.planner.step_lodging', 'ui.planner.step_places', 'ui.planner.step_table', 'ui.planner.step_review'] as const
const STEP_FLIGHT = 0
const STEP_LODGING = 1
const STEP_PLACES = 2
const STEP_TABLE = 3
const STEP_REVIEW = 4
const RENTAL_KEY: Record<RentalPlan, string> = { none: 'ui.planner.rental_none', all: 'ui.planner.rental_all', day: 'ui.planner.rental_day' }
const NOTICE_KEY: Record<Exclude<PlaceCheck, 'ok' | 'flight'> | 'mode' | 'rental', string> = {
  checkout: 'ui.notice.checkout',
  duplicate: 'ui.notice.duplicate',
  used: 'ui.notice.used',
  range: 'ui.notice.range',
  overlap: 'ui.notice.overlap',
  mode: 'ui.notice.mode',
  rental: 'ui.notice.rental',
}
// 자동 완성은 개발 서버나 주소에 test=1이 있을 때만 보인다.
const TEST_TOOLS = import.meta.env.DEV || new URLSearchParams(window.location.search).has('test')
const won = (n: number) => (n === 0 ? t('ui.common.free') : formatWon(n))
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
const shortName = (name: string) => name.replace(/^미항 /, '')

interface Props {
  guest: Guest
  places: Place[]
  itinerary: Itinerary
  onChange: (it: Itinerary) => void
  onConfirm: () => void
}

export default function PlannerScreen({ guest, places, itinerary, onChange, onConfirm }: Props) {
  const [step, setStep] = useState(0)
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const [legPick, setLegPick] = useState<string | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const [routeDay, setRouteDay] = useState<number | null>(null)
  const [lodgeNight, setLodgeNight] = useState(0)
  // 2박째 이후에 직접 숙소를 바꾼 박이다. 1박째 변경이 이 박들에는 번지지 않는다.
  const [manualNights, setManualNights] = useState<number[]>([])

  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const day = itinerary.days[dayIndex]
  const ticket = ticketOf(itinerary)
  const bounds = dayBounds(itinerary, dayIndex)
  const start = homeStart(itinerary, dayIndex)
  const end = homeEnd(itinerary, dayIndex)
  const rental = isRentalDay(itinerary, dayIndex)
  const setDay = (patch: Partial<typeof day>) =>
    onChange({ ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { ...d, ...patch } : d)) })
  const warnings = dayWarnings(itinerary, dayIndex, guest, places)
  const range = dayRange(itinerary, dayIndex, places)
  const costParts = itineraryCostParts(itinerary, guest, places)
  const cost = costParts.places + costParts.travel + costParts.rental + costParts.lodging + costParts.earlyCheckIn + costParts.flight
  const budget = budgetTotal(guest)
  const match = tagMatch(itinerary, guest, places)
  const timeline = staminaTimeline(itinerary, guest, places)
  const sta = timeline[dayIndex]
  const penaltyTotal = totalPenalty(itinerary, places, guest)
  const legs = dayLegs(itinerary, dayIndex, places)
  const openLeg = legs.find((l) => l.key === legPick) ?? null
  const returnLeg = legs.find((l) => l.kind === 'return')
  const must = requiredIds(guest)
  const missing = missingRequired(itinerary, guest)
  const activePlacement = day.placements.find((pl) => pl.placeId === active) ?? null
  const activePlace = places.find((p) => p.id === activePlacement?.placeId) ?? null
  const focusId = activePlace?.id ?? null
  const nameOf = (id: string) => places.find((p) => p.id === id)?.name ?? id

  // 비행기 시간에 걸려 배치할 수 없을 때 보이는 안내. 날짜에 맞는 기준 시각을 알려 준다.
  const flightNotice =
    dayIndex === 0
      ? t('ui.notice.flight_arrival', { arrival: clock(ticket.arrivalMinute), minutes: bounds.transferMinutes ?? 0, from: formatMinute(bounds.from) })
      : t('ui.notice.flight_departure', { departure: clock(ticket.departureMinute), lead: DEPARTURE_LEAD_MINUTES, minutes: bounds.transferMinutes ?? 0, to: formatMinute(bounds.to) })
  const noticeFor = (reason: Exclude<PlaceCheck, 'ok'>) => (reason === 'flight' ? flightNotice : t(NOTICE_KEY[reason]))

  const addPlacement = (placeId: string, startMinute: number) => {
    const check = checkPlacement(itinerary, dayIndex, placeId, startMinute, places)
    if (check !== 'ok') return setNotice(t('ui.notice.with_time', { notice: noticeFor(check), time: formatMinute(startMinute) }))
    setDay({ placements: [...day.placements, newPlacement(placeId, startMinute, places)] })
    setNotice('')
    setActive(placeId)
  }
  // 빠진 필수 장소를 가장 이른 빈 자리에 다시 넣는다.
  const restoreRequired = (placeId: string) => {
    const place = places.find((p) => p.id === placeId)
    const slot = place ? findSlot(itinerary, dayIndex, place, guest, places) : null
    if (slot === null) return setNotice(t('ui.notice.no_slot'))
    addPlacement(placeId, slot)
  }
  const update = (placeId: string, span: { startMinute: number; durationMinutes: number }) => {
    const res = pushSpan(itinerary, dayIndex, placeId, span, places)
    if (res.reason !== 'ok') { setNotice(noticeFor(res.reason)); return }
    setDay({ placements: res.itinerary.days[dayIndex].placements })
    setNotice('')
  }
  const reorder = (orderIds: string[]) => {
    const res = reorderDay(itinerary, dayIndex, orderIds, places)
    if (res.reason !== 'ok') { setNotice(t('ui.notice.reorder', { notice: noticeFor(res.reason) })); return }
    setDay({ placements: res.itinerary.days[dayIndex].placements })
    setNotice('')
  }
  const remove = (placeId: string) => {
    setDay({ placements: day.placements.filter((pl) => pl.placeId !== placeId) })
    setActive(null)
    setNotice(must.includes(placeId) ? t('ui.notice.required_removed', { name: nameOf(placeId), points: REQUIRED_MISSING_PENALTY }) : '')
  }
  const openLegPicker = (legKey: string) => {
    if (rental) return setNotice(t(NOTICE_KEY.rental))
    setLegPick(legKey)
    setNotice('')
  }
  // 이동 수단을 바꾼다. 새 이동 시간이 다음 블록이나 비행기 시간과 겹치면 바꾸지 않고 안내한다.
  const chooseMode = (legKey: string, modeId: string) => {
    if (!canSetMode(itinerary, dayIndex, legKey, modeId, places)) return setNotice(t(NOTICE_KEY.mode))
    const leg = legs.find((l) => l.key === legKey)
    if (!leg) return
    if (leg.kind === 'return') setDay({ returnMode: modeId })
    else setDay({ placements: day.placements.map((pl) => (pl.placeId === leg.to!.placeId ? { ...pl, travelMode: modeId } : pl)) })
    setNotice('')
  }
  const goDay = (i: number) => {
    setSelected(i)
    setNotice('')
    setLegPick(null)
    setActive(null)
  }
  const goStep = (i: number) => {
    setStep(i)
    setNotice('')
    setLegPick(null)
    setActive(null)
  }
  // 티켓을 바꿔도 기존 일정은 지우지 않는다. 겹치게 된 배치는 날짜 경고로 알린다.
  const changeTicket = (grade: TicketGrade) => {
    onChange({ ...itinerary, ticket: grade })
    setNotice('')
  }
  const changeRental = (plan: RentalPlan) => {
    const hasDay = itinerary.days.some((d) => d.rental)
    onChange({ ...itinerary, rentalPlan: plan, days: plan === 'day' && !hasDay ? itinerary.days.map((d, k) => ({ ...d, rental: k === dayIndex })) : itinerary.days })
    setNotice('')
  }
  // 당일 대여는 하루만 고른다. 고른 날만 렌터카이다.
  const pickRentalDay = (i: number) => {
    onChange({ ...itinerary, days: itinerary.days.map((d, k) => ({ ...d, rental: k === i })) })
    setNotice('')
  }
  const setStay = (n: number, patch: Partial<Stay>) => {
    onChange({ ...itinerary, stays: itinerary.stays.map((s, i) => (i === n ? { ...s, ...patch } : s)) })
    setNotice('')
  }

  // 숙소 종류를 바꾼다. 1박째를 바꾸면 직접 바꾸지 않은 나머지 박도 같은 숙소가 된다.
  const setLodging = (n: number, l: { typeId: Stay['typeId']; zoneId: Stay['zoneId'] }) => {
    if (n > 0) {
      setManualNights(manualNights.includes(n) ? manualNights : [...manualNights, n])
      return setStay(n, l)
    }
    onChange({ ...itinerary, stays: itinerary.stays.map((s, i) => (i === 0 || !manualNights.includes(i) ? { ...s, ...l } : s)) })
    setNotice('')
  }

  const endName = (e: { id: string; name: string }) => (e.id === start.id || e.id === end.id ? t('ui.planner.lodging_name', { name: e.name }) : e.name)
  const modeButton = (leg: { key: string; mode: string; minutes: number; fromPlace: { id: string; name: string } }) =>
    rental ? (
      <span className="chip-static" title={t('ui.planner.rental_fixed')}>{t('ui.planner.mode_minutes', { mode: modeById(leg.mode).name, minutes: leg.minutes })}</span>
    ) : (
      <button
        type="button"
        className="chip-button mode"
        aria-label={t('ui.planner.mode_aria', { from: endName(leg.fromPlace), mode: modeById(leg.mode).name, minutes: leg.minutes })}
        onClick={() => openLegPicker(leg.key)}
      >
        {t('ui.planner.mode_minutes', { mode: modeById(leg.mode).name, minutes: leg.minutes })}
      </button>
    )

  // 지도에서 장소를 누르면 그날 순서의 맨 뒤에 넣는다. 이미 넣은 장소를 다시 누르면 뺀다. 화면은 지도에 머문다.
  const pickOnMap = (id: string) => {
    const place = places.find((p) => p.id === id)
    if (!place) return
    if (day.placements.some((x) => x.placeId === id)) return remove(id)
    const slot = nextSlot(itinerary, dayIndex, place, places)
    if (slot === null) {
      return setNotice(t('ui.notice.map_no_slot', { name: place.name }))
    }
    addPlacement(id, slot)
  }

  // 일정 확인 단계의 동선이다. 날짜를 고르면 그날만, 전체를 고르면 모든 날을 날짜별 색으로 그린다.
  const reviewDays = routeDay === null ? itinerary.days.map((_d, i) => i) : [routeDay]
  const routes: MapRoute[] = reviewDays.flatMap((i) =>
    dayLegs(itinerary, i, places).map((l) => ({ key: `${i}-${l.key}`, points: routePoints(l.fromPlace, l.toPlace), mode: l.mode, active: false, day: i + 1 })),
  )
  const reviewPlaceIds = new Set(reviewDays.flatMap((i) => itinerary.days[i].placements.map((pl) => pl.placeId)))
  const reviewMarkers = routeDay === null ? [] : sortedPlacements(itinerary.days[routeDay]).map((pl, i) => ({ placeId: pl.placeId, order: i + 1, day: routeDay + 1 }))
  // 순번은 시간표의 시작 시간 순서이다. 시작 시간을 바꾸면 다시 매긴다. 날짜별로 따로 매긴다.
  const mapMarkers = sortedPlacements(day).map((pl, i) => ({ placeId: pl.placeId, order: i + 1, day: dayIndex + 1 }))
  const rentalCount = rentalDays(itinerary)

  const guestPanel = (
      <section className="panel cream guest-panel" aria-label={t('ui.planner.guest_label')}>
        <div className="guest-head">
          <div className="guest-icon" aria-hidden="true">{guest.portraits.length > 0 ? guest.portraits.map((u) => <img key={u} src={u} alt="" />) : guest.icon}</div>
          <div>
            <div className="guest-title">{t('ui.planner.guest_title', { name: guest.name, size: guest.partySize })}</div>
            <div className="guest-sub">{t('ui.planner.guest_sub', { tags: guest.preferredTags.join(', '), level: t(BUDGET_KEY[guest.budgetLevel]), stamina: guest.stamina })}</div>
          </div>
        </div>
        <ul className="tag-stickers" aria-label={t('ui.planner.gauge_tags')}>
          {guest.preferredTags.map((tag) => <li key={tag}><img src={stickerOfTag(tag)} alt="" /><span>{tag}</span></li>)}
        </ul>
        <ul className="must-list" aria-label={t('ui.planner.required_list')}>
          {must.map((id) => {
            const at = itinerary.days.findIndex((d) => d.placements.some((pl) => pl.placeId === id))
            return (
              <li key={id} className={at < 0 ? 'missing' : ''}>
                <span className="must-place"><Pin state={at < 0 ? 'required' : 'done'} /> {shortName(nameOf(id))}</span>
                <span className="must-day">{at < 0 ? t('ui.planner.not_placed') : t('ui.common.day_n', { day: at + 1 })}</span>
              </li>
            )
          })}
        </ul>
        <div className="gauges">
          <Gauge
            label={t('ui.planner.gauge_stamina')}
            value={Math.max(0, Math.round(sta.stay + sta.move + sta.load - sta.outside))}
            max={Math.max(1, Math.round(sta.start))}
            text={t('ui.planner.gauge_stamina_text', { day: dayIndex + 1, used: Math.max(0, Math.round(sta.stay + sta.move + sta.load - sta.outside)), start: Math.round(sta.start) })}
            note={`${t('ui.planner.gauge_stamina_note', { stay: Math.round(sta.stay), move: Math.round(sta.move), load: sta.load, outside: Math.round(sta.outside), end: Math.round(sta.end) })}${dayIndex < itinerary.nights ? t('ui.planner.gauge_stamina_night', { night: Math.round(sta.night), hours: Math.round(sta.restMinutes / 60 * 10) / 10 }) : ''}`}
          />
          <Gauge
            label={t('ui.planner.gauge_budget')}
            value={cost}
            max={budget}
            text={`${formatWon(cost)} / ${formatWon(budget)}`}
            note={t('ui.planner.gauge_budget_note', { places: formatWon(costParts.places), travel: formatWon(costParts.travel), rental: formatWon(costParts.rental), lodging: formatWon(costParts.lodging), early: formatWon(costParts.earlyCheckIn), flight: formatWon(costParts.flight) })}
          />
          <Gauge label={t('ui.planner.gauge_tags')} good value={match.matched} max={match.total} text={`${match.matched} / ${match.total}`} />
        </div>
      </section>
  )

  const legPanel = step === STEP_TABLE && openLeg && (
        <section className="suggest" aria-live="polite">
          <h2 className="sub">{t('ui.common.travel_mode')}</h2>
          <p className="dev-note">
            {t('ui.planner.leg_info', { from: endName(openLeg.fromPlace), to: endName(openLeg.toPlace), fromZone: zoneName(openLeg.fromPlace.zoneId), toZone: zoneName(openLeg.toPlace.zoneId), pieces: pieceCount(openLeg.fromPlace, openLeg.toPlace), slack: openLeg.kind === 'depart' ? openLeg.to!.startMinute - bounds.from : openLeg.kind === 'return' ? bounds.to - endMinute(openLeg.from!) : openLeg.to!.startMinute - endMinute(openLeg.from!) })}
          </p>
          <ul>
            {pickableModes.map((m) => {
              const minutes = legMinutes(openLeg.fromPlace, openLeg.toPlace, m.id)
              const fits = canSetMode(itinerary, dayIndex, openLeg.key, m.id, places)
              return (
                <li key={m.id} className={m.id === openLeg.mode ? 'picked' : ''}>
                  <strong>{m.name}{m.id === openLeg.mode ? t('ui.planner.leg_selected') : ''}</strong>
                  <span>
                    {t('ui.planner.leg_option', { minutes, cost: won(legCost(openLeg.fromPlace, openLeg.toPlace, m.id, guest.partySize)), fatigue: legFatigue(openLeg.fromPlace, openLeg.toPlace, m.id) })}
                    {fits ? '' : t('ui.planner.leg_blocked')}
                  </span>
                  <button type="button" onClick={() => chooseMode(openLeg.key, m.id)}>{t('ui.planner.leg_use')}</button>
                </li>
              )
            })}
          </ul>
          <button type="button" className="ghost" onClick={() => setLegPick(null)}>{t('ui.common.close')}</button>
        </section>
  )

  const pickLodging = (night: number, id: string) => {
    const l = fixedLodgings.find((x) => x.id === id)
    if (l) setLodging(night, { typeId: l.typeId, zoneId: l.zoneId })
  }
  const lodgeSelect = (night: number) => (
    <select aria-label={t('ui.planner.night_lodging', { night: night + 1 })} value={lodgingId(itinerary.stays[night].typeId, itinerary.stays[night].zoneId)} onChange={(e) => pickLodging(night, e.target.value)}>
      {(['downtown', 'outskirts'] as const).map((area) => (
        <optgroup key={area} label={AREA_LABEL[area]}>
          {fixedLodgings.filter((l) => l.area === area).map((l) => <option key={l.id} value={l.id}>{t('ui.planner.lodging_option', { icon: l.icon, name: l.name, cost: formatWon(nightCost(l)) })}</option>)}
        </optgroup>
      ))}
    </select>
  )
  const timeOptions = (min: number, max: number) => {
    const out: number[] = []
    for (let m = min; m <= max; m += 30) out.push(m)
    return out
  }
  // 그날의 숙소. 아침에 나서는 전날 밤 숙소의 체크아웃과 그날 밤 숙소의 종류와 체크인을 고른다.
  const nightStay = dayIndex < itinerary.nights ? itinerary.stays[dayIndex] : null
  const nightLodging = dayIndex < itinerary.nights ? stayLodging(itinerary, dayIndex) : null
  const morningStay = dayIndex > 0 ? itinerary.stays[dayIndex - 1] : null
  const morningLodging = dayIndex > 0 ? stayLodging(itinerary, dayIndex - 1) : null
  const earlyAt = checkInMinuteOf(itinerary, dayIndex)
  const earlyFee = earlyCheckInFee(itinerary, dayIndex)
  // 새 숙소에 들어가는 날에는 표 맨 위에 체크인 행이 있다. 첫날은 항상 있다.
  const checkInRow = nightLodging && earlyAt !== null ? { name: nightLodging.name, time: earlyAt, early: earlyAt < CHECK_IN_MINUTE } : null
  const modeOptions = pickableModes.map((m) => ({ id: m.id, name: m.name }))
  const lodgingPanel = (
    <section className="panel cream step-panel" aria-label={t('ui.planner.lodging_select')}>
      <h2 className="sub">{t('ui.planner.day_lodging', { day: dayIndex + 1 })}</h2>
      {morningStay && morningLodging && (
        <div className="stay-row">
          <span className="field-title">{t('ui.planner.morning_lodging', { name: morningLodging.name })}</span>
          <label>
            {t('ui.planner.checkout')}{' '}
            <select aria-label={t('ui.planner.checkout_time')} value={morningStay.checkOut} onChange={(e) => setStay(dayIndex - 1, { checkOut: Number(e.target.value) })}>
              {timeOptions(CHECK_OUT.min, CHECK_OUT.max).map((m) => <option key={m} value={m}>{clock(m)}</option>)}
            </select>
          </label>
          <span className="field-note">{t('ui.planner.checkout_note')}</span>
        </div>
      )}
      {nightStay && nightLodging ? (
        <div className="stay-row">
          <label>
            <span className="field-title">{t('ui.planner.night_lodging_title')}</span>{' '}
            <select aria-label={t('ui.planner.day_night_lodging', { day: dayIndex + 1 })} value={lodgingId(nightStay.typeId, nightStay.zoneId)} onChange={(e) => {
              const l = fixedLodgings.find((x) => x.id === e.target.value)
              if (l) setLodging(dayIndex, { typeId: l.typeId, zoneId: l.zoneId })
            }}>
              {(['downtown', 'outskirts'] as const).map((area) => (
                <optgroup key={area} label={AREA_LABEL[area]}>
                  {fixedLodgings.filter((l) => l.area === area).map((l) => <option key={l.id} value={l.id}>{t('ui.planner.lodging_option', { icon: l.icon, name: l.name, cost: formatWon(nightCost(l)) })}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="early-check">
            <input
              type="checkbox"
              aria-label={t('ui.planner.day_checkin_time', { day: dayIndex + 1 })}
              checked={nightStay.checkIn < CHECK_IN_MINUTE}
              disabled={earlyAt === null}
              onChange={(e) => setStay(dayIndex, { checkIn: e.target.checked ? CHECK_IN_MINUTE - EARLY_CHECK_IN_ADVANCE : CHECK_IN_MINUTE })}
            />{' '}
            {t('ui.planner.early_checkin', { time: clock(CHECK_IN_MINUTE - EARLY_CHECK_IN_ADVANCE) })}
          </label>
          <span className="field-note">
            {t('ui.planner.checkin_open', { time: clock(CHECK_IN_MINUTE) })} {earlyAt === null ? t('ui.planner.checkin_none') : t('ui.planner.checkin_at', { time: clock(earlyAt) })}
            {earlyFee > 0 ? ` ${t('ui.planner.early_fee', { fee: formatWon(earlyFee) })}` : ` ${t('ui.planner.early_fee_none', { fee: formatWon(nightLodging.earlyCheckInFee) })}`}
            {' '}{t('ui.planner.rest_per_hour', { rest: nightLodging.restPerHour, area: AREA_LABEL[nightLodging.area] })}
          </span>
        </div>
      ) : (
        <p className="field-note">{t('ui.planner.last_day_note', { lead: DEPARTURE_LEAD_MINUTES })}</p>
      )}
      <p className="field-note">{t('ui.planner.luggage_note')}</p>
      <p className="field-note">{t('ui.planner.lodging_total_note', { nights: itinerary.nights, total: formatWon(lodgingCost(itinerary)), early: formatWon(costParts.earlyCheckIn) })}</p>
    </section>
  )

  const rentalPanel = (
    <section className="panel cream step-panel" aria-label={t('ui.planner.rental')}>
      <fieldset className="field-block">
        <legend className="field-title">{t('ui.planner.rental_legend', { cost: formatWon(RENTAL_DAY_COST) })}</legend>
        <div className="seg" role="radiogroup" aria-label={t('ui.planner.rental')}>
          {(['none', 'all', 'day'] as RentalPlan[]).map((plan) => (
            <button key={plan} type="button" role="radio" aria-checked={itinerary.rentalPlan === plan} className={itinerary.rentalPlan === plan ? 'on' : ''} onClick={() => changeRental(plan)}>{t(RENTAL_KEY[plan])}</button>
          ))}
        </div>
        {itinerary.rentalPlan === 'day' && (
          <div className="rental-days" role="radiogroup" aria-label={t('ui.planner.rental_pick_day')}>
            {itinerary.days.map((d, i) => (
              <label key={i} className={d.rental ? 'on' : ''}>
                <input type="radio" name="rental-day" checked={!!d.rental} onChange={() => pickRentalDay(i)} /> {t('ui.common.day_n', { day: i + 1 })}
              </label>
            ))}
          </div>
        )}
        <span className="field-note">
          {t('ui.planner.rental_note')}
          {' '}{t('ui.planner.rental_now', { days: rentalCount, cost: formatWon(costParts.rental) })}
        </span>
      </fieldset>
    </section>
  )


  const stepBar = (
    <nav className="stepbar" aria-label={t('ui.planner.stepbar_label')}>
      {STEP_KEYS.map((key, i) => (
        <button key={key} type="button" className={`step ${i === step ? 'current' : ''} ${i < step ? 'done' : ''}`} aria-current={i === step ? 'step' : undefined} aria-label={t(key)} onClick={() => goStep(i)}>
          <span className="step-no">{i < step ? '✔' : i + 1}</span>
        </button>
      ))}
    </nav>
  )

  // 장소 선택 단계에서는 다음 버튼이 다음 날로 넘어간다. 마지막 날에서 누르면 일자별 장소 배치로 간다.
  const lastPlaceDay = dayIndex >= itinerary.days.length - 1
  const goNext = () => {
    if (step === STEP_PLACES && !lastPlaceDay) return goDay(dayIndex + 1)
    goStep(step + 1)
  }
  const goPrev = () => {
    if (step === STEP_PLACES && dayIndex > 0) return goDay(dayIndex - 1)
    goStep(step - 1)
  }
  // 주요 버튼은 화면 아래에 하나만 둔다. 마지막 단계에서만 일정 설계를 마친다. 이전 단계는 위쪽 작은 버튼이다.
  const ctaLabel = step === STEP_REVIEW ? t('ui.planner.confirm') : t(step === STEP_PLACES && !lastPlaceDay ? 'ui.planner.next_day' : 'ui.planner.next_step')
  const ctaAction = step === STEP_REVIEW ? onConfirm : goNext

  const dayTabs = (withAll: boolean) => (
    <div className="substep" aria-label={t('ui.planner.day_tabs')}>
      <div className="tabs">
        {withAll && (
          <button type="button" className={routeDay === null ? 'active' : ''} aria-pressed={routeDay === null} onClick={() => setRouteDay(null)}>{t('ui.planner.route_all')}</button>
        )}
        {itinerary.days.map((_d, i) => {
          const warn = dayWarnings(itinerary, i, guest, places).length > 0
          const on = withAll ? routeDay === i : i === dayIndex
          return (
            <button key={i} type="button" className={`${on ? 'active' : ''} ${warn ? 'warn' : ''}`} aria-pressed={on} onClick={() => { if (withAll) setRouteDay(i); else goDay(i) }}>
              {t('ui.common.day_n', { day: i + 1 })}{isRentalDay(itinerary, i) ? ' 🚗' : ''}{warn ? t('ui.planner.tab_warn') : ''}
            </button>
          )
        })}
      </div>
    </div>
  )

  // 1단계. 비행기 티켓. 티켓이 첫날 도착 시각과 마지막날 출발 시각을 정한다.
  const flightStep = (
    <section className="panel cream step-panel" aria-label={t('ui.planner.step_flight')}>
      <div className="ticket-list">
        {tickets.map((tk) => (
          <TicketCard key={tk.grade} ticket={tk} size={guest.partySize} selected={tk.grade === itinerary.ticket} onPick={() => changeTicket(tk.grade)} />
        ))}
      </div>
      <p className="field-note">{t('ui.planner.ticket_note', { arrival: clock(ticket.arrivalMinute), departure: clock(ticket.departureMinute), price: formatWon(ticket.pricePerPerson), size: guest.partySize, total: formatWon(flightCost(itinerary, guest)) })}</p>
    </section>
  )

  // 2단계. 숙소만 지도에 보인다. 박마다 버튼으로 고른다.
  const lodgingStepView = (
    <div className="planner-full">
      <section className="panel cream step-panel" aria-label={t('ui.planner.lodging_select')}>
        <h2 className="sub">{t('ui.planner.lodging_select')}</h2>
        <p className="field-note">{t('ui.planner.lodging_fixed_note')}</p>
        <div className="night-buttons" role="group" aria-label={t('ui.planner.lodging_select')}>
          {itinerary.stays.map((_s, n) => (
            <button key={n} type="button" className={`ghost small ${n === lodgeNight ? 'on' : ''}`} aria-pressed={n === lodgeNight} onClick={() => setLodgeNight(n)}>
              {t('ui.planner.night_n', { night: n + 1 })} {stayLodging(itinerary, n).name}
            </button>
          ))}
        </div>
        {itinerary.stays.map((_s, n) => (n === lodgeNight ? <div key={n} className="stay-row picked">{lodgeSelect(n)}</div> : null))}
        <p className="field-note">{t('ui.planner.lodging_step_note', { night: lodgeNight + 1, nights: itinerary.nights, total: formatWon(lodgingCost(itinerary)) })}</p>
      </section>
      <div className="panel dark map-panel">
        <h2 className="sub">{t('ui.planner.map_lodging_title', { night: lodgeNight + 1 })}</h2>
        <PuzzleMap
          variant="lodging"
          places={places}
          focusId={null}
          markers={[]}
          requiredIds={[]}
          routes={[]}
          homes={null}
          stayMarks={itinerary.stays.map((s, n) => ({ night: n + 1, lodgingId: lodgingId(s.typeId, s.zoneId), selected: n === lodgeNight }))}
          onLodgingClick={(id) => pickLodging(lodgeNight, id)}
        />
        <p className="map-legend">{t('ui.planner.map_lodging_legend', { night: lodgeNight + 1 })}</p>
      </div>
    </div>
  )

  // 3단계. 날짜별로 장소를 고른다. 숙소는 앞 단계에서 고른 그대로 고정이다.
  const placesStep = (
    <div className="planner-full">
      {dayTabs(false)}
      <section className="panel cream step-panel" aria-label={t('ui.planner.required_list')}>
        <h2 className="sub">{t('ui.planner.places_title', { day: dayIndex + 1 })}</h2>
        <p className="map-hint">{t('ui.planner.map_hint')}</p>
        <div className="required-row">
          {must.map((id) => {
            const at = itinerary.days.findIndex((d) => d.placements.some((pl) => pl.placeId === id))
            return (
              <button key={id} type="button" className={`required-chip ${at < 0 ? 'missing' : 'placed'}`} onClick={() => pickOnMap(id)}>
                <Pin state={at < 0 ? 'required' : 'done'} /> {shortName(nameOf(id))} <em>{at < 0 ? t('ui.planner.not_placed') : t('ui.common.day_n', { day: at + 1 })}</em>
              </button>
            )
          })}
        </div>
        <p className="field-note">{sortedPlacements(day).map((pl) => shortName(nameOf(pl.placeId))).join(' > ') || t('ui.planner.no_places')}</p>
        {notice && <p className="warn notice" role="alert">{notice}</p>}
      </section>
      <div className="panel dark map-panel">
        <PuzzleMap
          variant="places"
          places={places}
          focusId={focusId}
          markers={mapMarkers}
          requiredIds={must}
          routes={[]}
          homes={null}
          onPlaceClick={pickOnMap}
        />
        <p className="map-legend">{t('ui.planner.map_legend')} {focusId ? t('ui.planner.map_focus', { name: nameOf(focusId) }) : t('ui.planner.map_focus_none')}</p>
      </div>
    </div>
  )

  // 4단계. 날짜별 표이다. 카드를 0.5초 이상 누르면 옮길 수 있다.
  const tableStep = (
    <div className="planner-full">
      {dayTabs(false)}
      {rentalPanel}
      {lodgingPanel}
      <div className="panel dark table-panel">
        <h2 className="sub">{t('ui.planner.table_title', { day: dayIndex + 1 })}</h2>
        <p className="map-hint">{t('ui.planner.table_hint')}</p>
        <DayTable
          key={dayIndex}
          placements={day.placements}
          places={places}
          legs={legs}
          bounds={bounds}
          requiredIds={must}
          activeId={active}
          modeButton={modeButton}
          modeOptions={modeOptions}
          modeFixed={rental}
          onMode={chooseMode}
          checkIn={checkInRow}
          onSelect={(id) => { setActive(id); if (id) { setLegPick(null); setNotice('') } }}
          onSpan={update}
          onReorder={reorder}
        />
        {notice && <p className="warn notice" role="alert">{notice}</p>}
        {returnLeg && range && (
          <p className="day-line">{t('ui.planner.home_arrive', { time: clock(range.end) })} {modeButton(returnLeg)}</p>
        )}
        <p className="day-line">
          {range
            ? t('ui.planner.day_line', { day: dayIndex + 1, start: formatMinute(range.start), end: formatMinute(range.end), stay: stayMinutes(day), travel: travelMinutes(itinerary, dayIndex, places) })
            : t('ui.planner.day_line_empty', { day: dayIndex + 1 })}
          {' '}{t('ui.planner.day_lodgings', { morning: start.name, night: end.name })}{rental ? t('ui.planner.day_rental') : ''}
          {day.placements.length > 0 && ` ${t('ui.planner.day_score', { bonus: dayBonus(day, places), penalty: dayPenalty(day, places) + luggagePenalty(itinerary, dayIndex) })}`}
        </p>
        {missing.length > 0 && (
          <div className="warn" role="status">
            {t('ui.planner.missing')}{' '}
            {missing.map((id) => (
              <button key={id} type="button" className="ghost small" onClick={() => restoreRequired(id)}>{t('ui.planner.restore', { name: nameOf(id) })}</button>
            ))}
          </div>
        )}
        {warnings.filter((w) => !w.includes('꼭 가고 싶은')).map((w) => <p key={w} className="warn">{w}</p>)}
        {isOverBudget(itinerary, guest, places) && <p className="warn">{t('ui.planner.over_budget')}</p>}
      </div>
    </div>
  )

  // 5단계. 날짜별 이동 동선을 지도에서 확인한다.
  const reviewStep = (
    <div className="planner-full">
      <div className="confirm-stamp" data-ready={missing.length === 0 && !isOverBudget(itinerary, guest, places) ? 'true' : 'false'}>
        <img src={stamps.tour} alt="" />
        <p>{missing.length === 0 && !isOverBudget(itinerary, guest, places) ? t('ui.planner.confirm_ready') : t('ui.planner.confirm_warn')}</p>
      </div>
      {dayTabs(true)}
      <div className="panel dark map-panel">
        <h2 className="sub">{routeDay === null ? t('ui.planner.review_all') : t('ui.planner.map_route_title', { day: routeDay + 1 })}</h2>
        <PuzzleMap
          variant="route"
          places={places.filter((p) => reviewPlaceIds.has(p.id))}
          focusId={null}
          markers={reviewMarkers}
          requiredIds={must}
          routes={routes}
          homes={routeDay === null ? null : { start: homeStart(itinerary, routeDay), end: homeEnd(itinerary, routeDay) }}
          stayMarks={itinerary.stays.map((s, n) => ({ night: n + 1, lodgingId: lodgingId(s.typeId, s.zoneId), selected: routeDay !== null && n === routeDay }))}
        />
        <ul className="route-legend" aria-label={t('ui.planner.review_all')}>
          {itinerary.days.map((d, i) => (
            <li key={i} className={`day-${i + 1}`}>
              <strong>{t('ui.common.day_n', { day: i + 1 })}</strong> {sortedPlacements(d).map((pl) => shortName(nameOf(pl.placeId))).join(' > ') || t('ui.planner.no_places')}
            </li>
          ))}
        </ul>
        {missing.length > 0 && <p className="warn">{t('ui.planner.missing')} {missing.map((id) => shortName(nameOf(id))).join(', ')}</p>}
        {isOverBudget(itinerary, guest, places) && <p className="warn">{t('ui.planner.over_budget')}</p>}
      </div>
    </div>
  )

  return (
    <main className="desk-screen planner-desk">
      <Hud
        dayLabel={t('ui.hud.day_value', { day: dayIndex + 1, total: itinerary.days.length })}
        budget={budget - cost}
        budgetLimit={budget}
        stamina={sta.end}
      />
      <div className="planner-head">
        <img className="step-stamp" src={STEP_STAMP[step]} alt="" />
        <div className="step-title">
          <h1>{t(STEP_KEYS[step])}</h1>
          <p>{t(STEP_DESC[step])}</p>
        </div>
        {step > 0 && <button type="button" className="ghost small" onClick={goPrev}>{t('ui.planner.prev_step')}</button>}
      </div>
      {stepBar}
      <div className="desk-scroll planner-body" aria-label={t('ui.planner.main_label')}>
        <details className="guest-fold">
          <summary><img src={stickers.bag} alt="" /> {t('ui.planner.guest_fold')}</summary>
          {guestPanel}
          <p className="field-note">{t('ui.planner.total_penalty', { bonus: totalBonus(itinerary, places), penalty: penaltyTotal })}{requiredPenalty(itinerary, guest) > 0 ? t('ui.planner.total_penalty_required') : ''}</p>
        </details>
        {legPanel}
        {step === STEP_FLIGHT && flightStep}
        {step === STEP_LODGING && lodgingStepView}
        {step === STEP_PLACES && placesStep}
        {step === STEP_TABLE && tableStep}
        {step === STEP_REVIEW && reviewStep}
        {TEST_TOOLS && step >= STEP_PLACES && <button type="button" className="ghost" title={t('ui.planner.autofill_title')} onClick={() => { onChange(autoFill(itinerary, guest, places)); setNotice('') }}>{t('ui.planner.autofill')}</button>}
      </div>
      <Cta onClick={ctaAction}>{ctaLabel}</Cta>
    </main>
  )
}
