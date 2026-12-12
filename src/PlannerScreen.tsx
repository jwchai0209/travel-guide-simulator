import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import ClockTable from './ClockTable'
import Gauge from './Gauge'
import SuggestTooltip from './SuggestTooltip'
import { minuteFromPoint } from './clockGeometry'
import { AIRPORT_TRANSFER_MINUTES, DEPARTURE_LEAD_MINUTES, lodgings, nightCost } from './data/lodgings'
import { placeImageUrl } from './data/placeImages'
import { modeById, modes } from './data/transport'
import { distanceKm, zoneName, zoneTone } from './data/zones'
import {
  BUDGET_TOTAL, MAX_NIGHTS, MIN_NIGHTS, canSetMode, checkPlacement, dayBounds, dayFatigueParts, dayLegs, dayPenalty, dayRange, dayWarnings, endMinute, findSlot,
  formatMinute, formatWon, isOverBudget, isUsedElsewhere, itineraryCostParts, lodgingCost, lodgingOf, matchedTags, newPlacement, recommendFor, resizeItinerary,
  snap, sortedPlacements, stayMinutes, tagMatch, totalExtension, totalPenalty, travelFromLast, travelMinutes,
} from './game/itinerary'
import { legCost, legFatigue, legMinutes } from './game/travel'
import type { Itinerary, PlaceCheck } from './game/itinerary'
import type { BudgetLevel, City, CostLevel, Guest, LodgingGrade, Place } from './data/types'

const COST_LABEL: Record<CostLevel, string> = { free: '무료', low: '낮음', medium: '중간', high: '높음' }
const GRADE_LABEL: Record<LodgingGrade, string> = { low: '낮음', medium: '중간', high: '높음' }
const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }
const NOTICE: Record<Exclude<PlaceCheck, 'ok' | 'flight'> | 'noslot' | 'mode', string> = {
  duplicate: '같은 날짜에 같은 장소를 두 번 넣을 수 없습니다.',
  used: '다른 날짜에 이미 배치한 장소입니다. 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있습니다.',
  range: '하루 24시간 밖으로 나가거나, 숙소 출발이나 복귀 이동이 하루 밖으로 나갑니다.',
  overlap: '다른 장소와 겹치거나 이동 시간 때문에 배치할 수 없습니다. 장소와 장소 사이에는 구역 거리와 이동 수단에 따른 이동 시간이 필요합니다.',
  noslot: '이 날짜에 배치할 수 있는 빈 자리가 없습니다. 적합 시간대와 손님 소화 가능 구간과 비행기 시간을 모두 확인했습니다.',
  mode: '이 이동 수단은 이동 시간이 길어 다음 블록이나 비행기 시간과 겹칩니다. 더 빠른 수단을 고르거나 블록 사이를 벌려 주세요.',
}
const CARD_DRAG_PIXELS = 5
const won = (n: number) => (n === 0 ? '무료' : formatWon(n))
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
const shortName = (name: string) => name.replace(/^미항 /, '')

// 장소 카드를 끌고 있는 상태. over는 시간표 위에 있을 때 놓일 시작 시각이다.
interface CardDrag {
  placeId: string
  sx: number
  sy: number
  x: number
  y: number
  moved: boolean
  over: number | null
}

interface Props {
  guest: Guest
  city: City
  places: Place[]
  itinerary: Itinerary
  onChange: (it: Itinerary) => void
  onConfirm: () => void
}

export default function PlannerScreen({ guest, city, places, itinerary, onChange, onConfirm }: Props) {
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const [suggest, setSuggest] = useState<{ minute: number; x: number; y: number } | null>(null)
  const [legPick, setLegPick] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [cardDrag, setCardDragState] = useState<CardDrag | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const cardDragRef = useRef<CardDrag | null>(null)
  const dropRef = useRef<(c: CardDrag) => void>(() => {})
  const suppressCardClick = useRef(false)

  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const day = itinerary.days[dayIndex]
  const lodging = lodgingOf(itinerary)
  const bounds = dayBounds(itinerary, dayIndex)
  const setDay = (patch: Partial<typeof day>) =>
    onChange({ ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { ...d, ...patch } : d)) })
  const warnings = dayWarnings(itinerary, dayIndex, guest, places)
  const range = dayRange(itinerary, dayIndex, places)
  const costParts = itineraryCostParts(itinerary, guest, places)
  const cost = costParts.places + costParts.travel + costParts.lodging
  const budget = BUDGET_TOTAL[guest.budgetLevel]
  const match = tagMatch(itinerary, guest, places)
  const fatigue = dayFatigueParts(itinerary, dayIndex, places)
  const fatigueTotal = fatigue.stay + fatigue.move
  const penaltyTotal = totalPenalty(itinerary, places)
  const dragPlace = places.find((p) => p.id === cardDrag?.placeId)
  const legs = dayLegs(itinerary, dayIndex, places)
  const openLeg = legs.find((l) => l.key === legPick) ?? null

  // 비행기 시간에 걸려 배치할 수 없을 때 보이는 안내. 날짜에 맞는 기준 시각을 알려 준다.
  const flightNotice =
    dayIndex === 0
      ? `비행기 도착(${clock(itinerary.arrival)}) 뒤 공항에서 숙소까지 ${AIRPORT_TRANSFER_MINUTES}분이 걸려서, ${formatMinute(bounds.from)} 전에는 숙소를 나설 수 없습니다. 첫 장소는 숙소 출발 이동까지 넣어 그 뒤에 시작해야 합니다.`
      : `비행기 출발(${clock(itinerary.departure)}) ${DEPARTURE_LEAD_MINUTES / 60}시간 전인 ${formatMinute(bounds.to)}까지 숙소로 돌아와야 합니다. 마지막 장소는 복귀 이동까지 넣어 그 전에 끝나야 합니다.`
  const noticeFor = (reason: Exclude<PlaceCheck, 'ok'>) => (reason === 'flight' ? flightNotice : NOTICE[reason])

  const setCardDrag = (c: CardDrag | null) => {
    cardDragRef.current = c
    setCardDragState(c)
  }
  const checkNew = (placeId: string, startMinute: number) => checkPlacement(itinerary, dayIndex, placeId, startMinute, places)

  const addPlacement = (placeId: string, startMinute: number) => {
    const check = checkNew(placeId, startMinute)
    if (check !== 'ok') return setNotice(`${noticeFor(check)} (${formatMinute(startMinute)})`)
    setDay({ placements: [...day.placements, newPlacement(placeId, startMinute, places)] })
    setNotice('')
    setSuggest(null)
  }
  // 카드를 한 번 누르면 적합 시간대의 가장 이른 빈 자리에 바로 배치한다.
  const autoPlace = (placeId: string) => {
    const place = places.find((p) => p.id === placeId)
    const slot = place ? findSlot(itinerary, dayIndex, place, guest, places) : null
    if (slot === null) return setNotice(NOTICE.noslot)
    addPlacement(placeId, slot)
  }
  const update = (placeId: string, span: { startMinute: number; durationMinutes: number }) => {
    setDay({ placements: day.placements.map((pl) => (pl.placeId === placeId ? { ...pl, ...span } : pl)) })
    setNotice('')
  }
  const remove = (placeId: string) => {
    setDay({ placements: day.placements.filter((pl) => pl.placeId !== placeId) })
    setNotice('')
  }
  const reject = (reason: PlaceCheck) => {
    if (reason !== 'ok') setNotice(noticeFor(reason))
  }
  const openLegPicker = (legKey: string) => {
    setLegPick(legKey)
    setSuggest(null)
    setNotice('')
  }
  // 빈 구간을 누르면 그 시각에 맞는 추천 툴팁을 연다. 비행기 블록 위를 누르면 안내만 보인다.
  const openSuggest = (minute: number, x: number, y: number) => {
    if (minute < bounds.from || minute >= bounds.to) return setNotice(flightNotice)
    setSuggest({ minute, x, y })
    setLegPick(null)
    setNotice('')
  }
  const closeSuggest = useCallback(() => setSuggest(null), [])
  // 이동 수단을 바꾼다. 새 이동 시간이 다음 블록이나 비행기 시간과 겹치면 바꾸지 않고 안내한다.
  const chooseMode = (legKey: string, modeId: string) => {
    if (!canSetMode(itinerary, dayIndex, legKey, modeId, places)) return setNotice(NOTICE.mode)
    const leg = legs.find((l) => l.key === legKey)
    if (!leg) return
    if (leg.kind === 'return') setDay({ returnMode: modeId })
    else setDay({ placements: day.placements.map((pl) => (pl.placeId === leg.to!.placeId ? { ...pl, travelMode: modeId } : pl)) })
    setNotice('')
  }
  const changeLodging = (lodgingId: string) => {
    onChange({ ...itinerary, lodgingId })
    setNotice('')
  }

  // 카드를 시간표에 놓았을 때. 겹치면 배치하지 않고 안내만 보인다. 카드는 목록에서 움직이지 않았으므로 제자리에 있다.
  useEffect(() => {
    dropRef.current = (c) => {
      if (c.over !== null) addPlacement(c.placeId, c.over)
    }
  })

  const startCardDrag = (e: PointerEvent, placeId: string) => {
    setCardDrag({ placeId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false, over: null })
  }

  const dragging = cardDrag !== null
  useEffect(() => {
    if (!dragging) return
    const move = (e: globalThis.PointerEvent) => {
      const c = cardDragRef.current
      if (!c) return
      const moved = c.moved || Math.hypot(e.clientX - c.sx, e.clientY - c.sy) > CARD_DRAG_PIXELS
      let over: number | null = null
      if (moved && svgRef.current) {
        const p = minuteFromPoint(svgRef.current.getBoundingClientRect(), e.clientX, e.clientY)
        over = p.inside ? snap(p.minute) % 1440 : null
      }
      const next = { ...c, x: e.clientX, y: e.clientY, moved, over }
      cardDragRef.current = next
      setCardDragState(next)
    }
    const up = () => {
      const c = cardDragRef.current
      cardDragRef.current = null
      setCardDragState(null)
      if (c?.moved) {
        // 카드 위에서 손을 떼면 브라우저가 카드에 클릭을 보내므로 그 클릭은 무시한다. 시간표 위에서 떼면 클릭이 카드에 가지 않아
        // 표시가 남으므로, 곧바로 지워서 다음 카드 클릭이 삼켜지지 않게 한다.
        suppressCardClick.current = true
        window.setTimeout(() => { suppressCardClick.current = false }, 50)
        dropRef.current(c)
      }
    }
    const cancel = () => {
      cardDragRef.current = null
      setCardDragState(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [dragging])

  // 현재 날짜에 배치했거나, 다른 날짜에 배치했고 맛집이 아닌 장소는 딤드 처리하고 목록 맨 아래로 보낸다.
  const placementOf = (id: string) => day.placements.find((pl) => pl.placeId === id)
  const blocked = (id: string) => placementOf(id) !== undefined || isUsedElsewhere(itinerary, dayIndex, id, places)
  const listed = [...places.filter((p) => !blocked(p.id)), ...places.filter((p) => blocked(p.id))]
  const suggestions = suggest ? recommendFor(itinerary, dayIndex, suggest.minute, guest, places) : []

  // 시간표에 보이는 미리보기. 카드를 끌고 있으면 끄는 위치, 아니면 마우스를 올리거나 초점이 간 카드의 자동 배치 위치이다.
  const hoverPlace = places.find((p) => p.id === hoverId)
  const hoverSlot = hoverPlace && !blocked(hoverPlace.id) ? findSlot(itinerary, dayIndex, hoverPlace, guest, places) : null
  const ghost =
    dragPlace && cardDrag?.moved && cardDrag.over !== null
      ? { place: dragPlace, start: cardDrag.over }
      : !dragging && hoverPlace && hoverSlot !== null
        ? { place: hoverPlace, start: hoverSlot }
        : null

  const endName = (e: { id: string; name: string }) => (e.id === lodging.id ? `숙소(${e.name})` : e.name)

  return (
    <main className="planner">
      <header className="topbar">
        <div className="brand">⚓ {city.name} 여행 가이드</div>
        <div className="totals" aria-label="합계">
          <span className="pill">{dayIndex + 1}일차 / {itinerary.days.length}일, 일정 설계</span>
          <span className="total" data-kind="cost" data-state={cost > budget ? 'over' : 'ok'}>비용 {formatWon(cost)} / {formatWon(budget)}</span>
          <span className="total" data-kind="stamina" data-state={fatigueTotal > guest.stamina ? 'over' : 'ok'}>
            {dayIndex + 1}일차 체력 {fatigueTotal} / {guest.stamina}
          </span>
          <span className="total" data-kind="penalty" data-state={penaltyTotal > 0 ? 'warn' : 'ok'}>감점 {penaltyTotal}점</span>
        </div>
      </header>

      <section className="planner-left" aria-label="일정 설계">
        <div className="panel dark clock-panel">
          <div className="tabs-row">
            <div className="tabs">
              {itinerary.days.map((_d, i) => (
                <button
                  key={i}
                  type="button"
                  className={i === dayIndex ? 'active' : ''}
                  onClick={() => { setSelected(i); setNotice(''); setSuggest(null); setLegPick(null) }}
                >
                  {i + 1}일차{dayWarnings(itinerary, i, guest, places).length > 0 ? ' (경고)' : ''}
                </button>
              ))}
            </div>
            <label className="field">
              박수{' '}
              <select value={itinerary.nights} onChange={(e) => onChange(resizeItinerary(itinerary, Number(e.target.value)))}>
                {Array.from({ length: MAX_NIGHTS - MIN_NIGHTS + 1 }, (_, i) => MIN_NIGHTS + i).map((n) => (
                  <option key={n} value={n}>{n}박 {n + 1}일</option>
                ))}
              </select>
            </label>
            <button type="button" className="help-button" aria-expanded={help} aria-controls="planner-help" onClick={() => setHelp(!help)}>
              도움말
            </button>
          </div>
          {itinerary.nights !== guest.desiredNights && (
            <p className="warn">희망 박수({guest.desiredNights}박)와 다릅니다. 이탈입니다.</p>
          )}
          {help && (
            <div id="planner-help" className="help">
              <p>0시가 위쪽이고 12시가 아래쪽이며 시간은 시계 방향으로 흐릅니다. 어두운 부분은 23시부터 6시까지입니다.</p>
              <p>
                첫날은 비행기 도착 시각에 공항에서 숙소까지 {AIRPORT_TRANSFER_MINUTES}분을 더한 뒤부터, 마지막날은 비행기 출발 {DEPARTURE_LEAD_MINUTES / 60}시간 전 숙소 출발 시각 전까지만 일정을 넣을 수 있습니다.
                그 밖의 시간은 비행기 블록으로 막혀 있습니다. 박수를 바꾸면 첫날과 마지막날 기준이 다시 적용됩니다.
              </p>
              <p>
                바깥 띠는 손님 소화 가능 구간이고, 안쪽 띠는 집결부터 해산까지입니다. 집결은 숙소를 나서는 시각이고 해산은 숙소에 돌아오는 시각입니다.
                하루의 첫 장소 앞에는 숙소에서 가는 이동이, 마지막 장소 뒤에는 숙소로 돌아가는 이동이 붙습니다.
              </p>
              <p>블록 색은 구역을 나타냅니다. 항구는 바다색, 구도심은 붉은색, 해변은 초록, 언덕은 주황입니다. 줄무늬가 있는 블록은 시간대 감점이고, 엇갈린 줄무늬는 놓을 수 없는 위치입니다.</p>
              <p>회색 구간은 이동 시간입니다. 누르면 이동 수단을 고를 수 있습니다. 기본은 대중교통이고 구역 사이 거리와 수단 속도로 이동 시간이 달라집니다.</p>
              <p>
                오른쪽 장소 카드를 한 번 누르면 적합 시간대의 가장 이른 빈 자리에 배치하고, 시간표로 끌어 놓으면 그 위치에 배치합니다. 카드에 마우스를 올리면 자동 배치 위치를 미리 보여 줍니다.
                시간표의 빈 곳을 누르면 누른 자리 근처에 그 시각에 맞는 추천 장소 네 곳이 뜨고, 전체보기로 배치할 수 있는 모든 장소를 볼 수 있습니다.
              </p>
              <p>블록은 짧게 누르면 제거하고, 끌면 옮기고, 양 끝의 동그란 손잡이를 끌면 길이를 조절합니다. 연장 합계 {totalExtension(itinerary, places)}분.</p>
            </div>
          )}

          <ClockTable
            key={dayIndex}
            itinerary={itinerary}
            dayIndex={dayIndex}
            guest={guest}
            places={places}
            svgRef={svgRef}
            dayLabel={`${dayIndex + 1}일차`}
            penalty={dayPenalty(day, places)}
            ghost={ghost}
            marker={suggest?.minute ?? null}
            checkNew={checkNew}
            onEmptyClick={openSuggest}
            onLegClick={openLegPicker}
            onRemove={remove}
            onUpdate={update}
            onInvalid={reject}
          />
          {notice && <p className="warn notice" role="alert">{notice}</p>}

          <ol className="plan chips" aria-label={`${dayIndex + 1}일차 일정 요약`}>
            {day.placements.length === 0 && <li className="chip-empty">배치한 장소가 없습니다.</li>}
            {sortedPlacements(day).map((pl) => {
              const p = places.find((x) => x.id === pl.placeId)
              const leg = legs.find((l) => l.to?.placeId === pl.placeId)
              return p && (
                <li key={pl.placeId} className={`chip tone-${zoneTone(p.zoneId)}`} title={`${p.name}, ${formatMinute(pl.startMinute)}부터 ${formatMinute(endMinute(pl))}까지`}>
                  <span className="chip-text">{shortName(p.name)} {clock(pl.startMinute)}</span>
                  {leg && (
                    <button type="button" className="chip-button" aria-label={`이동 수단. ${endName(leg.fromPlace)}에서 ${modeById(leg.mode).name}로 ${leg.minutes}분 이동`} onClick={() => openLegPicker(leg.key)}>
                      {modeById(leg.mode).name.slice(0, 2)}
                    </button>
                  )}
                  <button type="button" className="chip-button" aria-label={`제거. ${p.name}`} onClick={() => remove(pl.placeId)}>✕</button>
                </li>
              )
            })}
            {range && legs.some((l) => l.kind === 'return') && (
              <li className="chip home" title={`숙소 도착 ${formatMinute(range.end)}`}>
                <span className="chip-text">숙소 도착 {clock(range.end)}</span>
                <button
                  type="button"
                  className="chip-button"
                  aria-label={`이동 수단. ${legs.find((l) => l.kind === 'return')!.fromPlace.name}에서 숙소로 ${modeById(legs.find((l) => l.kind === 'return')!.mode).name}로 ${legs.find((l) => l.kind === 'return')!.minutes}분 이동`}
                  onClick={() => openLegPicker('return')}
                >
                  {modeById(legs.find((l) => l.kind === 'return')!.mode).name.slice(0, 2)}
                </button>
              </li>
            )}
          </ol>
          <p className="day-line">
            {range
              ? `${dayIndex + 1}일차 집결(숙소 출발) ${formatMinute(range.start)}, 해산(숙소 도착) ${formatMinute(range.end)}. 체류 ${stayMinutes(day)}분, 이동 ${travelMinutes(itinerary, dayIndex, places)}분.`
              : `${dayIndex + 1}일차는 배치한 장소가 없어 집결과 해산이 없습니다.`}
          </p>
          {warnings.map((w) => <p key={w} className="warn">{w}</p>)}
          {isOverBudget(itinerary, guest, places) && <p className="warn">예상 총비용이 예산을 넘습니다.</p>}
        </div>
      </section>

      <aside className="planner-right" aria-label="손님과 장소 카드">
        <section className="panel cream guest-panel" aria-label="손님">
          <div className="guest-head">
            <div className="guest-icon" aria-hidden="true">{guest.icon}</div>
            <div>
              <div className="guest-title">{guest.name} 손님, {guest.partySize}명</div>
              <div className="guest-sub">선호 {guest.preferredTags.join(', ')}. 예산 단계 {BUDGET_LABEL[guest.budgetLevel]}. 소화 가능 {guest.earliestStart}시에서 {guest.latestEnd}시.</div>
              <div className="guest-sub flight-note">첫날 도착 {clock(itinerary.arrival)}, 마지막날 출발 {clock(itinerary.departure)}.</div>
            </div>
          </div>
          <label className="lodging-row">
            <span className="lodging-label">숙소</span>
            <select aria-label="숙소" value={itinerary.lodgingId} onChange={(e) => changeLodging(e.target.value)}>
              {lodgings.map((l) => (
                <option key={l.id} value={l.id}>{l.icon} {l.name}</option>
              ))}
            </select>
          </label>
          <div className="lodging-note">
            {zoneName(lodging.zoneId)} 구역, 등급 {GRADE_LABEL[lodging.grade]}, 1박 {formatWon(nightCost(lodging))}. {itinerary.nights}박 합계 {formatWon(lodgingCost(itinerary))}.
          </div>
          <div className="gauges">
            <Gauge label="체력" value={fatigueTotal} max={guest.stamina} text={`${fatigueTotal} / ${guest.stamina}`} note={`${dayIndex + 1}일차 체류 ${fatigue.stay}, 이동 ${fatigue.move}`} />
            <Gauge
              label="예산"
              value={cost}
              max={budget}
              text={`${formatWon(cost)} / ${formatWon(budget)}`}
              note={`장소 ${formatWon(costParts.places)}, 이동 ${formatWon(costParts.travel)}, 숙소 ${formatWon(costParts.lodging)}`}
            />
            <Gauge label="태그 매칭" good value={match.matched} max={match.total} text={`${match.matched} / ${match.total}`} />
          </div>
        </section>

        {openLeg && (
          <section className="suggest" aria-live="polite">
            <h2 className="sub">이동 수단</h2>
            <p className="dev-note">
              {endName(openLeg.fromPlace)}에서 {endName(openLeg.toPlace)}으로. {zoneName(openLeg.fromPlace.zoneId)}에서 {zoneName(openLeg.toPlace.zoneId)},
              거리 {distanceKm(openLeg.fromPlace.zoneId, openLeg.toPlace.zoneId)}킬로미터.
              여유 {openLeg.kind === 'depart' ? openLeg.to!.startMinute - bounds.from : openLeg.kind === 'return' ? bounds.to - endMinute(openLeg.from!) : openLeg.to!.startMinute - endMinute(openLeg.from!)}분.
            </p>
            <ul>
              {modes.map((m) => {
                const minutes = legMinutes(openLeg.fromPlace, openLeg.toPlace, m.id)
                const fits = canSetMode(itinerary, dayIndex, openLeg.key, m.id, places)
                return (
                  <li key={m.id} className={m.id === openLeg.mode ? 'picked' : ''}>
                    <strong>{m.name}{m.id === openLeg.mode ? ' (선택됨)' : ''}</strong>
                    <span>
                      이동 {minutes}분. 비용 {won(legCost(openLeg.fromPlace, openLeg.toPlace, m.id, guest.partySize))}
                      {m.dayFixedCost > 0 ? `, 하루 고정비 ${formatWon(m.dayFixedCost)}(그날 한 번만)` : ''}.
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

        <h2 className="sub list-title">장소 목록</h2>
        <ul className="cards">
          {listed.map((p) => {
            const placement = placementOf(p.id)
            const off = blocked(p.id)
            const tone = zoneTone(p.zoneId)
            const hit = matchedTags(p, guest)
            const url = placeImageUrl(p)
            const toHere = off ? null : travelFromLast(itinerary, dayIndex, p, places)
            return (
              <li
                key={p.id}
                className={`card tone-${tone} ${off ? 'placed' : 'draggable'} ${cardDrag?.moved && cardDrag.placeId === p.id ? 'lifted' : ''}`}
                onPointerDown={(e) => {
                  suppressCardClick.current = false
                  if (!off && e.pointerType !== 'touch') startCardDrag(e, p.id)
                }}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHoverId(p.id) }}
                onPointerLeave={() => setHoverId(null)}
                onFocus={() => setHoverId(p.id)}
                onBlur={() => setHoverId(null)}
                onClick={() => {
                  if (suppressCardClick.current) {
                    suppressCardClick.current = false
                    return
                  }
                  if (!off) autoPlace(p.id)
                }}
              >
                <div className="card-art" aria-hidden="true">
                  {url ? <img src={url} alt="" loading="lazy" /> : <span className="card-emoji">{p.icon}</span>}
                  <span className="tag zone">{zoneName(p.zoneId)}</span>
                  {off && <span className="placed-badge">배치됨</span>}
                </div>
                <div className="card-body">
                  <strong>{p.name}</strong>
                  <div className="card-sub">
                    {placement ? (
                      <span className="placed-note">배치됨 {clock(placement.startMinute)}</span>
                    ) : off ? (
                      <span className="placed-note">다른 날 배치됨</span>
                    ) : (
                      <>
                        <span>{p.stayMinutes}분</span>
                        {p.tags.map((t) => <span key={t} className={hit.includes(t) ? 'tag pref' : 'tag'}>{t}{hit.includes(t) ? ' 선호' : ''}</span>)}
                      </>
                    )}
                  </div>
                  {!off && <div className="card-meta">비용 {COST_LABEL[p.costLevel]}. 적합 {p.bestStartHour}시에서 {p.bestEndHour}시</div>}
                  {toHere && (
                    <div className="card-travel">
                      {toHere.fromName}에서 {modeById('transit').name} {toHere.minutes}분
                    </div>
                  )}
                </div>
                <div className="card-actions">
                  {!off && <span className="grip" aria-hidden="true" onPointerDown={(e) => { e.stopPropagation(); suppressCardClick.current = false; startCardDrag(e, p.id) }}>끌기</span>}
                  <button type="button" disabled={off}>{placement ? '배치됨' : off ? '다른 날 배치됨' : '자동 배치'}</button>
                </div>
              </li>
            )
          })}
        </ul>
        <button type="button" className="cta" onClick={onConfirm}>일정 확정 ▶</button>
      </aside>

      {suggest && (
        <SuggestTooltip
          key={`${suggest.minute}-${suggest.x}-${suggest.y}`}
          minute={suggest.minute}
          x={suggest.x}
          y={suggest.y}
          items={suggestions}
          onPick={(id) => addPlacement(id, suggest.minute)}
          onClose={closeSuggest}
        />
      )}

      {cardDrag?.moved && dragPlace && (
        <div className="drag-ghost" style={{ left: cardDrag.x + 14, top: cardDrag.y + 14 }}>{dragPlace.name}</div>
      )}
    </main>
  )
}
