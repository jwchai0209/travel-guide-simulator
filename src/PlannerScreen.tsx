import { useCallback, useRef, useState } from 'react'
import ClockTable from './ClockTable'
import Gauge from './Gauge'
import SuggestTooltip from './SuggestTooltip'
import { tickets } from './data/flights'
import { AIRPORT_TRANSFER_MINUTES, DEPARTURE_LEAD_MINUTES, lodgings, nightCost } from './data/lodgings'
import { modeById, modes } from './data/transport'
import { distanceKm, zoneName, zoneTone } from './data/zones'
import {
  BUDGET_TOTAL, MAX_NIGHTS, MIN_NIGHTS, canSetMode, checkPlacement, dayBounds, dayFatigueParts, dayLegs, dayPenalty, dayRange, dayWarnings, endMinute,
  flightCost, formatMinute, formatWon, isOverBudget, itineraryCostParts, lodgingCost, lodgingOf, newPlacement, recommendFor, resizeItinerary,
  sortedPlacements, stayMinutes, tagMatch, ticketOf, totalExtension, totalPenalty, travelMinutes,
} from './game/itinerary'
import { legCost, legFatigue, legMinutes } from './game/travel'
import type { Itinerary, PlaceCheck } from './game/itinerary'
import type { BudgetLevel, City, Guest, LodgingGrade, Place, TicketGrade } from './data/types'

const GRADE_LABEL: Record<LodgingGrade, string> = { low: '낮음', medium: '중간', high: '높음' }
const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }
const NOTICE: Record<Exclude<PlaceCheck, 'ok' | 'flight'> | 'mode', string> = {
  duplicate: '같은 날짜에 같은 장소를 두 번 넣을 수 없습니다.',
  used: '다른 날짜에 이미 배치한 장소입니다. 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있습니다.',
  range: '하루 24시간 밖으로 나가거나, 숙소 출발이나 복귀 이동이 하루 밖으로 나갑니다.',
  overlap: '다른 장소와 겹치거나 이동 시간 때문에 배치할 수 없습니다. 장소와 장소 사이에는 구역 거리와 이동 수단에 따른 이동 시간이 필요합니다.',
  mode: '이 이동 수단은 이동 시간이 길어 다음 블록이나 비행기 시간과 겹칩니다. 더 빠른 수단을 고르거나 블록 사이를 벌려 주세요.',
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
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const [suggest, setSuggest] = useState<{ minute: number; x: number; y: number } | null>(null)
  const [legPick, setLegPick] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const day = itinerary.days[dayIndex]
  const lodging = lodgingOf(itinerary)
  const ticket = ticketOf(itinerary)
  const bounds = dayBounds(itinerary, dayIndex)
  const setDay = (patch: Partial<typeof day>) =>
    onChange({ ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { ...d, ...patch } : d)) })
  const warnings = dayWarnings(itinerary, dayIndex, guest, places)
  const range = dayRange(itinerary, dayIndex, places)
  const costParts = itineraryCostParts(itinerary, guest, places)
  const cost = costParts.places + costParts.travel + costParts.lodging + costParts.flight
  const budget = BUDGET_TOTAL[guest.budgetLevel]
  const match = tagMatch(itinerary, guest, places)
  const fatigue = dayFatigueParts(itinerary, dayIndex, places)
  const fatigueTotal = fatigue.stay + fatigue.move
  const penaltyTotal = totalPenalty(itinerary, places)
  const legs = dayLegs(itinerary, dayIndex, places)
  const openLeg = legs.find((l) => l.key === legPick) ?? null
  const returnLeg = legs.find((l) => l.kind === 'return')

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
  // 티켓을 바꿔도 기존 일정은 지우지 않는다. 겹치게 된 배치는 날짜 경고로 알린다.
  const changeTicket = (grade: TicketGrade) => {
    onChange({ ...itinerary, ticket: grade })
    setNotice('')
  }

  const suggestions = suggest ? recommendFor(itinerary, dayIndex, suggest.minute, guest, places) : []
  const endName = (e: { id: string; name: string }) => (e.id === lodging.id ? `숙소(${e.name})` : e.name)
  const modeButton = (leg: { key: string; mode: string; minutes: number; fromPlace: { id: string; name: string } }) => (
    <button
      type="button"
      className="chip-button mode"
      aria-label={`이동 수단. ${endName(leg.fromPlace)}에서 ${modeById(leg.mode).name}로 ${leg.minutes}분 이동. 누르면 바꿉니다.`}
      onClick={() => openLegPicker(leg.key)}
    >
      {modeById(leg.mode).name} {leg.minutes}분
    </button>
  )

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

      <aside className="planner-info" aria-label="여행자 정보">
        <section className="panel cream guest-panel" aria-label="손님">
          <div className="guest-head">
            <div className="guest-icon" aria-hidden="true">{guest.icon}</div>
            <div>
              <div className="guest-title">{guest.name} 손님, {guest.partySize}명</div>
              <div className="guest-sub">선호 {guest.preferredTags.join(', ')}. 예산 단계 {BUDGET_LABEL[guest.budgetLevel]}. 체력 {guest.stamina}.</div>
            </div>
          </div>
          <label className="lodging-row">
            <span className="lodging-label">비행기 티켓</span>
            <select aria-label="비행기 티켓" value={itinerary.ticket} onChange={(e) => changeTicket(e.target.value as TicketGrade)}>
              {tickets.map((t) => (
                <option key={t.grade} value={t.grade}>{t.name}</option>
              ))}
            </select>
          </label>
          <div className="lodging-note">
            첫날 도착 {clock(ticket.arrivalMinute)}, 마지막날 출발 {clock(ticket.departureMinute)}. 1인 {formatWon(ticket.pricePerPerson)}, {guest.partySize}명 합계 {formatWon(flightCost(itinerary, guest))}.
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
              note={`장소 ${formatWon(costParts.places)}, 이동 ${formatWon(costParts.travel)}, 숙소 ${formatWon(costParts.lodging)}, 항공권 ${formatWon(costParts.flight)}`}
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

        <button type="button" className="cta" onClick={onConfirm}>일정 확정 ▶</button>
      </aside>

      <section className="planner-left" aria-label="일정 설계">
        <div className="panel dark clock-panel">
          <div className="tabs-row">
            <div className="tabs">
              {itinerary.days.map((_d, i) => {
                const warn = dayWarnings(itinerary, i, guest, places).length > 0
                return (
                  <button
                    key={i}
                    type="button"
                    className={`${i === dayIndex ? 'active' : ''} ${warn ? 'warn' : ''}`}
                    onClick={() => { setSelected(i); setNotice(''); setSuggest(null); setLegPick(null) }}
                  >
                    {i + 1}일차{warn ? ' (경고)' : ''}
                  </button>
                )
              })}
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
                비행기 티켓 등급에 따라 첫날 도착 시각과 마지막날 출발 시각이 정해집니다. 첫날은 도착 시각에 공항에서 숙소까지 {AIRPORT_TRANSFER_MINUTES}분을 더한 뒤부터,
                마지막날은 비행기 출발 {DEPARTURE_LEAD_MINUTES / 60}시간 전 숙소 출발 시각 전까지만 일정을 넣을 수 있습니다.
                그 밖의 시간은 비행기 블록으로 막혀 있습니다. 티켓이나 박수를 바꾸면 첫날과 마지막날 기준이 다시 적용되고, 겹친 일정은 지우지 않고 경고합니다.
              </p>
              <p>
                안쪽 띠는 집결부터 해산까지입니다. 집결은 숙소를 나서는 시각이고 해산은 숙소에 돌아오는 시각입니다.
                하루의 첫 장소 앞에는 숙소에서 가는 이동이, 마지막 장소 뒤에는 숙소로 돌아가는 이동이 붙습니다. 하루 활동량은 체력 소모 합계로 판단하고, 손님 체력을 넘으면 경고합니다.
              </p>
              <p>블록 색은 구역을 나타냅니다. 항구는 바다색, 구도심은 붉은색, 해변은 초록, 언덕은 주황입니다. 줄무늬가 있는 블록은 시간대 감점이고, 엇갈린 줄무늬는 놓을 수 없는 위치입니다.</p>
              <p>
                이동 수단을 바꾸려면 시간표의 회색 이동 구간이나 그 위의 글자를 누르거나, 아래 일정 요약에서 수단 이름과 시간이 적힌 버튼을 누르세요. 왼쪽에 수단 선택 창이 열립니다.
                기본은 대중교통이고 구역 사이 거리와 수단 속도로 이동 시간이 달라집니다.
              </p>
              <p>
                시간표의 빈 곳을 누르면 누른 자리 근처에 그 시각에 맞는 추천 장소 네 곳이 카드로 뜨고, 전체보기로 배치할 수 있는 모든 장소를 볼 수 있습니다. 장소를 고르면 누른 시각에 배치합니다.
              </p>
              <p>블록은 짧게 누르면 제거하고, 끌면 옮기고, 양 끝의 동그란 손잡이를 끌면 길이를 조절합니다. 연장 합계 {totalExtension(itinerary, places)}분.</p>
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
            marker={suggest?.minute ?? null}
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
                  {leg && modeButton(leg)}
                  <button type="button" className="chip-button" aria-label={`제거. ${p.name}`} onClick={() => remove(pl.placeId)}>✕</button>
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
          </p>
          {warnings.map((w) => <p key={w} className="warn">{w}</p>)}
          {isOverBudget(itinerary, guest, places) && <p className="warn">예상 총비용이 예산을 넘습니다.</p>}
        </div>
      </section>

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
    </main>
  )
}
