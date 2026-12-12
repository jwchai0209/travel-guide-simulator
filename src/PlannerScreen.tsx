import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import ClockTable from './ClockTable'
import { minuteFromPoint } from './clockGeometry'
import { modeById, modes } from './data/transport'
import { distanceKm, zoneName } from './data/zones'
import {
  BUDGET_TOTAL, MAX_NIGHTS, MIN_NIGHTS, OUT_OF_HOURS_PENALTY, canSetMode, checkPlacement, dayFatigueParts, dayPenalty, dayRange, dayWarnings, endMinute,
  extensionMinutes, findSlot, formatMinute, formatWon, isInBestHours, isOverBudget, isUsedElsewhere, itineraryCostParts, legsOf, matchedTags,
  newPlacement, recommendFor, resizeItinerary, snap, sortedPlacements, stayMinutes, tagMatch, totalExtension, totalPenalty, travelMinutes,
} from './game/itinerary'
import { legCost, legFatigue, legMinutes } from './game/travel'
import type { Itinerary, PlaceCheck } from './game/itinerary'
import type { BudgetLevel, City, CostLevel, Guest, Place } from './data/types'

const COST_LABEL: Record<CostLevel, string> = { free: '무료', low: '낮음', medium: '중간', high: '높음' }
const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }
const NOTICE: Record<Exclude<PlaceCheck, 'ok'> | 'noslot' | 'mode', string> = {
  duplicate: '같은 날짜에 같은 장소를 두 번 넣을 수 없습니다.',
  used: '다른 날짜에 이미 배치한 장소입니다. 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있습니다.',
  range: '하루 24시간 밖으로 나가는 시각입니다.',
  overlap: '다른 장소와 겹치거나 이동 시간 때문에 배치할 수 없습니다. 장소와 장소 사이에는 구역 거리와 이동 수단에 따른 이동 시간이 필요합니다.',
  noslot: '이 날짜에 배치할 수 있는 빈 자리가 없습니다. 적합 시간대와 손님 소화 가능 구간을 모두 확인했습니다.',
  mode: '이 이동 수단은 이동 시간이 길어 다음 블록과 겹칩니다. 더 빠른 수단을 고르거나 블록 사이를 벌려 주세요.',
}
const CARD_DRAG_PIXELS = 5
const won = (n: number) => (n === 0 ? '무료' : formatWon(n))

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

function PlaceInfo({ p, guest }: { p: Place; guest: Guest }) {
  const hit = matchedTags(p, guest)
  return (
    <>
      <strong>{p.name}</strong>
      <span>
        <span className="tag zone">{zoneName(p.zoneId)}</span>
        {p.tags.map((t) => (
          <span key={t} className={hit.includes(t) ? 'tag pref' : 'tag'}>{t}{hit.includes(t) ? ' 선호' : ''}</span>
        ))}
        {' '}체류 {p.stayMinutes}분. 비용 {COST_LABEL[p.costLevel]}. 적합 {p.bestStartHour}시에서 {p.bestEndHour}시
      </span>
    </>
  )
}

export default function PlannerScreen({ guest, city, places, itinerary, onChange, onConfirm }: Props) {
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const [suggestAt, setSuggestAt] = useState<number | null>(null)
  const [legPick, setLegPick] = useState<string | null>(null)
  const [cardDrag, setCardDragState] = useState<CardDrag | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const cardDragRef = useRef<CardDrag | null>(null)
  const dropRef = useRef<(c: CardDrag) => void>(() => {})
  const suppressCardClick = useRef(false)

  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const day = itinerary.days[dayIndex]
  const setDay = (placements: typeof day.placements) =>
    onChange({ ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { placements } : d)) })
  const warnings = dayWarnings(day, guest, places)
  const range = dayRange(day)
  const costParts = itineraryCostParts(itinerary, guest, places)
  const cost = costParts.places + costParts.travel
  const match = tagMatch(itinerary, guest, places)
  const fatigue = dayFatigueParts(day, places)
  const fatigueTotal = fatigue.stay + fatigue.move
  const dragPlace = places.find((p) => p.id === cardDrag?.placeId)
  const legs = legsOf(day.placements, places)
  const openLeg = legs.find((l) => l.to.placeId === legPick) ?? null

  const setCardDrag = (c: CardDrag | null) => {
    cardDragRef.current = c
    setCardDragState(c)
  }
  const checkNew = (placeId: string, startMinute: number) => checkPlacement(itinerary, dayIndex, placeId, startMinute, places)

  const addPlacement = (placeId: string, startMinute: number) => {
    const check = checkNew(placeId, startMinute)
    if (check !== 'ok') return setNotice(`${NOTICE[check]} (${formatMinute(startMinute)})`)
    setDay([...day.placements, newPlacement(placeId, startMinute, places)])
    setNotice('')
    setSuggestAt(null)
  }
  // 카드를 한 번 누르면 적합 시간대의 가장 이른 빈 자리에 바로 배치한다.
  const autoPlace = (placeId: string) => {
    const place = places.find((p) => p.id === placeId)
    const slot = place ? findSlot(day, place, guest, places) : null
    if (slot === null) return setNotice(NOTICE.noslot)
    addPlacement(placeId, slot)
  }
  const update = (placeId: string, span: { startMinute: number; durationMinutes: number }) => {
    setDay(day.placements.map((pl) => (pl.placeId === placeId ? { ...pl, ...span } : pl)))
    setNotice('')
  }
  const remove = (placeId: string) => {
    setDay(day.placements.filter((pl) => pl.placeId !== placeId))
    setNotice('')
  }
  const reject = (reason: PlaceCheck) => {
    if (reason !== 'ok') setNotice(NOTICE[reason])
  }
  const openLegPicker = (toPlaceId: string) => {
    setLegPick(toPlaceId)
    setSuggestAt(null)
    setNotice('')
  }
  const openSuggest = (minute: number) => {
    setSuggestAt(minute)
    setLegPick(null)
  }
  // 이동 수단을 바꾼다. 새 이동 시간이 다음 블록과 겹치면 바꾸지 않고 안내한다.
  const chooseMode = (toPlaceId: string, modeId: string) => {
    if (!canSetMode(day, toPlaceId, modeId, places)) return setNotice(NOTICE.mode)
    setDay(day.placements.map((pl) => (pl.placeId === toPlaceId ? { ...pl, travelMode: modeId } : pl)))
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
        suppressCardClick.current = true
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
  const placedHere = (id: string) => day.placements.some((pl) => pl.placeId === id)
  const blocked = (id: string) => placedHere(id) || isUsedElsewhere(itinerary, dayIndex, id, places)
  const listed = [...places.filter((p) => !blocked(p.id)), ...places.filter((p) => blocked(p.id))]
  const suggestions = suggestAt === null ? [] : recommendFor(itinerary, dayIndex, suggestAt, guest, places)

  return (
    <main className="places planner">
      <section className="planner-left" aria-label="일정 설계">
        <h1>일정 설계. {city.name}</h1>
        <p className="dev-note">
          손님 {guest.name}. 소화 가능 {guest.earliestStart}시에서 {guest.latestEnd}시. 선호 태그 {guest.preferredTags.join(', ')}.
          예산 단계 {BUDGET_LABEL[guest.budgetLevel]}. 인원 {guest.partySize}명. 체력 {guest.stamina}.
        </p>

        <div className="row tabs-row">
          <div className="row tabs">
            {itinerary.days.map((d, i) => (
              <button
                key={i}
                type="button"
                className={i === dayIndex ? 'active' : ''}
                onClick={() => { setSelected(i); setNotice(''); setSuggestAt(null); setLegPick(null) }}
              >
                {i + 1}일차{dayWarnings(d, guest, places).length > 0 ? ' (경고)' : ''}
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
        </div>
        {itinerary.nights !== guest.desiredNights && (
          <p className="warn">희망 박수({guest.desiredNights}박)와 다릅니다. 이탈입니다.</p>
        )}

        <p className="dev-note">
          예상 총비용 {formatWon(cost)}. 장소 {formatWon(costParts.places)}, 이동 {formatWon(costParts.travel)}. 예산 {formatWon(BUDGET_TOTAL[guest.budgetLevel])}.
          선호 태그 {match.total}개 중 {match.matched}개 등장, {match.total === 0 ? 0 : Math.round((match.matched / match.total) * 100)}퍼센트.
          시간대 감점 합계 {totalPenalty(itinerary, places)}점. {dayIndex + 1}일차 {dayPenalty(day, places)}점.
        </p>
        {isOverBudget(itinerary, guest, places) && <p className="warn">예상 총비용이 예산을 넘습니다.</p>}
        <p className={fatigueTotal > guest.stamina ? 'warn' : 'dev-note'}>
          {dayIndex + 1}일차 체력 소모 {fatigueTotal}. 체류 {fatigue.stay}, 이동 {fatigue.move}. 손님 체력 {guest.stamina}.
          {fatigueTotal > guest.stamina ? ' 손님 체력을 넘었습니다.' : ''}
        </p>

        <ClockTable
          key={dayIndex}
          day={day}
          guest={guest}
          places={places}
          svgRef={svgRef}
          ghost={dragPlace && cardDrag?.moved && cardDrag.over !== null ? { place: dragPlace, start: cardDrag.over } : null}
          marker={suggestAt}
          checkNew={checkNew}
          onEmptyClick={openSuggest}
          onLegClick={openLegPicker}
          onRemove={remove}
          onUpdate={update}
          onInvalid={reject}
        />
        {notice && <p className="warn notice" role="alert">{notice}</p>}

        <p className="dev-note">
          {range
            ? `${dayIndex + 1}일차 집결 ${formatMinute(range.start)}. 해산 ${formatMinute(range.end)}. 체류 ${stayMinutes(day)}분, 이동 ${travelMinutes(day, places)}분.`
            : `${dayIndex + 1}일차는 배치한 장소가 없어 집결과 해산이 없습니다.`}
          {' '}집결은 가장 이른 블록 시작 30분 전, 해산은 가장 늦은 블록이 끝나는 시각으로 자동 계산합니다.
        </p>
        {warnings.map((w) => <p key={w} className="warn">{w}</p>)}

        <p className="dev-note">
          0시가 위쪽이고 12시가 아래쪽이며 시간은 시계 방향으로 흐릅니다. 어두운 부분은 23시부터 6시까지입니다.
          바깥 띠는 손님 소화 가능 구간, 안쪽 띠는 집결부터 해산까지, 회색 구간은 이동 시간입니다.
          회색 이동 구간을 누르면 이동 수단을 고를 수 있습니다. 기본은 대중교통이고 구역 사이 거리와 수단 속도로 이동 시간이 달라집니다.
          주황색은 시간대 감점이고 빨간색은 놓을 수 없는 위치입니다.
          오른쪽 장소 카드를 한 번 누르면 적합 시간대의 가장 이른 빈 자리에 배치하고, 시간표로 끌어 놓으면 그 위치에 배치합니다.
          시간표의 빈 곳을 누르면 그 시각에 맞는 장소를 추천합니다.
          블록은 짧게 누르면 제거하고, 끌면 옮기고, 양 끝의 동그란 손잡이를 끌면 길이를 조절합니다. 연장 합계 {totalExtension(itinerary, places)}분.
        </p>

        <ol className="plan">
          {day.placements.length === 0 && <li>배치한 장소가 없습니다.</li>}
          {sortedPlacements(day).map((pl) => {
            const p = places.find((x) => x.id === pl.placeId)
            const leg = legs.find((l) => l.to.placeId === pl.placeId)
            return p && (
              <li key={pl.placeId}>
                <strong>{p.name}</strong>
                <span>
                  {formatMinute(pl.startMinute)}부터 {formatMinute(endMinute(pl))}까지.
                  {extensionMinutes(pl, places) > 0 ? ` 연장 ${extensionMinutes(pl, places)}분.` : ''}
                  {isInBestHours(pl, places) ? ' 적합.' : ` 시간대 감점 ${OUT_OF_HOURS_PENALTY}점.`}
                  {leg ? ` ${leg.fromPlace.name}에서 ${modeById(leg.mode).name}로 ${leg.minutes}분 이동.` : ''}
                </span>
                {leg && <button type="button" onClick={() => openLegPicker(pl.placeId)}>이동 수단</button>}
                <button type="button" onClick={() => remove(pl.placeId)}>제거</button>
              </li>
            )
          })}
        </ol>

        <button type="button" onClick={onConfirm}>일정 확정</button>
      </section>

      <aside className="planner-right" aria-label="장소 카드 목록">
        {openLeg && (
          <section className="suggest" aria-live="polite">
            <h2 className="sub">이동 수단</h2>
            <p className="dev-note">
              {openLeg.fromPlace.name}에서 {openLeg.toPlace.name}으로. {zoneName(openLeg.fromPlace.zoneId)}에서 {zoneName(openLeg.toPlace.zoneId)},
              거리 {distanceKm(openLeg.fromPlace.zoneId, openLeg.toPlace.zoneId)}킬로미터.
              블록 사이 간격 {openLeg.to.startMinute - endMinute(openLeg.from)}분.
            </p>
            <ul>
              {modes.map((m) => {
                const minutes = legMinutes(openLeg.fromPlace, openLeg.toPlace, m.id)
                const fits = canSetMode(day, openLeg.to.placeId, m.id, places)
                return (
                  <li key={m.id} className={m.id === openLeg.mode ? 'picked' : ''}>
                    <strong>{m.name}{m.id === openLeg.mode ? ' (선택됨)' : ''}</strong>
                    <span>
                      이동 {minutes}분. 비용 {won(legCost(openLeg.fromPlace, openLeg.toPlace, m.id, guest.partySize))}
                      {m.dayFixedCost > 0 ? `, 하루 고정비 ${formatWon(m.dayFixedCost)}(그날 한 번만)` : ''}.
                      체력 소모 {legFatigue(openLeg.fromPlace, openLeg.toPlace, m.id)}.
                      {fits ? '' : ' 다음 블록과 겹쳐 고를 수 없습니다.'}
                    </span>
                    <button type="button" onClick={() => chooseMode(openLeg.to.placeId, m.id)}>이 수단으로 이동</button>
                  </li>
                )
              })}
            </ul>
            <button type="button" onClick={() => setLegPick(null)}>닫기</button>
          </section>
        )}

        {suggestAt !== null && (
          <section className="suggest" aria-live="polite">
            <h2 className="sub">{formatMinute(suggestAt)}에 배치할 장소</h2>
            {suggestions.length === 0 ? (
              <p className="warn">이 시각에 배치할 수 있는 장소가 없습니다.</p>
            ) : (
              <ul>
                {suggestions.map(({ place, inBest, matched }) => (
                  <li key={place.id}>
                    <PlaceInfo p={place} guest={guest} />
                    <span>{inBest ? '적합 시간대입니다.' : '적합 시간대 밖입니다.'}{matched > 0 ? ` 선호 태그 ${matched}개가 겹칩니다.` : ''}</span>
                    <button type="button" onClick={() => addPlacement(place.id, suggestAt)}>여기에 배치</button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={() => setSuggestAt(null)}>닫기</button>
          </section>
        )}

        <h2 className="sub">장소 목록</h2>
        <ul className="cards">
          {listed.map((p) => {
            const here = placedHere(p.id)
            const off = blocked(p.id)
            return (
              <li
                key={p.id}
                className={`${off ? 'placed' : 'draggable'} ${cardDrag?.moved && cardDrag.placeId === p.id ? 'lifted' : ''}`}
                onPointerDown={(e) => { if (!off && e.pointerType !== 'touch') startCardDrag(e, p.id) }}
                onClick={() => {
                  if (suppressCardClick.current) {
                    suppressCardClick.current = false
                    return
                  }
                  if (!off) autoPlace(p.id)
                }}
              >
                <PlaceInfo p={p} guest={guest} />
                {!off && (
                  <span className="grip" aria-hidden="true" onPointerDown={(e) => { e.stopPropagation(); startCardDrag(e, p.id) }}>끌기</span>
                )}
                <button type="button" disabled={off}>{here ? '배치됨' : off ? '다른 날 배치됨' : '자동 배치'}</button>
              </li>
            )
          })}
        </ul>
      </aside>

      {cardDrag?.moved && dragPlace && (
        <div className="drag-ghost" style={{ left: cardDrag.x + 14, top: cardDrag.y + 14 }}>{dragPlace.name}</div>
      )}
    </main>
  )
}
