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
        {itinerary.days.map((d, i) => (
          <li key={i}>
            <h2>{i + 1}일차. 집결 {d.start}시, 해산 {d.end}시</h2>
            <p>{d.placeIds.length === 0 ? '배치한 장소가 없습니다.' : d.placeIds.map((id) => places.find((p) => p.id === id)?.name).join(', ')}</p>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onRestart}>제목으로</button>
    </main>
  )
}
