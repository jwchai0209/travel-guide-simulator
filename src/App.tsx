import { useState } from 'react'
import { cities } from './data/cities'
import { pickGuest } from './data/guests'
import { places } from './data/places'
import type { BudgetLevel, City, CostLevel, Guest } from './data/types'

const COST_LABEL: Record<CostLevel, string> = { free: '무료', low: '낮음', medium: '중간', high: '높음' }
const BUDGET_LABEL: Record<BudgetLevel, string> = { low: '최소', medium: '중간', high: '최대' }

export default function App() {
  const [screen, setScreen] = useState<'title' | 'guest' | 'city' | 'places'>('title')
  const [guest, setGuest] = useState<Guest | null>(null)
  const [city, setCity] = useState<City | null>(null)

  if (screen === 'guest' && guest) {
    return (
      <main className="places">
        <h1>오늘의 손님</h1>
        <ul>
          <li>
            <h2>{guest.name}</h2>
            <p>인원: {guest.party}</p>
            <p>선호 태그: {guest.preferredTags.join(', ')}</p>
            <p>예산 단계: {BUDGET_LABEL[guest.budgetLevel]}</p>
            <p>체력: {guest.stamina}</p>
            <p>소화 가능 시간: {guest.earliestStart}시에서 {guest.latestEnd}시</p>
            <p>희망 박수: {guest.desiredNights}박</p>
          </li>
        </ul>
        <div className="row">
          <button type="button" onClick={() => setScreen('city')}>도시 선택으로</button>
        </div>
        <p className="dev-note">아래 두 버튼은 개발 확인용 임시 버튼입니다. 실제 게임 흐름에는 없습니다.</p>
        <div className="row">
          <button type="button" onClick={() => setGuest(pickGuest())}>다시 배정</button>
          <button type="button" onClick={() => setScreen('title')}>제목으로</button>
        </div>
      </main>
    )
  }

  if (screen === 'city' && guest) {
    return (
      <main className="places">
        <h1>도시 선택</h1>
        <ul>
          {cities.map((c) => (
            <li key={c.id}>
              <h2>{c.name}</h2>
              <p>{c.description}</p>
              <button type="button" onClick={() => { setCity(c); setScreen('places') }}>이 도시로 정한다</button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setScreen('guest')}>손님 화면으로</button>
      </main>
    )
  }

  if (screen === 'places' && guest && city) {
    const cityPlaces = places.filter((p) => p.cityId === city.id)
    return (
      <main className="places">
        <h1>장소 카드 {cityPlaces.length}장. 데이터 확인용</h1>
        <p className="dev-note">손님: {guest.name}. 도시: {city.name}.</p>
        <ul>
          {cityPlaces.map((p) => (
            <li key={p.id}>
              <h2>{p.name}</h2>
              <p>{p.tags.join(', ')}</p>
              <p>체류 {p.stayMinutes}분, 비용 {COST_LABEL[p.costLevel]}, 혼잡 {p.crowdedNote}</p>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setScreen('city')}>도시 선택으로</button>
      </main>
    )
  }

  return (
    <main className="title">
      <h1>미항 여행 가이드</h1>
      <p>항구 도시 미항에서 3박 4일 일정을 짜고, 가이드가 되어 손님을 안내하세요.</p>
      <button type="button" onClick={() => { setGuest(pickGuest()); setScreen('guest') }}>시작하기</button>
    </main>
  )
}
