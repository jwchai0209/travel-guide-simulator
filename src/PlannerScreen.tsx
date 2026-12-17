import { useCallback, useRef, useState } from 'react'
import ClockTable from './ClockTable'
import Gauge from './Gauge'
import PlaceArt from './PlaceArt'
import PuzzleMap from './PuzzleMap'
import type { MapRoute } from './PuzzleMap'
import SuggestTooltip from './SuggestTooltip'
import { tickets } from './data/flights'
import { AREA_LABEL, CHECK_IN, CHECK_IN_MINUTE, CHECK_OUT, DEPARTURE_LEAD_MINUTES, fixedLodgings, lodgingId, nightCost } from './data/lodgings'
import { pieceCount, routePoints } from './data/puzzleMap'
import { modeById, pickableModes, RENTAL_DAY_COST } from './data/transport'
import { zoneName, zoneTone } from './data/zones'
import {
  autoFill, checkInMinuteOf, earlyCheckInFee, REQUIRED_MISSING_PENALTY, budgetTotal, canSetMode, checkPlacement, dayBounds, dayLegs, dayPenalty, dayRange, dayWarnings,
  endMinute, slotCount, findSlot, pushSpan, dayBonus, totalBonus, IN_BEST_HOURS_BONUS, isInBestHours, OUT_OF_HOURS_PENALTY, nextSlot, flightCost, formatMinute, formatWon, homeEnd, homeStart, isOverBudget, isRentalDay, itineraryCostParts, lodgingCost, missingRequired, newPlacement,
  recommendFor, rentalDays, requiredIds, requiredPenalty, sortedPlacements, staminaTimeline, stayLodging, stayMinutes, tagMatch, ticketOf, totalPenalty,
  travelMinutes,
} from './game/itinerary'
import { legCost, legFatigue, legMinutes } from './game/travel'
import type { Itinerary, PlaceCheck, RentalPlan, Stay } from './game/itinerary'
import type { BudgetLevel, City, Guest, Place, TicketGrade } from './data/types'
import { t } from './strings'

const BUDGET_KEY: Record<BudgetLevel, string> = { low: 'ui.budget.low', medium: 'ui.budget.medium', high: 'ui.budget.high' }
const STEP_KEYS = ['ui.planner.step_lodging', 'ui.planner.step_map', 'ui.planner.step_table'] as const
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
  city: City
  places: Place[]
  itinerary: Itinerary
  onChange: (it: Itinerary) => void
  onConfirm: () => void
}

export default function PlannerScreen({ guest, city, places, itinerary, onChange, onConfirm }: Props) {
  const [step, setStep] = useState(0)
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const [suggest, setSuggest] = useState<{ minute: number; x: number; y: number } | null>(null)
  const [legPick, setLegPick] = useState<string | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const [tipFocus, setTipFocus] = useState<string | null>(null)
  const [lodgeNight, setLodgeNight] = useState(0)
  // 2박째 이후에 직접 숙소를 바꾼 박이다. 1박째 변경이 이 박들에는 번지지 않는다.
  const [manualNights, setManualNights] = useState<number[]>([])
  const svgRef = useRef<SVGSVGElement>(null)

  const view = step === 1 ? 'map' : 'table'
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
  const lastDay = dayIndex === itinerary.days.length - 1
  const activePlacement = day.placements.find((pl) => pl.placeId === active) ?? null
  const activePlace = places.find((p) => p.id === activePlacement?.placeId) ?? null
  const focusId = activePlace?.id ?? tipFocus
  const nameOf = (id: string) => places.find((p) => p.id === id)?.name ?? id

  // 비행기 시간에 걸려 배치할 수 없을 때 보이는 안내. 날짜에 맞는 기준 시각을 알려 준다.
  const flightNotice =
    dayIndex === 0
      ? t('ui.notice.flight_arrival', { arrival: clock(ticket.arrivalMinute), minutes: bounds.transferMinutes ?? 0, from: formatMinute(bounds.from) })
      : t('ui.notice.flight_departure', { departure: clock(ticket.departureMinute), lead: DEPARTURE_LEAD_MINUTES, minutes: bounds.transferMinutes ?? 0, to: formatMinute(bounds.to) })
  const noticeFor = (reason: Exclude<PlaceCheck, 'ok'>) => (reason === 'flight' ? flightNotice : t(NOTICE_KEY[reason]))

  const addPlacement = (placeId: string, startMinute: number, mode?: string) => {
    const check = checkPlacement(itinerary, dayIndex, placeId, startMinute, places, mode)
    if (check !== 'ok') return setNotice(t('ui.notice.with_time', { notice: noticeFor(check), time: formatMinute(startMinute) }))
    setDay({ placements: [...day.placements, { ...newPlacement(placeId, startMinute, places), ...(mode ? { travelMode: mode } : {}) }] })
    setNotice('')
    setSuggest(null)
    setTipFocus(null)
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
  const remove = (placeId: string) => {
    setDay({ placements: day.placements.filter((pl) => pl.placeId !== placeId) })
    setActive(null)
    setNotice(must.includes(placeId) ? t('ui.notice.required_removed', { name: nameOf(placeId), points: REQUIRED_MISSING_PENALTY }) : '')
  }
  const reject = (reason: PlaceCheck) => {
    if (reason !== 'ok') setNotice(noticeFor(reason))
  }
  const openLegPicker = (legKey: string) => {
    setSuggest(null)
    if (rental) return setNotice(t(NOTICE_KEY.rental))
    setLegPick(legKey)
    setNotice('')
  }
  // 빈 구간을 누르면 그 시각에 맞는 추천 툴팁을 연다. 비행기 블록 위를 누르면 안내만 보인다.
  const openSuggest = (minute: number, x: number, y: number) => {
    if (minute < bounds.from || minute >= bounds.to) return setNotice(flightNotice)
    setSuggest({ minute, x, y })
    setLegPick(null)
    setNotice('')
  }
  const closeSuggest = useCallback(() => {
    setSuggest(null)
    setTipFocus(null)
  }, [])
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
    setSuggest(null)
    setLegPick(null)
    setActive(null)
    setTipFocus(null)
  }
  const goStep = (i: number) => {
    setStep(i)
    setNotice('')
    setSuggest(null)
    setLegPick(null)
    setActive(null)
    setTipFocus(null)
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

  const suggestions = suggest ? recommendFor(itinerary, dayIndex, suggest.minute, guest, places) : []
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
      setTipFocus(id)
      return setNotice(t('ui.notice.map_no_slot', { name: place.name }))
    }
    addPlacement(id, slot)
  }

  const routes: MapRoute[] = legs.map((l) => ({ key: l.key, points: routePoints(l.fromPlace, l.toPlace), mode: l.mode, active: l.key === legPick }))
  // 순번은 시간표의 시작 시간 순서이다. 시작 시간을 바꾸면 다시 매긴다. 날짜별로 따로 매긴다.
  const mapMarkers = sortedPlacements(day).map((pl, i) => ({ placeId: pl.placeId, order: i + 1, day: dayIndex + 1 }))
  const rentalCount = rentalDays(itinerary)

  const guestPanel = (
      <section className="panel cream guest-panel" aria-label={t('ui.planner.guest_label')}>
        <div className="guest-head">
          <div className="guest-icon" aria-hidden="true">{guest.portraits[0] ? <img src={guest.portraits[0]} alt="" /> : guest.icon}</div>
          <div>
            <div className="guest-title">{t('ui.planner.guest_title', { name: guest.name, size: guest.partySize })}</div>
            <div className="guest-sub">{t('ui.planner.guest_sub', { tags: guest.preferredTags.join(', '), level: t(BUDGET_KEY[guest.budgetLevel]), stamina: guest.stamina })}</div>
          </div>
        </div>
        <ul className="must-list" aria-label={t('ui.planner.required_list')}>
          {must.map((id) => {
            const at = itinerary.days.findIndex((d) => d.placements.some((pl) => pl.placeId === id))
            return (
              <li key={id} className={at < 0 ? 'missing' : ''}>
                <span className="must-place"><span className="star">★</span> {shortName(nameOf(id))}</span>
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

  const legPanel = step === 2 && openLeg && (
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

  const stepBar = (
    <nav className="stepbar" aria-label={t('ui.planner.stepbar_label')}>
      {STEP_KEYS.map((key, i) => (
        <button key={key} type="button" className={`step ${i === step ? 'current' : ''} ${i < step ? 'done' : ''}`} aria-current={i === step ? 'step' : undefined} onClick={() => goStep(i)}>
          <span className="step-no">{i + 1}</span> {t(key)}
        </button>
      ))}
    </nav>
  )

  // 일정 단계에서는 하루씩 설정하고 다음 날로 넘어간다. 마지막 날에서만 일정을 확정한다.
  const stepNav = (
    <div className="step-nav">
      {step === 0 && <button type="button" className="cta" onClick={() => goStep(1)}>{t('ui.planner.next_step')}</button>}
      {step >= 1 && (
        <>
          {TEST_TOOLS && <button type="button" className="ghost" title={t('ui.planner.autofill_title')} onClick={() => { onChange(autoFill(itinerary, guest, places)); setNotice('') }}>{t('ui.planner.autofill')}</button>}
          {dayIndex === 0 ? <button type="button" className="ghost" onClick={() => goStep(step - 1)}>{t('ui.planner.prev_step')}</button> : <button type="button" className="ghost" onClick={() => goDay(dayIndex - 1)}>{t('ui.planner.prev_day', { day: dayIndex })}</button>}
          {!lastDay && <button type="button" className="cta" onClick={() => goDay(dayIndex + 1)}>{t('ui.planner.day_done', { day: dayIndex + 1, next: dayIndex + 2 })}</button>}
          {lastDay && step === 1 && <button type="button" className="cta" onClick={() => { goStep(2); setSelected(0) }}>{t('ui.planner.to_table')}</button>}
          {lastDay && step === 2 && <button type="button" className="cta" onClick={onConfirm}>{t('ui.planner.confirm')}</button>}
        </>
      )}
    </div>
  )

  const nightsStep = (
    <section className="panel cream step-panel" aria-label={t('ui.planner.step_lodging')}>
      <h2 className="sub">{t('ui.planner.nights_title')}</h2>
      <p className="field-note">{t('ui.planner.nights_note')}</p>
      <label className="field-block">
        <span className="field-title">{t('ui.planner.ticket')}</span>
        <select aria-label={t('ui.planner.ticket')} value={itinerary.ticket} onChange={(e) => changeTicket(e.target.value as TicketGrade)}>
          {tickets.map((tk) => (
            <option key={tk.grade} value={tk.grade}>{tk.name}</option>
          ))}
        </select>
        <span className="field-note">{t('ui.planner.ticket_note', { arrival: clock(ticket.arrivalMinute), departure: clock(ticket.departureMinute), price: formatWon(ticket.pricePerPerson), size: guest.partySize, total: formatWon(flightCost(itinerary, guest)) })}</span>
      </label>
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
  const lodgingStep = (
    <section className="panel cream step-panel" aria-label={t('ui.planner.lodging_select')}>
      <h2 className="sub">{t('ui.planner.lodging_select')}</h2>
      {itinerary.stays.map((_s, n) => (
        <div key={n} className={`stay-row ${n === lodgeNight ? 'picked' : ''}`}>
          <button type="button" className={`ghost small ${n === lodgeNight ? 'on' : ''}`} aria-pressed={n === lodgeNight} onClick={() => setLodgeNight(n)}>{t('ui.planner.night_n', { night: n + 1 })}</button>
          {lodgeSelect(n)}
        </div>
      ))}
      <p className="field-note">{t('ui.planner.lodging_step_note', { night: lodgeNight + 1, nights: itinerary.nights, total: formatWon(lodgingCost(itinerary)) })}</p>
    </section>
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
          <label>
            {t('ui.planner.checkin')}{' '}
            <select aria-label={t('ui.planner.day_checkin_time', { day: dayIndex + 1 })} value={nightStay.checkIn} disabled={earlyAt === null} onChange={(e) => setStay(dayIndex, { checkIn: Number(e.target.value) })}>
              {timeOptions(CHECK_IN.min, CHECK_IN.max).map((m) => <option key={m} value={m}>{clock(m)}</option>)}
            </select>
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

  const daysStep = (
    <div className={`day-step stacked view-${view}`}>
      <div className="substep" aria-label={t('ui.planner.day_tabs')}>
        <div className="tabs">
          {itinerary.days.map((_d, i) => {
            const warn = dayWarnings(itinerary, i, guest, places).length > 0
            return (
              <button key={i} type="button" className={`${i === dayIndex ? 'active' : ''} ${warn ? 'warn' : ''}`} aria-pressed={i === dayIndex} onClick={() => goDay(i)}>
                {t('ui.common.day_n', { day: i + 1 })}{isRentalDay(itinerary, i) ? ' 🚗' : ''}{warn ? t('ui.planner.tab_warn') : ''}
              </button>
            )
          })}
        </div>
      </div>
      {view === 'map' && (
        <>
          {rentalPanel}
          {lodgingPanel}
          {notice && <p className="warn notice" role="alert">{notice}</p>}
        </>
      )}
      <div className="day-main">
      <div className="panel dark clock-panel">
        <div className="tabs-row">
          <button type="button" className="help-button" aria-expanded={help} aria-controls="planner-help" onClick={() => setHelp(!help)}>
            {t('ui.planner.help')}
          </button>
        </div>
        {help && (
          <div id="planner-help" className="help">
            <p>{t('ui.planner.help_1')}</p>
            <p>{t('ui.planner.help_2', { points: REQUIRED_MISSING_PENALTY })}</p>
            <p>{t('ui.planner.help_3')}</p>
          </div>
        )}

        <ClockTable
          key={dayIndex}
          itinerary={itinerary}
          dayIndex={dayIndex}
          places={places}
          svgRef={svgRef}
          dayLabel={t('ui.common.day_n', { day: dayIndex + 1 })}
          penalty={dayPenalty(day, places)}
          bonus={dayBonus(day, places)}
          marker={suggest?.minute ?? null}
          activeId={active}
          requiredIds={must}
          onActivate={(id) => { setActive(id); if (id) { setSuggest(null); setLegPick(null); setNotice('') } }}
          onEmptyClick={openSuggest}
          onLegClick={openLegPicker}
          onUpdate={update}
          onInvalid={reject}
        />
        {notice && <p className="warn notice" role="alert">{notice}</p>}

        <ul className="slot-list" aria-label={t('ui.planner.slot_list', { day: dayIndex + 1 })}>
          {sortedPlacements(day).map((pl) => {
            const p = places.find((x) => x.id === pl.placeId)
            if (!p) return null
            const fit = isInBestHours(pl, places)
            return (
              <li key={pl.placeId}>
                <strong>{shortName(p.name)}</strong>
                <span>{t('ui.planner.slot_line', { start: clock(pl.startMinute), end: clock(endMinute(pl)), slots: slotCount(pl.durationMinutes), min: slotCount(p.stayMinutes), max: slotCount(p.maxStayMinutes), bestStart: pad(p.bestStartHour), bestEnd: pad(p.bestEndHour) })}</span>
                <span className={fit ? 'fit' : 'unfit'}>{fit ? t('ui.planner.fit', { points: IN_BEST_HOURS_BONUS }) : t('ui.planner.unfit', { points: OUT_OF_HOURS_PENALTY })}</span>
              </li>
            )
          })}
          {day.placements.length > 0 && <li><strong>{t('ui.planner.slot_list', { day: dayIndex + 1 })}</strong><span className={dayBonus(day, places) - dayPenalty(day, places) >= 0 ? 'fit' : 'unfit'}>{t('ui.planner.day_score', { bonus: dayBonus(day, places), penalty: dayPenalty(day, places) })}</span></li>}
        </ul>

        {activePlacement && activePlace && (
          <section className={`active-card tone-${zoneTone(activePlace.zoneId)}`} aria-label={t('ui.planner.active_label')}>
            <span className="tip-art" aria-hidden="true"><PlaceArt place={activePlace} playing /></span>
            <div className="active-info">
              <strong>{must.includes(activePlace.id) && <span className="star">★ </span>}{activePlace.name}</strong>
              <span>{t('ui.planner.active_info', { start: formatMinute(activePlacement.startMinute), end: formatMinute(endMinute(activePlacement)) })}</span>
              {must.includes(activePlace.id) && <span className="warn-inline">{t('ui.planner.active_required', { points: REQUIRED_MISSING_PENALTY })}</span>}
            </div>
            <div className="active-actions">
              <button type="button" className="danger" onClick={() => remove(activePlace.id)}>{t('ui.planner.delete')}</button>
              <button type="button" className="ghost" onClick={() => setActive(null)}>{t('ui.planner.deselect')}</button>
            </div>
          </section>
        )}

        <ol className="plan chips" aria-label={t('ui.planner.summary_label', { day: dayIndex + 1 })}>
          {day.placements.length === 0 && <li className="chip-empty">{t('ui.planner.no_places')}</li>}
          {sortedPlacements(day).map((pl) => {
            const p = places.find((x) => x.id === pl.placeId)
            const leg = legs.find((l) => l.to?.placeId === pl.placeId)
            return p && (
              <li key={pl.placeId} className={`chip tone-${zoneTone(p.zoneId)} ${pl.placeId === active ? 'active' : ''}`} title={t('ui.planner.chip_title', { name: p.name, start: formatMinute(pl.startMinute), end: formatMinute(endMinute(pl)) })}>
                <button type="button" className="chip-button chip-main" aria-pressed={pl.placeId === active} aria-label={t('ui.planner.chip_activate', { name: p.name })} onClick={() => setActive(pl.placeId === active ? null : pl.placeId)}>
                  {must.includes(p.id) && '★ '}{shortName(p.name)} {clock(pl.startMinute)}
                </button>
                {leg && modeButton(leg)}
              </li>
            )
          })}
          {range && returnLeg && (
            <li className="chip home" title={t('ui.planner.home_arrive', { time: formatMinute(range.end) })}>
              <span className="chip-text">{t('ui.planner.home_arrive', { time: clock(range.end) })}</span>
              {modeButton(returnLeg)}
            </li>
          )}
        </ol>
        <p className="day-line">
          {range
            ? t('ui.planner.day_line', { day: dayIndex + 1, start: formatMinute(range.start), end: formatMinute(range.end), stay: stayMinutes(day), travel: travelMinutes(itinerary, dayIndex, places) })
            : t('ui.planner.day_line_empty', { day: dayIndex + 1 })}
          {' '}{t('ui.planner.day_lodgings', { morning: start.name, night: end.name })}{rental ? t('ui.planner.day_rental') : ''}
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
      <div className="panel dark map-panel">
        <h2 className="sub">{t('ui.planner.map_route_title', { day: dayIndex + 1 })}</h2>
        <p className="map-hint">{t('ui.planner.map_hint')}</p>
        <PuzzleMap
          places={places}
          focusId={focusId}
          markers={mapMarkers}
          requiredIds={must}
          routes={routes}
          homes={{ start, end }}
          stayMarks={itinerary.stays.map((s, n) => ({ night: n + 1, lodgingId: lodgingId(s.typeId, s.zoneId), selected: n === dayIndex }))}
          onLodgingClick={(id) => {
            const l = fixedLodgings.find((x) => x.id === id)
            if (l && dayIndex < itinerary.nights) setLodging(dayIndex, { typeId: l.typeId, zoneId: l.zoneId })
          }}
          onPlaceClick={pickOnMap}
        />
        <p className="map-legend">{t('ui.planner.map_legend')} {focusId ? t('ui.planner.map_focus', { name: nameOf(focusId) }) : t('ui.planner.map_focus_none')}</p>
      </div>
    </div>
  )

  return (
    <main className="planner">
      <header className="topbar">
        <div className="brand">{t('ui.planner.brand', { city: city.name })}</div>
        <div className="totals" aria-label={t('ui.planner.totals')}>
          <span className="pill">{t('ui.planner.pill', { step: step + 1, name: t(STEP_KEYS[step]) })}{step >= 1 ? t('ui.planner.pill_day', { day: dayIndex + 1, total: itinerary.days.length }) : ''}</span>
          <span className="total" data-kind="cost" data-state={cost > budget ? 'over' : 'ok'}>{t('ui.planner.total_cost', { cost: formatWon(cost), budget: formatWon(budget) })}</span>
          <span className="total" data-kind="stamina" data-state={sta.end < 0 ? 'over' : 'ok'}>
            {t('ui.planner.total_stamina', { day: dayIndex + 1, start: Math.round(sta.start), end: Math.round(sta.end) })}
          </span>
          <span className="total" data-kind="penalty" data-state={penaltyTotal > 0 ? 'warn' : 'ok'}>{t('ui.planner.total_penalty', { bonus: totalBonus(itinerary, places), penalty: penaltyTotal })}{requiredPenalty(itinerary, guest) > 0 ? t('ui.planner.total_penalty_required') : ''}</span>
        </div>
      </header>

      {guestPanel}

      <section className="planner-left" aria-label={t('ui.planner.main_label')}>
        {stepBar}
        {step === 0 && (
          <div className="day-step stacked">
            {nightsStep}
            {lodgingStep}
            <div className="panel dark map-panel">
              <h2 className="sub">{t('ui.planner.map_lodging_title', { night: lodgeNight + 1 })}</h2>
              <PuzzleMap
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
        )}
        {legPanel}
        {step >= 1 && daysStep}
        {stepNav}
      </section>

      {suggest && (
        <SuggestTooltip
          key={`${suggest.minute}-${suggest.x}-${suggest.y}`}
          minute={suggest.minute}
          x={suggest.x}
          y={suggest.y}
          items={suggestions}
          onPick={(id, mode) => addPlacement(id, suggest.minute, mode)}
          rental={rental}
          onFocus={setTipFocus}
          onClose={closeSuggest}
        />
      )}
    </main>
  )
}
