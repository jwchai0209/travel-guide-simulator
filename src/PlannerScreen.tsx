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

const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }
const STEPS = ['숙소 및 항공편 설정', '지도에서 장소 선택', '시간표에서 시간 조정'] as const
const RENTAL_LABEL: Record<RentalPlan, string> = { none: '대여 안 함', all: '일정 전체 대여', day: '당일 대여' }
const NOTICE: Record<Exclude<PlaceCheck, 'ok' | 'flight'> | 'mode' | 'rental', string> = {
  checkout: '숙소를 나서는 시각이 체크아웃 시각보다 늦습니다. 체크아웃 뒤에는 숙소에 머물 수 없으니 더 일찍 나서거나 체크아웃 시각을 늦춰 주세요.',
  duplicate: '같은 날짜에 같은 장소를 두 번 넣을 수 없습니다.',
  used: '다른 날짜에 이미 배치한 장소입니다. 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있습니다.',
  range: '하루 24시간 밖으로 나가거나, 숙소 출발이나 복귀 이동이 하루 밖으로 나갑니다.',
  overlap: '다른 장소와 겹치거나 이동 시간 때문에 배치할 수 없습니다. 장소와 장소 사이에는 건너는 조각 수와 이동 수단에 따른 이동 시간이 필요합니다.',
  mode: '이 이동 수단은 이동 시간이 길어 다음 블록이나 비행기 시간과 겹칩니다. 더 빠른 수단을 고르거나 블록 사이를 벌려 주세요.',
  rental: '이날은 렌터카를 대여해서 모든 이동이 렌터카로 고정입니다. 이동 수단을 바꾸려면 위의 렌터카 설정을 바꾸세요.',
}
// 자동 완성은 개발 서버나 주소에 test=1이 있을 때만 보인다.
const TEST_TOOLS = import.meta.env.DEV || new URLSearchParams(window.location.search).has('test')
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
      ? `비행기 도착(${clock(ticket.arrivalMinute)}) 뒤 공항에서 숙소까지 ${bounds.transferMinutes}분이 걸려서, ${formatMinute(bounds.from)} 전에는 숙소를 나설 수 없습니다. 첫 장소는 숙소 출발 이동까지 넣어 그 뒤에 시작해야 합니다.`
      : `비행기 출발(${clock(ticket.departureMinute)}) 전 공항 수속 ${DEPARTURE_LEAD_MINUTES}분과 숙소에서 공항까지 ${bounds.transferMinutes}분을 빼면 ${formatMinute(bounds.to)}까지 숙소로 돌아와야 합니다. 마지막 장소는 복귀 이동까지 넣어 그 전에 끝나야 합니다.`
  const noticeFor = (reason: Exclude<PlaceCheck, 'ok'>) => (reason === 'flight' ? flightNotice : NOTICE[reason])

  const addPlacement = (placeId: string, startMinute: number, mode?: string) => {
    const check = checkPlacement(itinerary, dayIndex, placeId, startMinute, places, mode)
    if (check !== 'ok') return setNotice(`${noticeFor(check)} (${formatMinute(startMinute)})`)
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
    if (slot === null) return setNotice('넣을 수 있는 자리가 없습니다. 시간표에서 빈 곳을 눌러 직접 넣어 주세요.')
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

  // 지도에서 장소를 누르면 그날 순서의 맨 뒤에 넣는다. 이미 넣은 장소를 다시 누르면 뺀다. 화면은 지도에 머문다.
  const pickOnMap = (id: string) => {
    const place = places.find((p) => p.id === id)
    if (!place) return
    if (day.placements.some((x) => x.placeId === id)) return remove(id)
    const slot = nextSlot(itinerary, dayIndex, place, places)
    if (slot === null) {
      setTipFocus(id)
      return setNotice(`${place.name}을(를) 그날 일정 뒤에 넣을 자리가 없습니다. 같은 날 중복이나 다른 날 사용 여부와 비행기 시간을 확인해 주세요.`)
    }
    addPlacement(id, slot)
  }

  const routes: MapRoute[] = legs.map((l) => ({ key: l.key, points: routePoints(l.fromPlace, l.toPlace), mode: l.mode, active: l.key === legPick }))
  // 순번은 시간표의 시작 시간 순서이다. 시작 시간을 바꾸면 다시 매긴다. 날짜별로 따로 매긴다.
  const mapMarkers = sortedPlacements(day).map((pl, i) => ({ placeId: pl.placeId, order: i + 1, day: dayIndex + 1 }))
  const rentalCount = rentalDays(itinerary)

  const guestPanel = (
      <section className="panel cream guest-panel" aria-label="손님">
        <div className="guest-head">
          <div className="guest-icon" aria-hidden="true">{guest.portraits[0] ? <img src={guest.portraits[0]} alt="" /> : guest.icon}</div>
          <div>
            <div className="guest-title">{guest.name} 손님, {guest.partySize}명</div>
            <div className="guest-sub">선호 {guest.preferredTags.join(', ')}. 예산 단계 {BUDGET_LABEL[guest.budgetLevel]}. 체력 {guest.stamina}.</div>
          </div>
        </div>
        <ul className="must-list" aria-label="손님 필수 장소">
          {must.map((id) => {
            const at = itinerary.days.findIndex((d) => d.placements.some((pl) => pl.placeId === id))
            return (
              <li key={id} className={at < 0 ? 'missing' : ''}>
                <span className="must-place"><span className="star">★</span> {shortName(nameOf(id))}</span>
                <span className="must-day">{at < 0 ? '아직 안 넣음' : `${at + 1}일차`}</span>
              </li>
            )
          })}
        </ul>
        <div className="gauges">
          <Gauge
            label="체력"
            value={Math.max(0, Math.round(sta.stay + sta.move + sta.load - sta.outside))}
            max={Math.max(1, Math.round(sta.start))}
            text={`${dayIndex + 1}일차 소모 ${Math.max(0, Math.round(sta.stay + sta.move + sta.load - sta.outside))} / 시작 체력 ${Math.round(sta.start)}`}
            note={`체류 -${Math.round(sta.stay)}, 이동 -${Math.round(sta.move)}, 배치 수 -${sta.load}, 숙소 밖 휴식 +${Math.round(sta.outside)}. 끝 체력 ${Math.round(sta.end)}${dayIndex < itinerary.nights ? `, 밤 회복 +${Math.round(sta.night)}, 숙소 휴식 ${Math.round(sta.restMinutes / 60 * 10) / 10}시간` : ''}`}
          />
          <Gauge
            label="예산"
            value={cost}
            max={budget}
            text={`${formatWon(cost)} / ${formatWon(budget)}`}
            note={`장소 ${formatWon(costParts.places)}, 이동 ${formatWon(costParts.travel)}, 렌터카 ${formatWon(costParts.rental)}, 숙소 ${formatWon(costParts.lodging)}, 얼리 체크인 ${formatWon(costParts.earlyCheckIn)}, 항공권 ${formatWon(costParts.flight)}`}
          />
          <Gauge label="태그 매칭" good value={match.matched} max={match.total} text={`${match.matched} / ${match.total}`} />
        </div>
      </section>
  )

  const legPanel = step === 2 && openLeg && (
        <section className="suggest" aria-live="polite">
          <h2 className="sub">이동 수단</h2>
          <p className="dev-note">
            {endName(openLeg.fromPlace)}에서 {endName(openLeg.toPlace)}으로. {zoneName(openLeg.fromPlace.zoneId)}에서 {zoneName(openLeg.toPlace.zoneId)},
            지도 거리 {pieceCount(openLeg.fromPlace, openLeg.toPlace)}칸.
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

  // 일정 단계에서는 하루씩 설정하고 다음 날로 넘어간다. 마지막 날에서만 일정을 확정한다.
  const stepNav = (
    <div className="step-nav">
      {step === 0 && <button type="button" className="cta" onClick={() => goStep(1)}>다음 단계 ▶</button>}
      {step >= 1 && (
        <>
          {TEST_TOOLS && <button type="button" className="ghost" title="테스트용. 기존 배치를 지우고 자동으로 채웁니다." onClick={() => { onChange(autoFill(itinerary, guest, places)); setNotice('') }}>[테스트] 일정 자동 완성</button>}
          {dayIndex === 0 ? <button type="button" className="ghost" onClick={() => goStep(step - 1)}>◀ 이전 단계</button> : <button type="button" className="ghost" onClick={() => goDay(dayIndex - 1)}>◀ {dayIndex}일차로</button>}
          {!lastDay && <button type="button" className="cta" onClick={() => goDay(dayIndex + 1)}>{dayIndex + 1}일차 완료. {dayIndex + 2}일차로 ▶</button>}
          {lastDay && step === 1 && <button type="button" className="cta" onClick={() => { goStep(2); setSelected(0) }}>장소 선택 완료. 시간표로 ▶</button>}
          {lastDay && step === 2 && <button type="button" className="cta" onClick={onConfirm}>일정 확정 ▶</button>}
        </>
      )}
    </div>
  )

  const nightsStep = (
    <section className="panel cream step-panel" aria-label="숙소 및 항공편 설정">
      <h2 className="sub">숙소와 비행기. 3박 4일</h2>
      <p className="field-note">여행은 3박 4일입니다. 1일차에 도착하고 4일차에 출발합니다. 숙소 비용은 3박 기준으로 계산합니다. 숙소는 아래에서 박마다 고르고, 지도의 숙소 조각을 눌러도 고를 수 있습니다. 체크인과 체크아웃 시각은 일정 단계에서 고릅니다.</p>
      <label className="field-block">
        <span className="field-title">비행기 티켓</span>
        <select aria-label="비행기 티켓" value={itinerary.ticket} onChange={(e) => changeTicket(e.target.value as TicketGrade)}>
          {tickets.map((t) => (
            <option key={t.grade} value={t.grade}>{t.name}</option>
          ))}
        </select>
        <span className="field-note">1일차 도착 {clock(ticket.arrivalMinute)}, 4일차 출발 {clock(ticket.departureMinute)}. 1인 {formatWon(ticket.pricePerPerson)}, {guest.partySize}명 합계 {formatWon(flightCost(itinerary, guest))}.</span>
      </label>
    </section>
  )

  const pickLodging = (night: number, id: string) => {
    const l = fixedLodgings.find((x) => x.id === id)
    if (l) setLodging(night, { typeId: l.typeId, zoneId: l.zoneId })
  }
  const lodgeSelect = (night: number) => (
    <select aria-label={`${night + 1}박 숙소`} value={lodgingId(itinerary.stays[night].typeId, itinerary.stays[night].zoneId)} onChange={(e) => pickLodging(night, e.target.value)}>
      {(['downtown', 'outskirts'] as const).map((area) => (
        <optgroup key={area} label={AREA_LABEL[area]}>
          {fixedLodgings.filter((l) => l.area === area).map((l) => <option key={l.id} value={l.id}>{l.icon} {l.name}, 1박 {formatWon(nightCost(l))}</option>)}
        </optgroup>
      ))}
    </select>
  )
  const lodgingStep = (
    <section className="panel cream step-panel" aria-label="숙소 선택">
      <h2 className="sub">숙소 선택</h2>
      {itinerary.stays.map((_s, n) => (
        <div key={n} className={`stay-row ${n === lodgeNight ? 'picked' : ''}`}>
          <button type="button" className={`ghost small ${n === lodgeNight ? 'on' : ''}`} aria-pressed={n === lodgeNight} onClick={() => setLodgeNight(n)}>{n + 1}박</button>
          {lodgeSelect(n)}
        </div>
      ))}
      <p className="field-note">지도에서 숙소 조각을 누르면 선택한 {lodgeNight + 1}박의 숙소가 바뀝니다. 전체 숙박 {itinerary.nights}박 합계 {formatWon(lodgingCost(itinerary))}.</p>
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
    <section className="panel cream step-panel" aria-label="숙소 선택">
      <h2 className="sub">{dayIndex + 1}일차 숙소</h2>
      {morningStay && morningLodging && (
        <div className="stay-row">
          <span className="field-title">아침 숙소 {morningLodging.name}</span>
          <label>
            체크아웃{' '}
            <select aria-label="체크아웃 시각" value={morningStay.checkOut} onChange={(e) => setStay(dayIndex - 1, { checkOut: Number(e.target.value) })}>
              {timeOptions(CHECK_OUT.min, CHECK_OUT.max).map((m) => <option key={m} value={m}>{clock(m)}</option>)}
            </select>
          </label>
          <span className="field-note">이 시각 뒤에는 숙소에 머물 수 없어 첫 장소로 가려고 나서는 시각이 이보다 늦을 수 없습니다.</span>
        </div>
      )}
      {nightStay && nightLodging ? (
        <div className="stay-row">
          <label>
            <span className="field-title">밤 숙소</span>{' '}
            <select aria-label={`${dayIndex + 1}일차 밤 숙소`} value={lodgingId(nightStay.typeId, nightStay.zoneId)} onChange={(e) => {
              const l = fixedLodgings.find((x) => x.id === e.target.value)
              if (l) setLodging(dayIndex, { typeId: l.typeId, zoneId: l.zoneId })
            }}>
              {(['downtown', 'outskirts'] as const).map((area) => (
                <optgroup key={area} label={AREA_LABEL[area]}>
                  {fixedLodgings.filter((l) => l.area === area).map((l) => <option key={l.id} value={l.id}>{l.icon} {l.name}, 1박 {formatWon(nightCost(l))}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            체크인{' '}
            <select aria-label={`${dayIndex + 1}일차 체크인 시각`} value={nightStay.checkIn} disabled={earlyAt === null} onChange={(e) => setStay(dayIndex, { checkIn: Number(e.target.value) })}>
              {timeOptions(CHECK_IN.min, CHECK_IN.max).map((m) => <option key={m} value={m}>{clock(m)}</option>)}
            </select>
          </label>
          <span className="field-note">
            체크인 입장 가능 {clock(CHECK_IN_MINUTE)}. {earlyAt === null ? '전날과 같은 숙소라 체크인이 없습니다.' : `숙소에 들어가는 시각 ${clock(earlyAt)}. 숙소에서 쉬는 시간은 이 시각부터 셉니다.`}
            {earlyFee > 0 ? ` 15시 전이라 얼리 체크인 추가 요금 ${formatWon(earlyFee)}이 듭니다.` : ` 얼리 체크인 추가 요금은 ${formatWon(nightLodging.earlyCheckInFee)}입니다.`}
            {' '}회복 시간당 {nightLodging.restPerHour}. {AREA_LABEL[nightLodging.area]}.
          </span>
        </div>
      ) : (
        <p className="field-note">마지막날은 밤 숙소가 없습니다. 비행기 출발 전 공항 수속 {DEPARTURE_LEAD_MINUTES}분과 숙소에서 공항까지 이동 시간을 빼고 숙소에 돌아옵니다. 이동 시간은 숙소 위치와 이동 수단에 따라 다릅니다.</p>
      )}
      <p className="field-note">전체 숙박 {itinerary.nights}박 합계 {formatWon(lodgingCost(itinerary))}, 얼리 체크인 {formatWon(costParts.earlyCheckIn)}. 숙소는 지도에 고정되어 있습니다. 비쌀수록 도심지에 있고 회복량이 큽니다. 도심지에는 호텔과 게스트하우스가, 외곽에는 리조트와 펜션이 있습니다.</p>
    </section>
  )

  const rentalPanel = (
    <section className="panel cream step-panel" aria-label="렌터카">
      <fieldset className="field-block">
        <legend className="field-title">렌터카. 하루 {formatWon(RENTAL_DAY_COST)}, 대여 일수만큼 냅니다.</legend>
        <div className="seg" role="radiogroup" aria-label="렌터카">
          {(['none', 'all', 'day'] as RentalPlan[]).map((plan) => (
            <button key={plan} type="button" role="radio" aria-checked={itinerary.rentalPlan === plan} className={itinerary.rentalPlan === plan ? 'on' : ''} onClick={() => changeRental(plan)}>{RENTAL_LABEL[plan]}</button>
          ))}
        </div>
        {itinerary.rentalPlan === 'day' && (
          <div className="rental-days" role="radiogroup" aria-label="대여할 날짜 하나">
            {itinerary.days.map((d, i) => (
              <label key={i} className={d.rental ? 'on' : ''}>
                <input type="radio" name="rental-day" checked={!!d.rental} onChange={() => pickRentalDay(i)} /> {i + 1}일차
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

  const daysStep = (
    <div className={`day-step stacked view-${view}`}>
      <div className="substep" aria-label="일정 단계 날짜">
        <div className="tabs">
          {itinerary.days.map((_d, i) => {
            const warn = dayWarnings(itinerary, i, guest, places).length > 0
            return (
              <button key={i} type="button" className={`${i === dayIndex ? 'active' : ''} ${warn ? 'warn' : ''}`} aria-pressed={i === dayIndex} onClick={() => goDay(i)}>
                {i + 1}일차{isRentalDay(itinerary, i) ? ' 🚗' : ''}{warn ? ' (경고)' : ''}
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
            도움말
          </button>
        </div>
        {help && (
          <div id="planner-help" className="help">
            <p>시계는 0시가 위이고 시계 방향으로 흐릅니다. 빈 곳을 누르면 추천 장소가 뜨고, 블록을 누르면 끌어서 옮기거나 양 끝으로 길이를 조절합니다.</p>
            <p>이동 시간은 지도에서 건너는 조각 수와 수단으로 정해집니다. 줄무늬 블록은 시간대 감점이고 ★는 필수 장소로 빼면 {REQUIRED_MISSING_PENALTY}점 감점입니다.</p>
            <p>체크아웃 뒤에는 숙소에 머물 수 없고, 15시 전에 새 숙소에 들어가면 얼리 체크인 추가 요금이 듭니다. 체력은 숙소에서 쉬어야 회복됩니다.</p>
          </div>
        )}

        <ClockTable
          key={dayIndex}
          itinerary={itinerary}
          dayIndex={dayIndex}
          places={places}
          svgRef={svgRef}
          dayLabel={`${dayIndex + 1}일차`}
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

        <ul className="slot-list" aria-label={`${dayIndex + 1}일차 시간대 점수`}>
          {sortedPlacements(day).map((pl) => {
            const p = places.find((x) => x.id === pl.placeId)
            if (!p) return null
            const fit = isInBestHours(pl, places)
            return (
              <li key={pl.placeId}>
                <strong>{shortName(p.name)}</strong>
                <span>{clock(pl.startMinute)}에서 {clock(endMinute(pl))}. 슬롯 {slotCount(pl.durationMinutes)}칸({slotCount(p.stayMinutes)}에서 {slotCount(p.maxStayMinutes)}칸, 한 칸 30분). 적합 {pad(p.bestStartHour)}:00에서 {pad(p.bestEndHour)}:00.</span>
                <span className={fit ? 'fit' : 'unfit'}>{fit ? `적합 +${IN_BEST_HOURS_BONUS}점` : `부적합 -${OUT_OF_HOURS_PENALTY}점`}</span>
              </li>
            )
          })}
          {day.placements.length > 0 && <li><strong>{dayIndex + 1}일차 시간대 점수</strong><span className={dayBonus(day, places) - dayPenalty(day, places) >= 0 ? 'fit' : 'unfit'}>가점 +{dayBonus(day, places)}, 감점 -{dayPenalty(day, places)}. 정산 점수에 반영됩니다.</span></li>}
        </ul>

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
      </div>
      <div className="panel dark map-panel">
        <h2 className="sub">미항 지도. {dayIndex + 1}일차 이동 경로</h2>
        <p className="map-hint">날짜 탭을 고르고 장소를 누르면 그날 순서의 맨 뒤에 6시부터 차례로 들어갑니다. 다시 누르면 선택이 취소되고 뒤 번호가 당겨집니다. 4일치를 모두 고른 뒤 다음 단계의 시간표에서 시간만 조정합니다.</p>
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
        <p className="map-legend">숫자는 그날 방문 순서로 시간표의 시작 시간 순서를 따릅니다. 필수는 손님 필수 장소입니다. 숙소 조각의 숫자는 박 번호이고, 누르면 그날 밤 숙소가 바뀝니다. 선은 이동 경로입니다. 장소에 마우스를 올리거나 탭하면 외곽선이 그려집니다. {focusId ? `${nameOf(focusId)}의 위치를 강조했습니다.` : '장소를 고르면 위치가 강조됩니다.'}</p>
      </div>
    </div>
  )

  return (
    <main className="planner">
      <header className="topbar">
        <div className="brand">⚓ {city.name} 여행 가이드</div>
        <div className="totals" aria-label="합계">
          <span className="pill">{step + 1}단계 {STEPS[step]}{step >= 1 ? `. ${dayIndex + 1}일차 / ${itinerary.days.length}일` : ''}</span>
          <span className="total" data-kind="cost" data-state={cost > budget ? 'over' : 'ok'}>비용 {formatWon(cost)} / {formatWon(budget)}</span>
          <span className="total" data-kind="stamina" data-state={sta.end < 0 ? 'over' : 'ok'}>
            {dayIndex + 1}일차 체력 {Math.round(sta.start)} → {Math.round(sta.end)}
          </span>
          <span className="total" data-kind="penalty" data-state={penaltyTotal > 0 ? 'warn' : 'ok'}>가점 +{totalBonus(itinerary, places)} 감점 {penaltyTotal}점{requiredPenalty(itinerary, guest) > 0 ? ' (필수 장소 포함)' : ''}</span>
        </div>
      </header>

      {guestPanel}

      <section className="planner-left" aria-label="일정 설계">
        {stepBar}
        {step === 0 && (
          <div className="day-step stacked">
            {nightsStep}
            {lodgingStep}
            <div className="panel dark map-panel">
              <h2 className="sub">미항 지도. {lodgeNight + 1}박 숙소 고르기</h2>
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
              <p className="map-legend">숙소 조각의 숫자는 박 번호입니다. 눌러서 {lodgeNight + 1}박 숙소를 정합니다. 색으로 칠해진 곳이 각각의 여행 장소입니다. 장소에 마우스를 올리거나 탭하면 외곽선이 그려집니다. 이동 시간은 지도 위 거리와 이동 수단으로 계산합니다.</p>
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
