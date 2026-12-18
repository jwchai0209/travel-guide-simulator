import { AIRPORT, zoneName, zoneTone } from './data/zones'
import { fixedLodgings } from './data/lodgings'
import { MAP_SIZE, centerOf, regionPath } from './data/puzzleMap'
import type { Lodging, Place, Point } from './data/types'

import { useState } from 'react'
import mapUrl from './assets/map/mihang-map-redraw.webp'
import { t } from './strings'
import { pinSkin } from './ui/resources'
import { Party } from './ui/Sprite'
// 이름이 길면 공백에서 두 줄로 나눈다.
function lines(name: string): string[] {
  const words = name.replace(/^미항 /, '').split(' ')
  if (words.length < 2) return [words[0]]
  let best = 1
  let gap = Infinity
  for (let i = 1; i < words.length; i++) {
    const g = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
    if (g < gap) { gap = g; best = i }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

export interface MapRoute {
  key: string
  points: Point[]
  mode: string
  active: boolean
  // 일정 확인 단계에서 날짜별 색을 붙인다. 일차 번호이다.
  day?: number
}

// lodging은 숙소만 보이고, places는 장소를 이름만 보여 주며, route는 동선을 보여 준다.
export type MapVariant = 'lodging' | 'places' | 'route'

interface Props {
  places: Place[]
  // 지도에서 위치를 강조할 장소이다. 고르거나 활성화한 장소이다.
  focusId: string | null
  // 그날 배치한 장소와 시간순 번호이다.
  markers: { placeId: string; order: number; day: number }[]
  requiredIds: string[]
  routes: MapRoute[]
  // 그날 나서는 숙소와 돌아오는 숙소이다. 없으면 숙소 강조가 없다.
  homes: { start: Lodging; end: Lodging } | null
  // 박마다 고른 숙소이다. 박 번호를 숙소 조각에 붙인다.
  stayMarks?: { night: number; lodgingId: string; selected: boolean }[]
  onLodgingClick?: (lodgingId: string) => void
  // 숙소를 눌렀을 때 지도 위에 보여 줄 말풍선 줄이다. 키는 숙소 식별자이다.
  lodgingTips?: Record<string, string[]>
  onPlaceClick?: (placeId: string) => void
  // 숙소 선택 지도에서 고른 숙소 앞에 서는 손님 스프라이트이다.
  standSheets?: string[]
  variant?: MapVariant
}

function Label({ text, x, y, className }: { text: string; x: number; y: number; className: string }) {
  const rows = lines(text)
  return (
    <text x={x} y={y - ((rows.length - 1) * 6)} textAnchor="middle" className={className}>
      {rows.map((row, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : 13}>{row}</tspan>)}
    </text>
  )
}

export default function PuzzleMap({ places, focusId, markers, requiredIds, routes, homes, stayMarks, onLodgingClick, lodgingTips, onPlaceClick, standSheets, variant = 'places' }: Props) {
  // 마우스를 올린 곳이나 탭한 곳이다. 선택 강조는 focusId와 따로 이 지도 안에서 기억한다.
  const [hover, setHover] = useState<string | null>(null)
  const [tapped, setTapped] = useState<string | null>(null)
  const [tipId, setTipId] = useState<string | null>(null)
  const [width, height] = MAP_SIZE
  const zoneIds = [...new Set(places.map((p) => p.zoneId))]
  const order = new Map(markers.map((m) => [m.placeId, m]))
  const outlineIds = [...new Set([hover, focusId ?? tapped].filter((x): x is string => !!x))]
  const spot = (id: string) => ({
    onPointerEnter: () => setHover(id),
    onPointerLeave: () => setHover((h) => (h === id ? null : h)),
  })
  const showPlaces = variant !== 'lodging'
  const homeIds = new Set(homes ? [homes.start.id, homes.end.id] : [])
  // 장소 선택 단계에서도 고른 숙소는 계속 보인다. 고르지 않은 숙소는 그리지 않는다.
  const chosenIds = new Set((stayMarks ?? []).map((m) => m.lodgingId))
  const shownLodgings = variant === 'places' ? fixedLodgings.filter((l) => chosenIds.has(l.id)) : fixedLodgings
  const tip = tipId && lodgingTips?.[tipId] ? { lines: lodgingTips[tipId], at: centerOf(tipId) } : null

  return (
    <svg className={`puzzle-map ${variant}`} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={t('ui.map.aria')}>
      <image href={mapUrl} x={0} y={0} width={width} height={height} preserveAspectRatio="none" />

      {showPlaces && zoneIds.map((zid) => {
        const pts = places.filter((p) => p.zoneId === zid).map((p) => centerOf(p.id))
        if (pts.length === 0) return null
        const x = pts.reduce((a, p) => a + p[0], 0) / pts.length
        const y = Math.min(...pts.map((p) => p[1])) - 52
        return <text key={zid} x={x} y={y} className="zone-name" textAnchor="middle">{zoneName(zid)}</text>
      })}

      {/* 공항은 지도에 고정된 지역이다. */}
      {(() => {
        const [x, y] = centerOf(AIRPORT.id)
        return (
          <g className="map-airport" role="img" aria-label={t('ui.map.airport')}>
            <title>{t('ui.map.airport_title')}</title>
            <path d={regionPath(AIRPORT.id)} className="region airport" />
            <text x={x} y={y - 4} textAnchor="middle" dominantBaseline="central" className="map-icon">✈️</text>
            <text x={x} y={y + 16} textAnchor="middle" className="map-name">{t('ui.map.airport')}</text>
          </g>
        )
      })()}

      {shownLodgings.map((l) => {
        const [x, y] = centerOf(l.id)
        const used = homeIds.has(l.id)
        const marks = (stayMarks ?? []).filter((m) => m.lodgingId === l.id)
        const interactive = !!onLodgingClick && variant === 'lodging'
        return (
          <g
            key={l.id}
            className={`map-lodging ${used ? 'used' : ''} ${marks.length > 0 ? 'chosen' : ''} ${marks.some((m) => m.selected) ? 'selected' : ''}`}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? t('ui.map.lodging_pick', { name: l.name }) : undefined}
            onClick={interactive ? () => { setTipId(l.id); onLodgingClick?.(l.id) } : undefined}
            onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTipId(l.id); onLodgingClick?.(l.id) } } : undefined}
          >
            <title>{t('ui.map.lodging_title', { name: l.name, area: t(l.area === 'downtown' ? 'ui.map.area_downtown' : 'ui.map.area_outskirts') })}</title>
            <path d={regionPath(l.id)} className="lodging-hex" />
            <text x={x} y={y - 4} textAnchor="middle" dominantBaseline="central" className="map-icon">{l.icon}</text>
            <Label text={l.name} x={x} y={y + 13} className="map-name" />
            {marks.map((m, i) => (
              <g key={m.night} className={m.selected ? 'stay-mark selected' : 'stay-mark'}>
                <circle cx={x - 14 + i * 14} cy={y - 20} r={7} />
                <text x={x - 14 + i * 14} y={y - 20} textAnchor="middle" dominantBaseline="central">{m.night}</text>
              </g>
            ))}
          </g>
        )
      })}

      {variant === 'lodging' && standSheets && standSheets.length > 0 && (stayMarks ?? []).filter((m) => m.selected).slice(0, 1).map((m) => {
        const [x, y] = centerOf(m.lodgingId)
        const w = 40 + standSheets.length * 26
        return (
          <foreignObject key="stand" x={x + 18} y={y - 6} width={w} height={w * 0.7} className="map-stand">
            <Party sheets={standSheets} anim="walk" paused />
          </foreignObject>
        )
      })}

      {routes.map((rt) => {
        if (rt.points.length < 2) return null
        const pts = rt.points.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')
        return <polyline key={rt.key} points={pts} className={`route ${rt.mode} ${rt.active ? 'active' : ''} ${rt.day ? `day-${rt.day}` : ''}`} />
      })}

      {/* 마우스를 올리거나 탭한 장소의 외곽선이다. */}
      {showPlaces && outlineIds.map((id) => <path key={`outline-${id}`} d={regionPath(id)} className="region-outline" />)}

      {showPlaces && places.map((p) => {
        const [x, y] = centerOf(p.id)
        const mk = order.get(p.id)
        const n = mk?.order
        const required = requiredIds.includes(p.id)
        const focus = p.id === focusId
        return (
          <g
            key={p.id}
            className={`map-place ${n !== undefined ? 'placed' : ''} ${focus ? 'focus' : ''} ${required ? 'required' : ''}`}
            onClick={onPlaceClick ? () => { setTapped(p.id); onPlaceClick(p.id) } : undefined}
            {...spot(p.id)}
            role={onPlaceClick ? 'button' : undefined}
            tabIndex={onPlaceClick ? 0 : undefined}
            onKeyDown={onPlaceClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTapped(p.id); onPlaceClick(p.id) } } : undefined}
            aria-label={`${p.name}${n !== undefined ? t('ui.map.place_order', { day: mk?.day ?? 0, order: n }) : ''}${required ? t('ui.map.place_required') : ''}`}
          >
            <title>{`${required ? t('ui.map.required_prefix') : ''}${t('ui.map.place_title', { name: p.name, zone: zoneName(p.zoneId) })}`}</title>
            {/* 색칠된 지역이 장소이다. 임시 이미지는 장소의 이모지이다. */}
            <path d={regionPath(p.id)} className={`region tone-${zoneTone(p.zoneId)}`} />
            {n !== undefined && variant === 'places' && <path d={regionPath(p.id)} className="region-selected" />}
            <Label text={p.name} x={x} y={y + 4} className="map-name" />
            {(n !== undefined || required) && (
              <g className="map-pin" aria-hidden="true">
                <image href={pinSkin[n !== undefined ? (required ? 'done' : 'selected') : 'required']} x={x - 14} y={y - 46} width={28} height={35} />
                {n !== undefined && !required && <text x={x} y={y - 33} textAnchor="middle" dominantBaseline="central">{n}</text>}
              </g>
            )}
          </g>
        )
      })}
      {showPlaces && outlineIds.map((id) => {
        const p = places.find((x) => x.id === id)
        const name = p?.name ?? fixedLodgings.find((l) => l.id === id)?.name
        if (!name) return null
        const [x, y] = centerOf(id)
        return <text key={`pick-${id}`} x={x} y={y - 30} textAnchor="middle" className="pick-name">{name}</text>
      })}
      {tip && (() => {
        const w = 270
        const h = 22 + tip.lines.length * 24
        const x = Math.min(Math.max(tip.at[0] - w / 2, 6), width - w - 6)
        const above = tip.at[1] - h - 40 > 4
        const y = above ? tip.at[1] - h - 40 : tip.at[1] + 34
        return (
          <g className="lodging-tip" role="status" onClick={() => setTipId(null)}>
            <rect x={x} y={y} width={w} height={h} rx={8} />
            {tip.lines.map((line, i) => <text key={i} x={x + 10} y={y + 22 + i * 24} className={i === 0 ? 'tip-head' : ''}>{line}</text>)}
          </g>
        )
      })()}
    </svg>
  )
}
