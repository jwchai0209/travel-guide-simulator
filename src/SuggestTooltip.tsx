import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { zoneName } from './data/zones'
import { formatMinute } from './game/itinerary'
import type { Place } from './data/types'

const TOP_COUNT = 4
const MARGIN = 8
const GAP = 14

export interface SuggestItem {
  place: Place
  inBest: boolean
  matched: number
}

interface Props {
  minute: number
  // 누른 화면 좌표이다. 툴팁은 이 근처에 뜬다.
  x: number
  y: number
  items: SuggestItem[]
  onPick: (placeId: string) => void
  onClose: () => void
}

// 시간표 빈 구간을 눌렀을 때 누른 자리 근처에 뜨는 추천 툴팁이다.
// 추천 상위 네 곳을 보여 주고, 전체보기를 누르면 배치할 수 있는 모든 장소가 스크롤로 펼쳐진다.
export default function SuggestTooltip({ minute, x, y, items, onPick, onClose }: Props) {
  const [expanded, setExpanded] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const shown = expanded ? items : items.slice(0, TOP_COUNT)

  // 누른 자리 오른쪽 아래에 두고, 화면 밖으로 나가면 반대쪽으로 넘기고, 그래도 넘치면 화면 안으로 밀어 넣는다.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    let left = x + GAP
    if (left + r.width > vw - MARGIN) left = x - GAP - r.width
    let top = y + GAP
    if (top + r.height > vh - MARGIN) top = y - GAP - r.height
    el.style.left = `${Math.max(MARGIN, Math.min(left, vw - r.width - MARGIN))}px`
    el.style.top = `${Math.max(MARGIN, Math.min(top, vh - r.height - MARGIN))}px`
  }, [x, y, expanded, shown.length])

  // 툴팁 밖을 누르거나 Esc를 누르거나 화면이 스크롤되거나 크기가 바뀌면 닫는다. 툴팁 안의 스크롤은 닫지 않는다.
  useEffect(() => {
    const outside = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const scroll = (e: Event) => outside(e)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', key)
    document.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', key)
      document.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  return (
    <div ref={ref} className="suggest-tip" role="dialog" aria-label={`${formatMinute(minute)}에 배치할 장소 추천`}>
      <div className="tip-head">
        <strong>{formatMinute(minute)}에 배치할 장소</strong>
        <button type="button" className="ghost tip-close" onClick={onClose}>닫기</button>
      </div>
      {items.length === 0 ? (
        <p className="tip-empty">이 시각에 배치할 수 있는 장소가 없습니다.</p>
      ) : (
        <ul className={expanded ? 'tip-list expanded' : 'tip-list'}>
          {shown.map(({ place, inBest, matched }) => (
            <li key={place.id}>
              <button type="button" className="tip-row" onClick={() => onPick(place.id)}>
                <span className="tip-name">{place.name}</span>
                <span className="tip-sub">
                  <span className="tag zone">{zoneName(place.zoneId)}</span>
                  체류 {place.stayMinutes}분. {inBest ? '적합 시간대' : '적합 시간대 밖'}.
                  {matched > 0 ? ` 선호 태그 ${matched}개` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length > TOP_COUNT && (
        <button type="button" className="ghost tip-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? '접기' : `전체보기 ${items.length}곳`}
        </button>
      )}
    </div>
  )
}
