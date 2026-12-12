import { useState } from 'react'
import { BUDGET_TOTAL, MAX_NIGHTS, MIN_NIGHTS, availableMinutes, dayWarnings, formatWon, isOverBudget, itineraryCost, matchedTags, resizeItinerary, stayMinutes, tagMatch, travelMinutes } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { BudgetLevel, City, CostLevel, Guest, Place } from './data/types'

const COST_LABEL: Record<CostLevel, string> = { free: '무료', low: '낮음', medium: '중간', high: '높음' }
const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }
const HOURS = Array.from({ length: 25 }, (_, h) => h)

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
        {' '}체류 {p.stayMinutes}분. 비용 {COST_LABEL[p.costLevel]}
      </span>
    </>
  )
}

export default function PlannerScreen({ guest, city, places, itinerary, onChange, onConfirm }: Props) {
  const [selected, setSelected] = useState(0)
  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const day = itinerary.days[dayIndex]
  const setDay = (patch: Partial<typeof day>) =>
    onChange({ ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { ...d, ...patch } : d)) })
  const warnings = dayWarnings(day, guest, places)
  const cost = itineraryCost(itinerary, guest, places)
  const match = tagMatch(itinerary, guest, places)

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
          <button key={i} type="button" className={i === dayIndex ? 'active' : ''} onClick={() => setSelected(i)}>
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
        필요 {stayMinutes(day, places) + travelMinutes(day)}분 (체류 {stayMinutes(day, places)}분, 이동 {travelMinutes(day)}분). 가능 {availableMinutes(day)}분.
      </p>
      {warnings.map((w) => <p key={w} className="warn">{w}</p>)}

      <h2 className="sub">{dayIndex + 1}일차 일정</h2>
      <ol className="plan">
        {day.placeIds.length === 0 && <li>배치한 장소가 없습니다.</li>}
        {day.placeIds.map((id, i) => {
          const p = places.find((x) => x.id === id)
          return p && (
            <li key={id}>
              <PlaceInfo p={p} guest={guest} />
              <button type="button" onClick={() => setDay({ placeIds: day.placeIds.filter((_, j) => j !== i) })}>제거</button>
            </li>
          )
        })}
      </ol>

      <h2 className="sub">장소 목록</h2>
      <ul>
        {places.map((p) => (
          <li key={p.id}>
            <PlaceInfo p={p} guest={guest} />
            <button type="button" disabled={day.placeIds.includes(p.id)} onClick={() => setDay({ placeIds: [...day.placeIds, p.id] })}>
              {day.placeIds.includes(p.id) ? '배치됨' : '추가'}
            </button>
          </li>
        ))}
      </ul>

      <button type="button" onClick={onConfirm}>일정 확정</button>
    </main>
  )
}
