import { useCallback, useRef, useState } from 'react'
import ClockTable from './ClockTable'
import Gauge from './Gauge'
import PlaceArt from './PlaceArt'
import PuzzleMap from './PuzzleMap'
import type { MapRoute } from './PuzzleMap'
import SuggestTooltip from './SuggestTooltip'
import { tickets } from './data/flights'
import { AIRPORT_TRANSFER_MINUTES, DEPARTURE_LEAD_MINUTES, lodgingTypes, makeLodging, nightCost } from './data/lodgings'
import { pieceCount, routeCells } from './data/puzzleMap'
import { modeById, pickableModes, RENTAL_DAY_COST } from './data/transport'
import { zoneName, zoneTone, zones } from './data/zones'
import {
  MAX_NIGHTS, MIN_NIGHTS, REQUIRED_MISSING_PENALTY, budgetTotal, canSetMode, checkPlacement, dayBounds, dayFatigueParts, dayLegs, dayPenalty, dayRange, dayWarnings,
  endMinute, findSlot, flightCost, formatMinute, formatWon, homeEnd, homeStart, isOverBudget, isRentalDay, itineraryCostParts, lodgingCost, missingRequired, newPlacement,
  recommendFor, rentalDays, requiredIds, requiredPenalty, resizeItinerary, sortedPlacements, stayLodging, stayMinutes, tagMatch, ticketOf, totalExtension, totalPenalty,
  travelMinutes,
} from './game/itinerary'
import { legCost, legFatigue, legMinutes } from './game/travel'
import type { Itinerary, PlaceCheck, RentalPlan, Stay } from './game/itinerary'
import type { BudgetLevel, City, Guest, LodgingGrade, Place, TicketGrade } from './data/types'

const GRADE_LABEL: Record<LodgingGrade, string> = { low: '낮음', medium: '중간', high: '높음' }
const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }
const STEPS = ['박수 설정', '숙소 설정', '일정별 장소 설정'] as const
const RENTAL_LABEL: Record<RentalPlan, string> = { none: '대여 안 함', all: '일정 전체 대여', day: '당일 대여' }
const NOTICE: Record<Exclude<PlaceCheck, 'ok' | 'flight'> | 'mode' | 'rental', string> = {
  duplicate: '같은 날짜에 같은 장소를 두 번 넣을 수 없습니다.',
  used: '다른 날짜에 이미 배치한 장소입니다. 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있습니다.',
  range: '하루 24시간 밖으로 나가거나, 숙소 출발이나 복귀 이동이 하루 밖으로 나갑니다.',
  overlap: '다른 장소와 겹치거나 이동 시간 때문에 배치할 수 없습니다. 장소와 장소 사이에는 건너는 조각 수와 이동 수단에 따른 이동 시간이 필요합니다.',
  mode: '이 이동 수단은 이동 시간이 길어 다음 블록이나 비행기 시간과 겹칩니다. 더 빠른 수단을 고르거나 블록 사이를 벌려 주세요.',
  rental: '이날은 렌터카를 대여해서 모든 이동이 렌터카로 고정입니다. 이동 수단을 바꾸려면 1단계에서 대여를 바꾸세요.',
}
const won = (n: number) => (n === 0 ? '무료' : formatWon(n))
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
  const [night, setNight] = useState(0)
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const [suggest, setSuggest] = useState<{ minute: number; x: number; y: number } | null>(null)
  const [legPick, setLegPick] = useState<string | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const [tipFocus, setTipFocus] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const nightIndex = Math.min(night, itinerary.nights - 1)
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
  const cost = costParts.places + costParts.travel + costParts.rental + costParts.lodging + costParts.flight
  const budget = budgetTotal(guest)
  const match = tagMatch(itinerary, guest, places)
  const fatigue = dayFatigueParts(itinerary, dayIndex, places)
  const fatigueTotal = fatigue.stay + fatigue.move
  const penaltyTotal = totalPenalty(itinerary, places, guest)
  const legs = dayLegs(itinerary, dayIndex, places)
  const openLeg = legs.find((l) => l.key === legPick) ?? null
  const returnLeg = legs.find((l) => l.kind === 'return')
  const must = requiredIds(guest, dayIndex)
  const missing = missingRequired(itinerary, dayIndex, guest)
  const activePlacement = day.placements.find((pl) => pl.placeId === active) ?? null
  const activePlace = places.find((p) => p.id === activePlacement?.placeId) ?? null
  const focusId = activePlace?.id ?? tipFocus
  const nameOf = (id: string) => places.find((p) => p.id === id)?.name ?? id

  // 비행기 시간에 걸려 배치할 수 없을 때 보이는 안내. 날짜에 맞는 기준 시각을 알려 준다.
  const flightNotice =
    dayIndex === 0
      ? `비행기 도착(${clock(ticket.arrivalMinute)}) 뒤 공항에서 숙소까지 ${AIRPORT_TRANSFER_MINUTES}분이 걸려서, ${formatMinute(bounds.from)} 전에는 숙소를 나설 수 없습니다. 첫 장소는 숙소 출발 이동까지 넣어 그 뒤에 시작해야 합니다.`
      : `비행기 출발(${clock(ticket.departureMinute)}) ${DEPARTURE_LEAD_MINUTES / 60}시간 전인 ${formatMinute(bounds.to)}까지 숙소로 돌아와야 합니다. 마지막 장소는 복귀 이동까지 넣어 그 전에 끝나야 합니다.`
  const noticeFor = (reason: Exclude<PlaceCheck, 'ok'>) => (reason === 'flight' ? flightNotice : NOTICE[reason])

  const addPlacement = (placeId: string, startMinute: number) => {
    const check = checkPlacement(itinerary, dayIndex, placeId, startMinute, places)
    if (check !== 'ok') return setNotice(`${noticeFor(check)} (${formatMinute(startMinute)})`)
    setDay({ placements: [...day.placements, newPlacement(placeId, startMinute, places)] })
    setNotice('')
    setSuggest(null)
    setTipFocus(null)
    setActive(placeId)
  }
  // 빠진 필수 장소를 가장 이른 빈 자리에 다시 넣는다.
  const restoreRequired = (placeId: string) => {
    const place = places.find((p) => p.id === placeId)
    const slot = place ? findSlot(itinerary, dayIndex, place, guest, places) : null
    if (slot === null) return setNotice('넣을 수 있는 자리가 없습니다. 시간표에서 빈 곳을 눌러 직접 넣어 주세요.')
    addPlacement(placeId, slot)
  }
  const update = (placeId: string, span: { startMinute: number; durationMinutes: number }) => {
    setDay({ placements: day.placements.map((pl) => (pl.placeId === placeId ? { ...pl, ...span } : pl)) })
    setNotice('')
  }
  const remove = (placeId: string) => {
    setDay({ placements: day.placements.filter((pl) => pl.placeId !== placeId) })
    setActive(null)
    setNotice(must.includes(placeId) ? `손님이 꼭 가고 싶은 ${nameOf(placeId)}을(를) 뺐습니다. ${REQUIRED_MISSING_PENALTY}점 감점입니다.` : '')
  }
  const reject = (reason: PlaceCheck) => {
    if (reason !== 'ok') setNotice(noticeFor(reason))
  }
  const openLegPicker = (legKey: string) => {
    setSuggest(null)
    if (rental) return setNotice(NOTICE.rental)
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
    if (!canSetMode(itinerary, dayIndex, legKey, modeId, places)) return setNotice(NOTICE.mode)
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
  // 박수를 바꾼다. 날짜가 늘면 새 날짜에 필수 장소가 미리 배치된다.
  const changeNights = (n: number) => {
    onChange(resizeItinerary(itinerary, n, guest, places))
    setSelected((s) => Math.min(s, n))
    setNight((x) => Math.min(x, n - 1))
    setNotice('')
  }
  // 티켓을 바꿔도 기존 일정은 지우지 않는다. 겹치게 된 배치는 날짜 경고로 알린다.
  const changeTicket = (grade: TicketGrade) => {
    onChange({ ...itinerary, ticket: grade })
    setNotice('')
  }
  const changeRental = (plan: RentalPlan) => {
    onChange({ ...itinerary, rentalPlan: plan })
    setNotice('')
  }
  const toggleRentalDay = (i: number) => {
    onChange({ ...itinerary, days: itinerary.days.map((d, k) => (k === i ? { ...d, rental: !d.rental } : d)) })
    setNotice('')
  }
  const setStay = (n: number, patch: Partial<Stay>) => {
    onChange({ ...itinerary, stays: itinerary.stays.map((s, i) => (i === n ? { ...s, ...patch } : s)) })
    setNotice('')
  }

  const suggestions = suggest ? recommendFor(itinerary, dayIndex, suggest.minute, guest, places) : []
  const endName = (e: { id: string; name: string }) => (e.id === start.id || e.id === end.id ? `숙소(${e.name})` : e.name)
  const modeButton = (leg: { key: string; mode: string; minutes: number; fromPlace: { id: string; name: string } }) =>
    rental ? (
      <span className="chip-static" title="렌터카 대여일은 모든 이동이 렌터카로 고정입니다.">{modeById(leg.mode).name} {leg.minutes}분</span>
    ) : (
      <button
        type="button"
        className="chip-button mode"
        aria-label={`이동 수단. ${endName(leg.fromPlace)}에서 ${modeById(leg.mode).name}로 ${leg.minutes}분 이동. 누르면 바꿉니다.`}
        onClick={() => openLegPicker(leg.key)}
      >
        {modeById(leg.mode).name} {leg.minutes}분
      </button>
    )

  const routes: MapRoute[] = legs.map((l) => ({ key: l.key, cells: routeCells(l.fromPlace, l.toPlace), mode: l.mode, active: l.key === legPick }))
  const mapMarkers = sortedPlacements(day).map((pl, i) => ({ placeId: pl.placeId, order: i + 1 }))
  const rentalCount = rentalDays(itinerary)

  const info = (
    <aside className="planner-info" aria-label="여행자 정보">
      <section className="panel cream guest-panel" aria-label="손님">
        <div className="guest-head">
          <div className="guest-icon" aria-hidden="true">{guest.icon}</div>
          <div>
            <div className="guest-title">{guest.name} 손님, {guest.partySize}명</div>
            <div className="guest-sub">선호 {guest.preferredTags.join(', ')}. 예산 단계 {BUDGET_LABEL[guest.budgetLevel]}. 체력 {guest.stamina}. 희망 {guest.desiredNights}박.</div>
          </div>
        </div>
        <ul className="must-list" aria-label="손님 필수 장소">
          {itinerary.days.map((_d, i) => (
            <li key={i} className={missingRequired(itinerary, i, guest).length > 0 ? 'missing' : ''}>
              <span className="must-day">{i + 1}일차</span>
              {requiredIds(guest, i).map((id) => (
                <span key={id} className="must-place"><span className="star">★</span> {shortName(nameOf(id))}{missingRequired(itinerary, i, guest).includes(id) ? ' (빠짐)' : ''}</span>
              ))}
            </li>
          ))}
        </ul>
        <div className="gauges">
          <Gauge label="체력" value={fatigueTotal} max={guest.stamina} text={`${fatigueTotal} / ${guest.stamina}`} note={`${dayIndex + 1}일차 체류 ${fatigue.stay}, 이동 ${fatigue.move}`} />
          <Gauge
            label="예산"
            value={cost}
            max={budget}
            text={`${formatWon(cost)} / ${formatWon(budget)}`}
            note={`장소 ${formatWon(costParts.places)}, 이동 ${formatWon(costParts.travel)}, 렌터카 ${formatWon(costParts.rental)}, 숙소 ${formatWon(costParts.lodging)}, 항공권 ${formatWon(costParts.flight)}`}
          />
          <Gauge label="태그 매칭" good value={match.matched} max={match.total} text={`${match.matched} / ${match.total}`} />
        </div>
      </section>

      {step === 2 && openLeg && (
        <section className="suggest" aria-live="polite">
          <h2 className="sub">이동 수단</h2>
          <p className="dev-note">
            {endName(openLeg.fromPlace)}에서 {endName(openLeg.toPlace)}으로. {zoneName(openLeg.fromPlace.zoneId)}에서 {zoneName(openLeg.toPlace.zoneId)},
            건너는 조각 {pieceCount(openLeg.fromPlace, openLeg.toPlace)}개.
            여유 {openLeg.kind === 'depart' ? openLeg.to!.startMinute - bounds.from : openLeg.kind === 'return' ? bounds.to - endMinute(openLeg.from!) : openLeg.to!.startMinute - endMinute(openLeg.from!)}분.
          </p>
          <ul>
            {pickableModes.map((m) => {
              const minutes = legMinutes(openLeg.fromPlace, openLeg.toPlace, m.id)
              const fits = canSetMode(itinerary, dayIndex, openLeg.key, m.id, places)
              return (
                <li key={m.id} className={m.id === openLeg.mode ? 'picked' : ''}>
                  <strong>{m.name}{m.id === openLeg.mode ? ' (선택됨)' : ''}</strong>
                  <span>
                    이동 {minutes}분. 비용 {won(legCost(openLeg.fromPlace, openLeg.toPlace, m.id, guest.partySize))}.
                    체력 소모 {legFatigue(openLeg.fromPlace, openLeg.toPlace, m.id)}.
                    {fits ? '' : ' 다음 블록이나 비행기 시간과 겹쳐 고를 수 없습니다.'}
                  </span>
                  <button type="button" onClick={() => chooseMode(openLeg.key, m.id)}>이 수단으로 이동</button>
                </li>
              )
            })}
          </ul>
          <button type="button" className="ghost" onClick={() => setLegPick(null)}>닫기</button>
        </section>
      )}
    </aside>
  )

  const stepBar = (
    <nav className="stepbar" aria-label="일정 설계 단계">
      {STEPS.map((label, i) => (
        <button key={label} type="button" className={`step ${i === step ? 'current' : ''} ${i < step ? 'done' : ''}`} aria-current={i === step ? 'step' : undefined} onClick={() => goStep(i)}>
          <span className="step-no">{i + 1}</span> {label}
        </button>
      ))}
    </nav>
  )

  const stepNav = (
    <div className="step-nav">
      {step > 0 && <button type="button" className="ghost" onClick={() => goStep(step - 1)}>◀ 이전 단계</button>}
      {step < 2 ? <button type="button" className="cta" onClick={() => goStep(step + 1)}>다음 단계 ▶</button> : <button type="button" className="cta" onClick={onConfirm}>일정 확정 ▶</button>}
    </div>
  )

  const nightsStep = (
    <section className="panel cream step-panel" aria-label="박수 설정">
      <h2 className="sub">박수와 비행기와 렌터카</h2>
      <div className="field-block">
        <span className="field-title">박수. 손님 희망은 {guest.desiredNights}박입니다.</span>
        <div className="seg" role="group" aria-label="박수">
          {Array.from({ length: MAX_NIGHTS - MIN_NIGHTS + 1 }, (_, i) => MIN_NIGHTS + i).map((n) => (
            <button key={n} type="button" className={n === itinerary.nights ? 'on' : ''} aria-pressed={n === itinerary.nights} onClick={() => changeNights(n)}>{n}박 {n + 1}일</button>
          ))}
        </div>
        {itinerary.nights !== guest.desiredNights && <p className="warn">희망 박수({guest.desiredNights}박)와 다릅니다. 이탈입니다.</p>}
      </div>
      <label className="field-block">
        <span className="field-title">비행기 티켓</span>
        <select aria-label="비행기 티켓" value={itinerary.ticket} onChange={(e) => changeTicket(e.target.value as TicketGrade)}>
          {tickets.map((t) => (
            <option key={t.grade} value={t.grade}>{t.name}</option>
          ))}
        </select>
        <span className="field-note">첫날 도착 {clock(ticket.arrivalMinute)}, 마지막날 출발 {clock(ticket.departureMinute)}. 1인 {formatWon(ticket.pricePerPerson)}, {guest.partySize}명 합계 {formatWon(flightCost(itinerary, guest))}.</span>
      </label>
      <fieldset className="field-block">
        <legend className="field-title">렌터카. 하루 {formatWon(RENTAL_DAY_COST)}, 대여 일수만큼 냅니다.</legend>
        <div className="seg" role="radiogroup" aria-label="렌터카">
          {(['none', 'all', 'day'] as RentalPlan[]).map((plan) => (
            <button key={plan} type="button" role="radio" aria-checked={itinerary.rentalPlan === plan} className={itinerary.rentalPlan === plan ? 'on' : ''} onClick={() => changeRental(plan)}>{RENTAL_LABEL[plan]}</button>
          ))}
        </div>
        {itinerary.rentalPlan === 'day' && (
          <div className="rental-days" role="group" aria-label="대여할 날짜">
            {itinerary.days.map((d, i) => (
              <label key={i} className={d.rental ? 'on' : ''}>
                <input type="checkbox" checked={!!d.rental} onChange={() => toggleRentalDay(i)} /> {i + 1}일차
              </label>
            ))}
          </div>
        )}
        <span className="field-note">
          대여한 날의 모든 이동은 렌터카로 고정됩니다. 대여하지 않은 날은 도보와 대중교통과 택시 중에서 구간마다 고릅니다.
          {' '}현재 대여 {rentalCount}일, {formatWon(costParts.rental)}.
        </span>
      </fieldset>
    </section>
  )

  const lodgingStep = (
    <section className="panel cream step-panel" aria-label="숙소 설정">
      <h2 className="sub">박마다 숙소 고르기</h2>
      <p className="field-note">숙소는 지역마다 따로 놓을 수 있고, 같은 종류도 지역마다 따로 놓을 수 있습니다. 지도의 지역을 눌러도 지역이 바뀝니다.</p>
      <ul className="stay-list">
        {itinerary.stays.map((s, n) => {
          const l = stayLodging(itinerary, n)
          return (
            <li key={n} className={n === nightIndex ? 'selected' : ''}>
              <button type="button" className="stay-pick" aria-pressed={n === nightIndex} onClick={() => setNight(n)}>{n + 1}박째, {n + 1}일차 밤</button>
              <label>
                지역{' '}
                <select aria-label={`${n + 1}박째 지역`} value={s.zoneId} onChange={(e) => { setNight(n); setStay(n, { zoneId: e.target.value }) }}>
                  {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </label>
              <label>
                종류{' '}
                <select aria-label={`${n + 1}박째 숙소 종류`} value={s.typeId} onChange={(e) => { setNight(n); setStay(n, { typeId: e.target.value }) }}>
                  {lodgingTypes.map((t) => <option key={t.id} value={t.id}>{t.icon} {t.name}</option>)}
                </select>
              </label>
              <span className="field-note">{l.name}, 등급 {GRADE_LABEL[l.grade]}, 1박 {formatWon(nightCost(l))}</span>
            </li>
          )
        })}
      </ul>
      <p className="field-note">{itinerary.nights}박 합계 {formatWon(lodgingCost(itinerary))}. 날마다 아침에는 전날 밤 숙소에서 나서고 밤에는 그날 숙소로 돌아옵니다. 첫날은 첫 숙소에서, 마지막날은 마지막 숙소에서 나섭니다.</p>
    </section>
  )

  const daysStep = (
    <div className="day-step">
      <div className="panel dark clock-panel">
        <div className="tabs-row">
          <div className="tabs">
            {itinerary.days.map((_d, i) => {
              const warn = dayWarnings(itinerary, i, guest, places).length > 0
              return (
                <button key={i} type="button" className={`${i === dayIndex ? 'active' : ''} ${warn ? 'warn' : ''}`} onClick={() => goDay(i)}>
                  {i + 1}일차{isRentalDay(itinerary, i) ? ' 🚗' : ''}{warn ? ' (경고)' : ''}
                </button>
              )
            })}
          </div>
          <button type="button" className="help-button" aria-expanded={help} aria-controls="planner-help" onClick={() => setHelp(!help)}>
            도움말
          </button>
        </div>
        {help && (
          <div id="planner-help" className="help">
            <p>0시가 위쪽이고 12시가 아래쪽이며 시간은 시계 방향으로 흐릅니다. 어두운 부분은 23시부터 6시까지입니다.</p>
            <p>
              비행기 티켓 등급에 따라 첫날 도착 시각과 마지막날 출발 시각이 정해집니다. 첫날은 도착 시각에 공항에서 숙소까지 {AIRPORT_TRANSFER_MINUTES}분을 더한 뒤부터,
              마지막날은 비행기 출발 {DEPARTURE_LEAD_MINUTES / 60}시간 전 숙소 출발 시각 전까지만 일정을 넣을 수 있습니다.
            </p>
            <p>
              안쪽 띠는 집결부터 해산까지입니다. 집결은 숙소를 나서는 시각이고 해산은 숙소에 돌아오는 시각입니다. 하루 활동량은 체력 소모 합계로 판단하고, 손님 체력을 넘으면 경고합니다.
            </p>
            <p>블록 색은 구역을 나타냅니다. 항구는 바다색, 구도심은 붉은색, 해변은 초록, 언덕은 주황입니다. 줄무늬가 있는 블록은 시간대 감점이고, 엇갈린 줄무늬는 놓을 수 없는 위치입니다. 별표(★)는 손님 필수 장소이고 빼면 {REQUIRED_MISSING_PENALTY}점 감점입니다.</p>
            <p>
              이동 시간은 지도에서 건너는 조각 수와 이동 수단으로 정해집니다. 지역 사이가 멀수록 사이에 빈 조각이 더 끼어 있습니다.
              이동 수단은 시간표의 회색 이동 구간이나 아래 일정 요약의 수단 버튼을 눌러 바꿉니다. 렌터카를 대여한 날은 모든 이동이 렌터카로 고정입니다.
            </p>
            <p>시간표의 빈 곳을 누르면 그 시각에 맞는 추천 장소가 카드로 뜹니다. 카드를 누르면 선택되어 영상이 재생되고, 이 시각에 배치 버튼으로 넣습니다.</p>
            <p>배치한 블록을 누르면 활성화됩니다. 활성화한 블록은 끌어서 옮기고, 양 끝의 동그란 손잡이를 끌어 길이를 조절하고, 삭제 버튼으로 지웁니다. 연장 합계 {totalExtension(itinerary, places)}분.</p>
          </div>
        )}

        <ClockTable
          key={dayIndex}
          itinerary={itinerary}
          dayIndex={dayIndex}
          places={places}
          svgRef={svgRef}
          dayLabel={`${dayIndex + 1}일차`}
          penalty={dayPenalty(day, places) + missing.length * REQUIRED_MISSING_PENALTY}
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

        {activePlacement && activePlace && (
          <section className={`active-card tone-${zoneTone(activePlace.zoneId)}`} aria-label="활성화한 일정">
            <span className="tip-art" aria-hidden="true"><PlaceArt place={activePlace} playing /></span>
            <div className="active-info">
              <strong>{must.includes(activePlace.id) && <span className="star">★ </span>}{activePlace.name}</strong>
              <span>{formatMinute(activePlacement.startMinute)}부터 {formatMinute(endMinute(activePlacement))}까지. 끌면 옮기고 양 끝 손잡이로 길이를 조절합니다.</span>
              {must.includes(activePlace.id) && <span className="warn-inline">손님 필수 장소입니다. 지우면 {REQUIRED_MISSING_PENALTY}점 감점입니다.</span>}
            </div>
            <div className="active-actions">
              <button type="button" className="danger" onClick={() => remove(activePlace.id)}>삭제</button>
              <button type="button" className="ghost" onClick={() => setActive(null)}>선택 해제</button>
            </div>
          </section>
        )}

        <ol className="plan chips" aria-label={`${dayIndex + 1}일차 일정 요약`}>
          {day.placements.length === 0 && <li className="chip-empty">배치한 장소가 없습니다.</li>}
          {sortedPlacements(day).map((pl) => {
            const p = places.find((x) => x.id === pl.placeId)
            const leg = legs.find((l) => l.to?.placeId === pl.placeId)
            return p && (
              <li key={pl.placeId} className={`chip tone-${zoneTone(p.zoneId)} ${pl.placeId === active ? 'active' : ''}`} title={`${p.name}, ${formatMinute(pl.startMinute)}부터 ${formatMinute(endMinute(pl))}까지`}>
                <button type="button" className="chip-button chip-main" aria-pressed={pl.placeId === active} aria-label={`활성화. ${p.name}`} onClick={() => setActive(pl.placeId === active ? null : pl.placeId)}>
                  {must.includes(p.id) && '★ '}{shortName(p.name)} {clock(pl.startMinute)}
                </button>
                {leg && modeButton(leg)}
              </li>
            )
          })}
          {range && returnLeg && (
            <li className="chip home" title={`숙소 도착 ${formatMinute(range.end)}`}>
              <span className="chip-text">숙소 도착 {clock(range.end)}</span>
              {modeButton(returnLeg)}
            </li>
          )}
        </ol>
        <p className="day-line">
          {range
            ? `${dayIndex + 1}일차 집결(숙소 출발) ${formatMinute(range.start)}, 해산(숙소 도착) ${formatMinute(range.end)}. 체류 ${stayMinutes(day)}분, 이동 ${travelMinutes(itinerary, dayIndex, places)}분.`
            : `${dayIndex + 1}일차는 배치한 장소가 없어 집결과 해산이 없습니다.`}
          {' '}아침 숙소 {start.name}, 밤 숙소 {end.name}.{rental ? ' 렌터카 대여일.' : ''}
        </p>
        {missing.length > 0 && (
          <div className="warn" role="status">
            손님 필수 장소가 빠졌습니다.{' '}
            {missing.map((id) => (
              <button key={id} type="button" className="ghost small" onClick={() => restoreRequired(id)}>★ {nameOf(id)} 다시 넣기</button>
            ))}
          </div>
        )}
        {warnings.filter((w) => !w.includes('꼭 가고 싶은')).map((w) => <p key={w} className="warn">{w}</p>)}
        {isOverBudget(itinerary, guest, places) && <p className="warn">예상 총비용이 예산을 넘습니다.</p>}
      </div>
      <div className="panel dark map-panel">
        <h2 className="sub">퍼즐 지도. {dayIndex + 1}일차 이동 경로</h2>
        <PuzzleMap
          places={places}
          focusId={focusId}
          markers={mapMarkers}
          requiredIds={must}
          routes={routes}
          homes={{ start, end }}
          onPlaceClick={(id) => { const pl = day.placements.some((x) => x.placeId === id); if (pl) setActive(id); else setTipFocus(id) }}
        />
        <p className="map-legend">번호는 방문 순서이고 ★는 손님 필수 장소입니다. 선은 건너는 조각을 따라가는 이동 경로입니다. {focusId ? `${nameOf(focusId)}의 위치를 강조했습니다.` : '장소를 고르면 위치가 강조됩니다.'}</p>
      </div>
    </div>
  )

  return (
    <main className="planner">
      <header className="topbar">
        <div className="brand">⚓ {city.name} 여행 가이드</div>
        <div className="totals" aria-label="합계">
          <span className="pill">{step + 1}단계 {STEPS[step]}{step === 2 ? `. ${dayIndex + 1}일차 / ${itinerary.days.length}일` : ''}</span>
          <span className="total" data-kind="cost" data-state={cost > budget ? 'over' : 'ok'}>비용 {formatWon(cost)} / {formatWon(budget)}</span>
          <span className="total" data-kind="stamina" data-state={fatigueTotal > guest.stamina ? 'over' : 'ok'}>
            {dayIndex + 1}일차 체력 {fatigueTotal} / {guest.stamina}
          </span>
          <span className="total" data-kind="penalty" data-state={penaltyTotal > 0 ? 'warn' : 'ok'}>감점 {penaltyTotal}점{requiredPenalty(itinerary, guest) > 0 ? ' (필수 장소 포함)' : ''}</span>
        </div>
      </header>

      {info}

      <section className="planner-left" aria-label="일정 설계">
        {stepBar}
        {step === 0 && (
          <div className="day-step">
            {nightsStep}
            <div className="panel dark map-panel">
              <h2 className="sub">퍼즐 지도</h2>
              <PuzzleMap places={places} focusId={null} markers={[]} requiredIds={[]} routes={[]} homes={null} />
              <p className="map-legend">지역마다 조각이 모여 있고 지역 사이의 빈 조각이 거리를 만듭니다. 이동 시간은 건너는 조각 수와 이동 수단으로 계산합니다.</p>
            </div>
          </div>
        )}
        {step === 1 && (
          <div className="day-step">
            {lodgingStep}
            <div className="panel dark map-panel">
              <h2 className="sub">퍼즐 지도. 숙소 지역</h2>
              <PuzzleMap
                places={places}
                focusId={null}
                markers={[]}
                requiredIds={[]}
                routes={[]}
                homes={null}
                stayMarks={itinerary.stays.map((s, n) => ({ night: n + 1, zoneId: s.zoneId, selected: n === nightIndex }))}
                onZoneClick={(zoneId) => setStay(nightIndex, { zoneId })}
              />
              <p className="map-legend">숫자는 박 번호입니다. 고른 {nightIndex + 1}박째는 {makeLodging(itinerary.stays[nightIndex].typeId, itinerary.stays[nightIndex].zoneId).name}입니다. 지역을 누르면 그 박의 지역이 바뀝니다.</p>
            </div>
          </div>
        )}
        {step === 2 && daysStep}
        {stepNav}
      </section>

      {suggest && (
        <SuggestTooltip
          key={`${suggest.minute}-${suggest.x}-${suggest.y}`}
          minute={suggest.minute}
          x={suggest.x}
          y={suggest.y}
          items={suggestions}
          onPick={(id) => addPlacement(id, suggest.minute)}
          onFocus={setTipFocus}
          onClose={closeSuggest}
        />
      )}
    </main>
  )
}
