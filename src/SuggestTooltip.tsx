import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import PlaceArt from './PlaceArt'
import { DEFAULT_MODE, pickableModes } from './data/transport'
import { zoneName, zoneTone } from './data/zones'
import { formatMinute } from './game/itinerary'
import type { CostLevel, Place, Tag } from './data/types'
import { t } from './strings'

const TOP_COUNT = 4
const MARGIN = 8
const GAP = 14
const COST_KEY: Record<CostLevel, string> = { free: 'ui.tooltip.cost_free', low: 'ui.tooltip.cost_low', medium: 'ui.tooltip.cost_medium', high: 'ui.tooltip.cost_high' }

export interface SuggestItem {
  place: Place
  inBest: boolean
  // 손님 선호 태그와 겹치는 태그이다.
  matched: Tag[]
  // 손님이 그날 꼭 가고 싶은 장소이다. 별을 붙인다.
  required: boolean
}

interface Props {
  minute: number
  // 누른 화면 좌표이다. 툴팁은 이 근처에 뜬다.
  x: number
  y: number
  items: SuggestItem[]
  // 고른 이동 수단은 이 장소로 올 때 쓴다. 렌터카 대여일에는 수단을 고르지 않아 undefined이다.
  onPick: (placeId: string, mode?: string) => void
  // 렌터카 대여일이면 이동 수단이 렌터카로 고정이다.
  rental: boolean
  // 카드를 선택하면 지도에서 그 장소를 강조하도록 알린다.
  onFocus?: (placeId: string) => void
  onClose: () => void
}

// 추천 항목 한 장. 일러스트 자리와 구역 색상과 태그와 체류 시간과 비용과 이동 시간을 보여 준다.
// 그림 파일이 있으면 그림을, 없으면 구역 그라데이션과 아이콘을 보여 준다.
// 카드를 누르면 선택되어 3초 루프 영상이 재생되고, 선택된 카드의 배치 버튼으로 그 시각에 배치한다.
function SuggestCard({ item, selected, onSelect, onPick }: { item: SuggestItem; selected: boolean; onSelect: (placeId: string) => void; onPick: (placeId: string) => void }) {
  const { place, inBest, matched, required } = item
  return (
    <div className={`tip-card tone-${zoneTone(place.zoneId)} ${selected ? 'selected' : ''}`}>
      <button type="button" className="tip-select" aria-pressed={selected} aria-label={`${required ? t('ui.tooltip.required_prefix') : ''}${t('ui.tooltip.select_aria', { name: place.name })}`} onClick={() => onSelect(place.id)}>
        <span className="tip-art" aria-hidden="true">
          <PlaceArt place={place} playing={selected} />
          <span className="tag zone">{zoneName(place.zoneId)}</span>
        </span>
      <span className="tip-body">
        <span className="tip-name">{required && <span className="star" title={t('ui.tooltip.required')}>★ </span>}{place.name}</span>
        <span className="tip-tags">
          {place.tags.map((tag) => <span key={tag} className={matched.includes(tag) ? 'tag pref' : 'tag'}>{tag}{matched.includes(tag) ? t('ui.tooltip.preferred') : ''}</span>)}
        </span>
        <span className="tip-meta">
          <span>{t('ui.tooltip.stay', { minutes: place.stayMinutes })}</span>
          <span>{t('ui.tooltip.cost', { level: t(COST_KEY[place.costLevel]) })}</span>
        </span>
        <span className={inBest ? 'tip-time good' : 'tip-time'}>{inBest ? t('ui.tooltip.in_best') : t('ui.tooltip.out_best')}{required ? t('ui.tooltip.required_suffix') : ''}</span>
      </span>
      </button>
      {selected && <button type="button" className="tip-place" onClick={() => onPick(place.id)}>{t('ui.tooltip.place_here')}</button>}
    </div>
  )
}

// 시간표 빈 구간을 눌렀을 때 누른 자리 근처에 뜨는 추천 툴팁이다.
// 추천 상위 네 곳을 카드로 보여 주고, 전체보기를 누르면 배치할 수 있는 모든 장소가 같은 카드로 펼쳐진다. 스크롤 영역은 툴팁 하나뿐이다.
// 이동 수단은 장소를 고를 때 함께 고른다. 이동 시간은 다음 장소가 정해진 뒤에 계산하므로 여기에는 보이지 않는다.
export default function SuggestTooltip({ minute, x, y, items, onPick, rental, onFocus, onClose }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mode, setMode] = useState(DEFAULT_MODE)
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
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', key)
    document.addEventListener('scroll', outside, true)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', key)
      document.removeEventListener('scroll', outside, true)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  return (
    <div ref={ref} className="suggest-tip" role="dialog" aria-label={t('ui.tooltip.dialog_aria', { time: formatMinute(minute) })}>
      <div className="tip-head">
        <strong>{t('ui.tooltip.heading', { time: formatMinute(minute) })}</strong>
        <button type="button" className="ghost tip-close" onClick={onClose}>{t('ui.common.close')}</button>
      </div>
      <div className="tip-mode" role="radiogroup" aria-label={t('ui.tooltip.mode_aria')}>
        <span className="tip-mode-title">{t('ui.common.travel_mode')}</span>
        {rental ? (
          <span className="tip-mode-note">{t('ui.tooltip.rental_note')}</span>
        ) : (
          pickableModes.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={m.id === mode} className={m.id === mode ? 'on' : ''} onClick={() => setMode(m.id)}>{m.name}</button>
          ))
        )}
      </div>
      {items.length === 0 ? (
        <p className="tip-empty">{t('ui.tooltip.empty')}</p>
      ) : (
        <ul className="tip-list">
          {shown.map((item) => (
            <li key={item.place.id}>
              <SuggestCard item={item} selected={item.place.id === selectedId} onSelect={(id) => { setSelectedId(id); onFocus?.(id) }} onPick={(id) => onPick(id, rental ? undefined : mode)} />
            </li>
          ))}
        </ul>
      )}
      {items.length > TOP_COUNT && (
        <button type="button" className="ghost tip-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? t('ui.tooltip.collapse') : t('ui.tooltip.expand', { count: items.length })}
        </button>
      )}
    </div>
  )
}
