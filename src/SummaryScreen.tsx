import { dayRange, endMinute, formatMinute, sortedPlacements } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { City, Guest, Place } from './data/types'

interface Props {
  guest: Guest
  city: City
  places: Place[]
  itinerary: Itinerary
  onRestart: () => void
}

export default function SummaryScreen({ guest, city, places, itinerary, onRestart }: Props) {
  return (
    <main className="places">
      <h1>일정 요약. 임시 화면</h1>
      <ul>
        <li>
          <h2>{guest.name}, {city.name}</h2>
          <p>{itinerary.nights}박 {itinerary.nights + 1}일</p>
        </li>
        {itinerary.days.map((d, i) => {
          const range = dayRange(d)
          return (
            <li key={i}>
              <h2>{i + 1}일차{range ? `. 집결 ${formatMinute(range.start)}, 해산 ${formatMinute(range.end)}` : ''}</h2>
              {range === null ? <p>배치한 장소가 없습니다.</p> : sortedPlacements(d).map((pl) => (
                <p key={pl.placeId}>
                  {formatMinute(pl.startMinute)}부터 {formatMinute(endMinute(pl))}까지. {places.find((p) => p.id === pl.placeId)?.name}
                </p>
              ))}
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onRestart}>제목으로</button>
    </main>
  )
}
