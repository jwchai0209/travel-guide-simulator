import { AIRPORT, zoneName } from './data/zones'
import { fixedLodgings, nightCost } from './data/lodgings'
import { MAP_SIZE, displayOf } from './data/puzzleMap'
import { QUADRANTS, fullMapUrl, mapIconUrl, mapMaskUrl, quadrantMapUrl, quadrantOf, quadrantOfPoint, quadrantRect } from './data/mapAssets'
import type { Quadrant } from './data/mapAssets'
import type { Lodging, Place, Point } from './data/types'

import { useEffect, useRef, useState } from 'react'
import { t } from './strings'
import { pinSkin } from './ui/resources'
import { Party } from './ui/Sprite'
import MotionImg from './ui/MotionImg'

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

// 아이콘을 눌렀을 때 지도 위에 보여 주는 말풍선이다. 첫 줄은 제목이고 그림이 있으면 제목 위에 얹는다.
// rows 는 아이콘과 짧은 글로 된 정보 줄이다. 숙소 말풍선이 쓴다.
export interface MapTipRow {
  icon: string
  text: string
}

export interface MapTip {
  lines: string[]
  rows?: MapTipRow[]
  image?: string | null
}

// lodging은 숙소만 보이고, places는 장소와 고른 숙소를 보이며, route는 동선을 보여 준다.
export type MapVariant = 'lodging' | 'places' | 'route'

interface Props {
  places: Place[]
  // 지도에서 위치를 강조할 장소이다. 고르거나 활성화한 장소이다.
  focusId: string | null
  // 그날 배치한 장소와 시간순 번호이다.
  markers: { placeId: string; order: number; day: number }[]
  requiredIds: string[]
  // 다른 날짜에 이미 고른 필수 방문장소이다. 값은 일차 번호이다.
  otherDays?: Record<string, number>
  routes: MapRoute[]
  // 그날 나서는 숙소와 돌아오는 숙소이다. 없으면 숙소 강조가 없다.
  homes: { start: Lodging; end: Lodging } | null
  // 박마다 고른 숙소이다. 박 번호를 숙소 아이콘에 붙인다.
  stayMarks?: { night: number; lodgingId: string; selected: boolean }[]
  onLodgingClick?: (lodgingId: string) => void
  // 아이콘을 눌렀을 때 보여 줄 말풍선이다. 키는 숙소나 장소 식별자이다.
  tips?: Record<string, MapTip>
  onPlaceClick?: (placeId: string) => void
  // 숙소 선택 지도에서 고른 숙소 옆에 서는 손님 스프라이트이다.
  standSheets?: string[]
  variant?: MapVariant
}

// 확대하면 같은 크기의 글자도 화면에서 커진다. 그래서 확대한 화면의 글자와 표식은 배율에 따라 줄여 그린다.
// 배율 2에서 글자는 0.8배이고 아이콘은 56이다. 그 사이는 지수로 이어서 배율이 연속으로 바뀌어도 크기가 자연스럽다.
const ZOOM_TEXT = 0.8
const ICON_FULL = 40
const ICON_ZOOM = 56
// 최대 확대 배율이다. 지금 지도 그림(1792 곱하기 1344)이 선명한 한계이다. 새 지도를 더 크게 그리면 올린다.
export const MAX_ZOOM = 3
// 지도 창은 세로로 긴 3 대 4 비율이다. 가로를 세로로 나눈 값이다. CSS의 aspect-ratio와 같아야 한다.
// 창의 가로 세로 비율이다. 상자 크기를 재서 이 값을 맞춘다. 재기 전에는 3 대 4이다. 폭이 넓은 화면(폴드 펼침)에서도 지도가 가로를 꽉 채운다.
const DEFAULT_ASPECT = 3 / 4
// 처음에는 지도 가운데를 이 배율로 확대해서 보여 준다. 배율은 지도 가로를 보이는 가로로 나눈 값이다.
export const START_ZOOM = 2
// 이 배율보다 크면 확대한 것으로 본다. 아이콘 이름과 말풍선과 눌러서 고르기가 켜진다. 세로 창은 가장 멀리 봐도 이 배율보다 크다.
const ZOOMED_AT = 1.08
// 이 배율 위에서는 네 구역의 더 선명한 그림을 전체 그림 위에 겹친다.
const SHARP_AT = 1.3

type View = [number, number, number, number]

// 지도 가운데에서 시작하는 보이는 영역이다. 가로를 지도 가로의 1 나누기 배율로 잡고 세로는 창 비율에 맞춘다.
function centeredView(width: number, height: number, zoom: number, aspect: number): View {
  const vw = width / zoom
  const vh = vw / aspect
  return [(width - vw) / 2, (height - vh) / 2, vw, vh]
}

function Label({ text, x, y, ts }: { text: string; x: number; y: number; ts: number }) {
  const rows = lines(text)
  const size = 13 * ts
  return (
    <text x={x} y={y} textAnchor="middle" className="map-name" style={{ fontSize: size, strokeWidth: 2.4 * ts }}>
      {rows.map((row, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : size + 1}>{row}</tspan>)}
    </text>
  )
}

// 지도를 끝까지 민 뒤 남는 거리만큼 가장 가까운 스크롤 상자를 움직인다.
function scrollParentBy(el: HTMLElement | null, dy: number) {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) { p.scrollTop += dy; return }
  }
  window.scrollBy(0, dy)
}
// 지도 끝 너머로 더 밀 수 있는 거리(지도 좌표)이다. 끝에 붙은 아이콘이 다 보이게 한다.
const PAN_MARGIN = 40

export default function PuzzleMap({ places, focusId, markers, requiredIds, otherDays, routes, homes, stayMarks, onLodgingClick, tips, onPlaceClick, standSheets, variant = 'places' }: Props) {
  // 마우스를 올린 곳과 마지막으로 누른 곳이다. 선택 강조는 focusId와 따로 이 지도 안에서 기억한다.
  const [hover, setHover] = useState<string | null>(null)
  const [tapped, setTapped] = useState<string | null>(null)
  const [tipId, setTipId] = useState<string | null>(null)
  const [width, height] = MAP_SIZE
  // 보이는 영역이다. 지도 가운데를 확대한 모습에서 시작하고 연속으로 확대하고 끌어서 옮긴다.
  const [aspect, setAspect] = useState(DEFAULT_ASPECT)
  const [view, setView] = useState<View>(() => centeredView(width, height, START_ZOOM, DEFAULT_ASPECT))
  const [vx, vy, vw, vh] = view
  const zoomLevel = width / vw
  // 가장 멀리 볼 때의 배율이다. 지도 세로 전체가 창에 들어온다.
  const minZoom = width / (height * aspect)
  const zoomed = zoomLevel > ZOOMED_AT
  const octaves = Math.log2(Math.max(1, zoomLevel))
  const ts = ZOOM_TEXT ** octaves
  const icon = ICON_FULL * (ICON_ZOOM / ICON_FULL) ** octaves
  const centerQuad = quadrantOfPoint([vx + vw / 2, vy + vh / 2])
  const svgRef = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const el = svgRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      if (r.width < 10 || r.height < 10) return
      const a = r.width / r.height
      setAspect((cur) => {
        if (Math.abs(cur - a) < 0.01) return cur
        setView(centeredView(width, height, START_ZOOM, a))
        return a
      })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [width, height])
  const wrapRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ moved: false, lastDist: 0, startX: 0, startY: 0 })
  // 화면 좌표를 지도 좌표로 바꾼다. 지도가 상자보다 작아 가장자리가 비면 그 여백을 뺀다.
  const toMap = (cx: number, cy: number, v: View = view): [number, number] => {
    const r = svgRef.current?.getBoundingClientRect()
    if (!r || r.width === 0 || r.height === 0) return [v[0] + v[2] / 2, v[1] + v[3] / 2]
    const s = Math.min(r.width / v[2], r.height / v[3])
    return [v[0] + (cx - r.left - (r.width - v[2] * s) / 2) / s, v[1] + (cy - r.top - (r.height - v[3] * s) / 2) / s]
  }
  const clampView = (x: number, y: number, w: number): View => {
    // 가장 멀리 볼 때는 지도 세로 전체가 보이는 크기이다.
    const cw = Math.min(height * aspect, Math.max(width / MAX_ZOOM, w))
    const ch = cw / aspect
    // 지도 끝에 붙은 아이콘(오른쪽 위 구도심 숙소 등)이 잘리지 않도록 아이콘 반 크기만큼 더 밀 수 있다.
    const m = PAN_MARGIN
    return [Math.min(width - cw + m, Math.max(-m, x)), Math.min(height - ch + m, Math.max(-m, y)), cw, ch]
  }
  // 한 점(지도 좌표)을 고정하고 배율을 바꾼다.
  const zoomAt = (factor: number, mx: number, my: number) => {
    setView((v) => {
      const nw = Math.min(height * aspect, Math.max(width / MAX_ZOOM, v[2] / factor))
      const k = nw / v[2]
      return clampView(mx - (mx - v[0]) * k, my - (my - v[1]) * k, nw)
    })
    setTipId(null)
  }
  const zoomBy = (factor: number) => zoomAt(factor, vx + vw / 2, vy + vh / 2)
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      // 가장 멀리 본 상태에서 더 줄이려는 휠은 페이지 스크롤에 넘긴다.
      if (zoomLevel <= minZoom + 0.001 && e.deltaY > 0) return
      e.preventDefault()
      const [mx, my] = toMap(e.clientX, e.clientY)
      zoomAt(Math.exp(-e.deltaY * 0.002), mx, my)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })
  const dist = () => {
    const [a, b] = [...pointers.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    gesture.current = { moved: false, lastDist: pointers.current.size === 2 ? dist() : 0, startX: e.clientX, startY: e.clientY }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    if (pointers.current.size === 2) {
      const d = dist()
      const [a, b] = [...pointers.current.values()]
      if (g.lastDist > 0) {
        const [mx, my] = toMap((a.x + b.x) / 2, (a.y + b.y) / 2)
        zoomAt(d / g.lastDist, mx, my)
      }
      g.lastDist = d
      g.moved = true
      return
    }
    if (!g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 6) return
    if (!g.moved) {
      g.moved = true
      ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    }
    const r = svgRef.current?.getBoundingClientRect()
    if (!r) return
    const s = Math.min(r.width / vw, r.height / vh)
    // 지도 끝에 닿아 더 움직일 수 없는 세로 이동은 바깥 화면 스크롤로 넘긴다. 손가락을 지도가 잡고 있어 브라우저가 대신 해 주지 않는다.
    const wantY = view[1] - (e.clientY - prev.y) / s
    const gotY = clampView(view[0], wantY, view[2])[1]
    const rest = (wantY - gotY) * s
    if (zoomed && Math.abs(rest) > 0.5) scrollParentBy(wrapRef.current, rest)
    setView((v) => clampView(v[0] - (e.clientX - prev.x) / s, v[1] - (e.clientY - prev.y) / s, v[2]))
    setTipId(null)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) gesture.current.lastDist = 0
  }
  // 끌거나 모아 쥔 직후의 눌림은 아이콘을 고르는 것으로 보지 않는다.
  const guarded = (fn: () => void) => () => { if (!gesture.current.moved) fn() }
  const order = new Map(markers.map((m) => [m.placeId, m]))
  const showPlaces = variant !== 'lodging'
  const homeIds = new Set(homes ? [homes.start.id, homes.end.id] : [])
  // 장소 선택 단계에서도 고른 숙소는 계속 보인다. 고르지 않은 숙소는 그리지 않는다.
  const chosenIds = new Set((stayMarks ?? []).map((m) => m.lodgingId))
  // 비싼 숙소일수록 순위가 앞이다. 전체 지도 외곽선 농도에 쓴다.
  const priceRank = new Map([...fixedLodgings].sort((a, b) => nightCost(b) - nightCost(a)).map((l, i) => [l.id, i]))
  const rankColor = (id: string) => {
    const k = (priceRank.get(id) ?? 0) / Math.max(1, fixedLodgings.length - 1)
    // 가장 비싼 숙소는 진한 빨강이고 싼 숙소는 옅은 빨강이다.
    return `rgb(${Math.round(120 + 110 * k)}, ${Math.round(10 + 120 * k)}, ${Math.round(10 + 120 * k)})`
  }
  const shownLodgings = variant === 'places' ? fixedLodgings.filter((l) => chosenIds.has(l.id)) : fixedLodgings
  // 확대 화면에는 그 구역 안의 아이콘만 그린다. 경계에 걸친 공항은 두 구역에서 모두 보인다.
  const inView = (id: string) => {
    const [x, y] = displayOf(id)
    const m = icon / 2
    return x >= vx - m && x <= vx + vw + m && y >= vy - m && y <= vy + vh + m
  }
  const activeTip = zoomed || variant === 'lodging' ? tipId : null
  const tip = activeTip && tips?.[activeTip] ? { ...tips[activeTip], at: displayOf(activeTip) } : null
  const outlineIds = zoomed ? [...new Set([hover, focusId ?? tapped].filter((x): x is string => !!x))] : []
  const quadZone = (q: Quadrant) => zoneName(places.find((p) => quadrantOf(p.id) === q)?.zoneId ?? '')
  // 처음 위치에서 벗어났을 때만 되돌리기 단추를 보인다.
  const start = centeredView(width, height, START_ZOOM, aspect)
  const atStart = view.every((v, i) => Math.abs(v - start[i]) < 1)
  const resetView = () => { setTipId(null); setHover(null); setView(centeredView(width, height, START_ZOOM, aspect)) }
  const spot = (id: string) => ({
    onPointerEnter: () => setHover(id),
    onPointerLeave: () => setHover((h) => (h === id ? null : h)),
  })
  const activate = (id: string, fn?: () => void) => ({
    role: fn ? 'button' : undefined,
    'data-track': fn ? `map.${id}` : undefined,
    tabIndex: fn ? 0 : undefined,
    onClick: fn ? (e: React.MouseEvent) => { e.stopPropagation(); if (!gesture.current.moved) fn() } : undefined,
    onKeyDown: fn ? (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } } : undefined,
    ...spot(id),
  })
  const pickPlace = (id: string) => { setTapped(id); setTipId(id); onPlaceClick?.(id) }
  // 숙소 아이콘은 말풍선만 연다. 숙소 고르기는 말풍선 아래 버튼이 한다.
  const pickLodging = (id: string) => { setTipId(id) }
  const mapUrl = fullMapUrl()

  const iconImage = (id: string, x: number, y: number, cls: string) => {
    const url = mapIconUrl(id)
    const mask = mapMaskUrl(id)
    const grow = icon * 0.1
    return url ? (
      <g className={cls}>
        {mask && <image href={mask} x={x - icon / 2 - grow / 2} y={y - icon / 2 - grow / 2} width={icon + grow} height={icon + grow} className="map-icon-outline" />}
        <image href={url} x={x - icon / 2} y={y - icon / 2} width={icon} height={icon} />
      </g>
    ) : null
  }

  return (
    <div ref={wrapRef} className={`map-wrap ${zoomed ? 'zoomed' : 'full'}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      <svg ref={svgRef} className={`puzzle-map ${variant}`} onClick={guarded(() => setTipId(null))} viewBox={`${vx} ${vy} ${vw} ${vh}`} role="group" aria-label={t('ui.map.aria_zoom', { zone: quadZone(centerQuad) })}>
        <image href={mapUrl} x={0} y={0} width={width} height={height} preserveAspectRatio="none" />
        {zoomLevel > SHARP_AT && QUADRANTS.map((q) => {
          const [qx, qy, qw, qh] = quadrantRect(q)
          return <image key={q} href={quadrantMapUrl(q)} x={qx} y={qy} width={qw} height={qh} preserveAspectRatio="none" />
        })}

        {/* 공항은 지도에 고정된 지역이다. */}
        {inView(AIRPORT.id) && (() => {
          const [x, y] = displayOf(AIRPORT.id)
          return (
            <g className="map-airport" role="img" aria-label={t('ui.map.airport')}>
              <title>{t('ui.map.airport_title')}</title>
              {iconImage(AIRPORT.id, x, y, 'map-icon-img')}
              {zoomed && <Label text={t('ui.map.airport')} x={x} y={y + icon / 2 + 6 * ts} ts={ts} />}
            </g>
          )
        })()}

        {shownLodgings.filter((l) => inView(l.id)).map((l) => {
          const [x, y] = displayOf(l.id)
          const used = homeIds.has(l.id)
          const marks = (stayMarks ?? []).filter((m) => m.lodgingId === l.id)
          // 숙소 고르기 지도에서는 확대하지 않아도 숙소 아이콘을 눌러 고를 수 있다.
          const interactive = !!onLodgingClick && variant === 'lodging'
          return (
            <g
              key={l.id}
              className={`map-lodging ${used ? 'used' : ''} ${marks.length > 0 ? 'chosen' : ''} ${marks.some((m) => m.selected) ? 'selected' : ''}`}
              aria-label={interactive ? t('ui.map.lodging_pick', { name: l.name }) : undefined}
              {...(zoomed || interactive ? activate(l.id, interactive ? () => pickLodging(l.id) : undefined) : {})}
            >
              <title>{t('ui.map.lodging_title', { name: l.name, area: t(l.area === 'downtown' ? 'ui.map.area_downtown' : 'ui.map.area_outskirts') })}</title>
              <rect x={x - icon / 2} y={y - icon / 2} width={icon} height={icon} className="hit-box" />
              {!zoomed && <rect x={x - icon / 2 - 2} y={y - icon / 2 - 2} width={icon + 4} height={icon + 4} rx={8} className="lodging-rank" style={{ stroke: rankColor(l.id), strokeWidth: 3.5 }} />}
              {iconImage(l.id, x, y, 'map-icon-img')}
              {zoomed && <Label text={l.name} x={x} y={y + icon / 2 + 6 * ts} ts={ts} />}
              {variant !== 'lodging' && marks.map((m, i) => (
                <g key={m.night} className={m.selected ? 'stay-mark selected' : 'stay-mark'}>
                  <circle cx={x - icon / 2 + (7 + i * 15) * ts} cy={y - icon / 2 - 2} r={7 * ts} style={{ strokeWidth: 1.5 * ts }} />
                  <text x={x - icon / 2 + (7 + i * 15) * ts} y={y - icon / 2 - 2} textAnchor="middle" dominantBaseline="central" style={{ fontSize: 11 * ts }}>{m.night}</text>
                </g>
              ))}
            </g>
          )
        })}

        {variant === 'lodging' && zoomed && standSheets && standSheets.length > 0 && (stayMarks ?? []).filter((m) => m.selected && inView(m.lodgingId)).slice(0, 1).map((m) => {
          const [x, y] = displayOf(m.lodgingId)
          const w = (40 + standSheets.length * 26) * ts
          return (
            <foreignObject key="stand" x={x + icon / 2 - 4} y={y - 6 * ts} width={w} height={w * 0.7} className="map-stand">
              <Party sheets={standSheets} anim="walk" paused />
            </foreignObject>
          )
        })}

        {routes.map((rt) => {
          if (rt.points.length < 2) return null
          const pts = rt.points.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')
          return <polyline key={rt.key} points={pts} className={`route ${rt.mode} ${rt.active ? 'active' : ''} ${rt.day ? `day-${rt.day}` : ''}`} />
        })}

        {showPlaces && places.filter((p) => inView(p.id)).map((p) => {
          const [x, y] = displayOf(p.id)
          const mk = order.get(p.id)
          const n = mk?.order
          const required = requiredIds.includes(p.id)
          const focus = p.id === focusId
          const interactive = !!onPlaceClick && zoomed
          const out = outlineIds.includes(p.id)
          const pw = 28 * ts
          const ph = 35 * ts
          return (
            <g
              key={p.id}
              className={`map-place ${n !== undefined ? 'placed' : ''} ${focus ? 'focus' : ''} ${required ? 'required' : ''} ${out ? 'outlined' : ''}`}
              aria-label={`${p.name}${n !== undefined ? t('ui.map.place_order', { day: mk?.day ?? 0, order: n }) : ''}${required ? t('ui.map.place_required') : ''}`}
              {...(zoomed ? activate(p.id, interactive ? () => pickPlace(p.id) : undefined) : {})}
            >
              <title>{`${required ? t('ui.map.required_prefix') : ''}${t('ui.map.place_title', { name: p.name, zone: zoneName(p.zoneId) })}`}</title>
              <rect x={x - icon / 2} y={y - icon / 2} width={icon} height={icon} className="hit-box" />
              {iconImage(p.id, x, y, `map-icon-img ${n !== undefined ? 'picked' : ''}`)}
              {zoomed && <Label text={p.name} x={x} y={y + icon / 2 + 6 * ts} ts={ts} />}
              {otherDays?.[p.id] !== undefined && n === undefined && (
                <g className="map-other-day" aria-hidden="true">
                  <rect x={x - 22 * ts} y={y - icon / 2 - 20 * ts} width={44 * ts} height={18 * ts} rx={9 * ts} />
                  <text x={x} y={y - icon / 2 - 11 * ts} textAnchor="middle" dominantBaseline="central" style={{ fontSize: 12 * ts }}>{t('ui.map.other_day', { day: otherDays[p.id] })}</text>
                </g>
              )}
              {(n !== undefined || required) && otherDays?.[p.id] === undefined && (
                <g className="map-pin" aria-hidden="true">
                  <image href={pinSkin[n !== undefined ? (required ? 'done' : 'selected') : 'required']} x={x - pw / 2} y={y - icon / 2 - ph + 6 * ts} width={pw} height={ph} />
                  {n !== undefined && !required && <text x={x} y={y - icon / 2 - ph * 0.55 + 6 * ts} textAnchor="middle" dominantBaseline="central" style={{ fontSize: 13 * ts }}>{n}</text>}
                </g>
              )}
            </g>
          )
        })}
      </svg>
      {tip && variant === 'lodging' && activeTip && (() => {
        // 숙소 말풍선은 아이콘 옆에 뜬다. 지도 아래로 내려가 스크롤이 생기지 않는다. 아이콘이 지도 아래쪽이면 위에 뜬다.
        const [ax, ay] = tip.at
        const left = Math.min(74, Math.max(26, ((ax - vx) / vw) * 100))
        const topPct = ((ay - vy) / vh) * 100
        const above = topPct > 45
        const chosen = (stayMarks ?? []).some((m) => m.selected && m.lodgingId === activeTip)
        return (
          <div className={`map-pop ${above ? 'above' : 'below'}`} style={{ left: `${left}%`, top: `${topPct}%` }} role="status" onClick={(e) => e.stopPropagation()}>
            <p className="pop-head">{tip.lines[0]}</p>
            <ul className="pop-rows">
              {(tip.rows ?? []).map((r) => <li key={r.icon}><span aria-hidden="true">{r.icon}</span> {r.text}</li>)}
            </ul>
            {onLodgingClick && <button type="button" className="pop-pick" onClick={() => onLodgingClick(activeTip)}>{t(chosen ? 'ui.map.lodging_chosen' : 'ui.map.lodging_select')}</button>}
          </div>
        )
      })()}
      {tip && zoomed && variant !== 'lodging' && (() => {
        // 말풍선은 지도 아래 일반 흐름에 놓는다. 지도 위 아이콘이나 확대 막대를 가리지 않는다. 지도 바탕을 누르면 닫힌다.
        return (
          <div className="map-tip-card" role="status" onClick={(e) => e.stopPropagation()}>
            {tip.image && <MotionImg className="tip-art" src={tip.image} />}
            <div className="tip-body">
              {tip.lines.map((line, i) => <p key={i} className={i === 0 ? 'tip-head' : ''}>{line}</p>)}
            </div>
          </div>
        )
      })()}
      {!atStart && (
        <div className="map-zoom-bar">
          <button type="button" className="ghost small" onClick={resetView}>{t('ui.map.zoom_out')}</button>
          <span className="map-zone-title">{quadZone(centerQuad)}</span>
        </div>
      )}
      <div className="map-zoom-btns">
        <button type="button" className="ghost small" aria-label={t('ui.map.zoom_in_aria')} disabled={zoomLevel >= MAX_ZOOM - 0.01} onClick={() => zoomBy(1.4)}>＋</button>
        <button type="button" className="ghost small" aria-label={t('ui.map.zoom_minus_aria')} disabled={zoomLevel <= minZoom + 0.01} onClick={() => zoomBy(1 / 1.4)}>－</button>
      </div>
    </div>
  )
}
