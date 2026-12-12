import { useState } from 'react'
import ClockTable from './ClockTable'
import {
  BUDGET_TOTAL, MAX_NIGHTS, MIN_NIGHTS, OUT_OF_HOURS_PENALTY, availableMinutes, checkPlacement, dayPenalty, dayWarnings, endMinute, extensionMinutes,
  formatMinute, formatWon, isInBestHours, isOverBudget, itineraryCost, matchedTags, newPlacement, resizeItinerary, sortedPlacements, stayMinutes, tagMatch,
  totalExtension, totalPenalty, travelMinutes,
} from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { BudgetLevel, City, CostLevel, Guest, Place } from './data/types'

const COST_LABEL: Record<CostLevel, string> = { free: '무료', low: '낮음', medium: '중간', high: '높음' }
const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }
const HOURS = Array.from({ length: 25 }, (_, h) => h)
const NOTICE = {
  duplicate: '같은 날짜에 같은 장소를 두 번 넣을 수 없습니다.',
  range: '하루 24시간 밖으로 나가는 시각입니다.',
  overlap: '다른 장소와 겹치거나 이동 시간 30분이 부족한 시각입니다.',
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
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const day = itinerary.days[dayIndex]
  const setDay = (patch: Partial<typeof day>) =>
    onChange({ ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { ...d, ...patch } : d)) })
  const warnings = dayWarnings(day, guest, places)
  const cost = itineraryCost(itinerary, guest, places)
  const match = tagMatch(itinerary, guest, places)
  const picked = places.find((p) => p.id === pickedId)

  const place = (startMinute: number) => {
    if (!pickedId) return
    const check = checkPlacement(day, pickedId, startMinute, places)
    if (check !== 'ok') return setNotice(`${NOTICE[check]} (${formatMinute(startMinute)})`)
    setDay({ placements: [...day.placements, newPlacement(pickedId, startMinute, places)] })
    setPickedId(null)
    setNotice('')
  }
  const update = (placeId: string, span: { startMinute: number; durationMinutes: number }) => {
    setDay({ placements: day.placements.map((pl) => (pl.placeId === placeId ? { ...pl, ...span } : pl)) })
    setNotice('')
  }
  // 현재 날짜에 배치한 장소는 목록 맨 아래로 보낸다. 배치하지 않은 장소의 원래 순서는 유지한다.
  const isPlaced = (id: string) => day.placements.some((pl) => pl.placeId === id)
  const listed = [...places.filter((p) => !isPlaced(p.id)), ...places.filter((p) => isPlaced(p.id))]
  const remove = (placeId: string) => {
    setDay({ placements: day.placements.filter((pl) => pl.placeId !== placeId) })
    setNotice('')
  }

  return (
    <main className="places">
      <h1>일정 설계. {city.name}</h1>
      <p className="dev-note">손님: {guest.name}. 소화 가능 시간 {guest.earliestStart}시에서 {guest.latestEnd}시.</p>
      <p className="dev-note">
        선호 태그: {guest.preferredTags.join(', ')}. 예산 단계: {BUDGET_LABEL[guest.budgetLevel]}. 인원 {guest.partySize}명.
      </p>

      <p className="dev-note">
        예상 총비용 {formatWon(cost)}. 예산 {formatWon(BUDGET_TOTAL[guest.budgetLevel])}.
        선호 태그 {match.total}개 중 {match.matched}개 등장, {match.total === 0 ? 0 : Math.round((match.matched / match.total) * 100)}퍼센트.
      </p>
      {isOverBudget(itinerary, guest, places) && <p className="warn">예상 총비용이 예산을 넘습니다.</p>}
      <p className="dev-note">
        시간대 감점 합계 {totalPenalty(itinerary, places)}점. {dayIndex + 1}일차 {dayPenalty(day, places)}점. 표시만 하고 정산에는 쓰지 않습니다.
      </p>

      <label className="field">
        박수{' '}
        <select value={itinerary.nights} onChange={(e) => onChange(resizeItinerary(itinerary, guest, Number(e.target.value)))}>
          {Array.from({ length: MAX_NIGHTS - MIN_NIGHTS + 1 }, (_, i) => MIN_NIGHTS + i).map((n) => (
            <option key={n} value={n}>{n}박 {n + 1}일</option>
          ))}
        </select>
      </label>
      {itinerary.nights !== guest.desiredNights && (
        <p className="warn">희망 박수({guest.desiredNights}박)와 다릅니다. 이탈입니다.</p>
      )}

      <div className="row tabs">
        {itinerary.days.map((d, i) => (
          <button key={i} type="button" className={i === dayIndex ? 'active' : ''} onClick={() => { setSelected(i); setNotice('') }}>
            {i + 1}일차{dayWarnings(d, guest, places).length > 0 ? ' (경고)' : ''}
          </button>
        ))}
      </div>

      <div className="row">
        <label className="field">
          집결{' '}
          <select value={day.start} onChange={(e) => setDay({ start: Number(e.target.value) })}>
            {HOURS.map((h) => <option key={h} value={h}>{h}시</option>)}
          </select>
        </label>
        <label className="field">
          해산{' '}
          <select value={day.end} onChange={(e) => setDay({ end: Number(e.target.value) })}>
            {HOURS.map((h) => <option key={h} value={h}>{h}시</option>)}
          </select>
        </label>
      </div>

      <p className="dev-note">
        필요 {stayMinutes(day) + travelMinutes(day)}분 (체류 {stayMinutes(day)}분, 이동 {travelMinutes(day)}분). 가능 {availableMinutes(day)}분.
      </p>
      {warnings.map((w) => <p key={w} className="warn">{w}</p>)}

      <h2 className="sub">{dayIndex + 1}일차 시간표</h2>
      <p className="dev-note">
        {picked ? `${picked.name}을(를) 배치할 시각을 시간표에서 누르세요. 10분 단위로 맞춰집니다.` : '아래 장소 목록에서 장소를 고른 뒤 시간표를 누르세요.'}
        {' '}바깥 띠는 손님 소화 가능 구간, 안쪽 띠는 집결부터 해산까지입니다. 주황색은 시간대 감점이고 빨간색은 놓을 수 없는 위치입니다.
        블록을 짧게 누르면 제거하고, 끌면 옮기고, 양 끝을 끌면 길이를 조절합니다. 연장 합계 {totalExtension(itinerary, places)}분.
      </p>
      {notice && <p className="warn" role="alert">{notice}</p>}
      <ClockTable day={day} guest={guest} places={places} picked={picked ?? null} onPlace={place} onRemove={remove} onUpdate={update} />

      <ol className="plan">
        {day.placements.length === 0 && <li>배치한 장소가 없습니다.</li>}
        {sortedPlacements(day).map((pl) => {
          const p = places.find((x) => x.id === pl.placeId)
          return p && (
            <li key={pl.placeId}>
              <strong>{p.name}</strong>
              <span>
                {formatMinute(pl.startMinute)}부터 {formatMinute(endMinute(pl))}까지.
                {extensionMinutes(pl, places) > 0 ? ` 연장 ${extensionMinutes(pl, places)}분.` : ''}
                {isInBestHours(pl, places) ? ' 적합.' : ` 시간대 감점 ${OUT_OF_HOURS_PENALTY}점.`}
              </span>
              <button type="button" onClick={() => remove(pl.placeId)}>제거</button>
            </li>
          )
        })}
      </ol>

      <h2 className="sub">장소 목록</h2>
      <ul>
        {listed.map((p) => {
          const placed = isPlaced(p.id)
          return (
            <li key={p.id} className={`${pickedId === p.id ? 'picked' : ''} ${placed ? 'placed' : ''}`}>
              <PlaceInfo p={p} guest={guest} />
              <button type="button" disabled={placed} aria-pressed={pickedId === p.id} onClick={() => { setPickedId(pickedId === p.id ? null : p.id); setNotice('') }}>
                {placed ? '배치됨' : pickedId === p.id ? '선택 해제' : '선택'}
              </button>
            </li>
          )
        })}
      </ul>

      <button type="button" onClick={onConfirm}>일정 확정</button>
    </main>
  )
}
