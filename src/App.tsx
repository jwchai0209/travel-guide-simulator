import { useState } from 'react'
import { places } from './data/places'
import type { CostLevel } from './data/types'

const COST_LABEL: Record<CostLevel, string> = { free: '무료', low: '낮음', medium: '중간', high: '높음' }

export default function App() {
  const [screen, setScreen] = useState<'title' | 'places'>('title')

  if (screen === 'places') {
    return (
      <main className="places">
        <h1>장소 카드 ({places.length}장) — 데이터 확인용</h1>
        <ul>
          {places.map((p) => (
            <li key={p.id}>
              <h2>{p.name}</h2>
              <p>{p.tags.join(' · ')}</p>
              <p>체류 {p.stayMinutes}분 · 비용 {COST_LABEL[p.costLevel]} · 혼잡 {p.crowdedNote}</p>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setScreen('title')}>제목으로</button>
      </main>
    )
  }

  return (
    <main className="title">
      <h1>미항 여행 가이드</h1>
      <p>항구 도시 미항에서 하루 일정을 짜고, 가이드가 되어 손님을 안내하세요.</p>
      <button type="button" onClick={() => setScreen('places')}>시작하기</button>
    </main>
  )
}
