import { AIRPORT, MAP_COLS, MAP_ROWS, zoneAt, zoneCells, zoneName, zones } from './data/zones'
import { fixedLodgings } from './data/lodgings'
import { cellOf } from './data/puzzleMap'
import type { Cell, Lodging, Place } from './data/types'

// 퍼즐 지도. 지역마다 육각 퍼즐 조각이 모여 있고, 지역 사이의 빈 조각이 거리를 만든다.
// 실제로 퍼즐을 채우는 놀이는 아니다. 조각 모양은 보기용이고 이동 시간은 건너는 조각 수로 계산한다.
// 조각은 꼭짓점이 위로 향한 육각형이다. 홀수 행은 반 칸 오른쪽으로 밀려 있다.
const R = 30
const W = Math.sqrt(3) * R
const PAD = 14

const center = ([c, r]: Cell): [number, number] => [PAD + W * (c + 0.5 * (r & 1)) + W / 2, PAD + R + r * 1.5 * R]
const corner = (cx: number, cy: number, k: number): [number, number] => {
  const a = ((60 * k - 30) * Math.PI) / 180
  return [cx + R * Math.cos(a), cy + R * Math.sin(a)]
}
const hexPath = (cell: Cell) => {
  const [cx, cy] = center(cell)
  return `M ${[0, 1, 2, 3, 4, 5].map((k) => corner(cx, cy, k).map((v) => v.toFixed(1)).join(' ')).join(' L ')} Z`
}
// 변 k는 꼭짓점 k와 k+1 사이이다. 동쪽, 남동쪽, 남서쪽, 서쪽, 북서쪽, 북동쪽 순이다.
const sidePath = (cell: Cell, k: number) => {
  const [cx, cy] = center(cell)
  const a = corner(cx, cy, k)
  const b = corner(cx, cy, (k + 1) % 6)
  return `M ${a[0].toFixed(1)} ${a[1].toFixed(1)} L ${b[0].toFixed(1)} ${b[1].toFixed(1)}`
}
const NEIGHBOR_EVEN: Cell[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]]
const NEIGHBOR_ODD: Cell[] = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]
const neighbor = ([c, r]: Cell, k: number): Cell => {
  const [dc, dr] = (r & 1 ? NEIGHBOR_ODD : NEIGHBOR_EVEN)[k]
  return [c + dc, r + dr]
}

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
  cells: Cell[]
  mode: string
  active: boolean
}

interface Props {
  places: Place[]
  // 지도에서 위치를 강조할 장소이다. 고르거나 활성화한 장소이다.
  focusId: string | null
  // 그날 배치한 장소와 시간순 번호이다.
  markers: { placeId: string; order: number }[]
  requiredIds: string[]
  routes: MapRoute[]
  // 그날 나서는 숙소와 돌아오는 숙소이다. 없으면 숙소 강조가 없다.
  homes: { start: Lodging; end: Lodging } | null
  // 박마다 고른 숙소이다. 박 번호를 숙소 조각에 붙인다.
  stayMarks?: { night: number; lodgingId: string; selected: boolean }[]
  onLodgingClick?: (lodgingId: string) => void
  onPlaceClick?: (placeId: string) => void
}

function Label({ text, x, y, className }: { text: string; x: number; y: number; className: string }) {
  const rows = lines(text)
  return (
    <text x={x} y={y - ((rows.length - 1) * 5)} textAnchor="middle" className={className}>
      {rows.map((row, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : 9.5}>{row}</tspan>)}
    </text>
  )
}

export default function PuzzleMap({ places, focusId, markers, requiredIds, routes, homes, stayMarks, onLodgingClick, onPlaceClick }: Props) {
  const width = W * (MAP_COLS + 0.5) + PAD * 2
  const height = R * 1.5 * (MAP_ROWS - 1) + R * 2 + PAD * 2
  const grid: Cell[] = []
  for (let r = 0; r < MAP_ROWS; r++) for (let c = 0; c < MAP_COLS; c++) grid.push([c, r])
  const order = new Map(markers.map((m) => [m.placeId, m.order]))
  const focusPlace = places.find((x) => x.id === focusId)
  const focusCell = focusPlace ? cellOf(focusPlace) : null
  const homeIds = new Set(homes ? [homes.start.id, homes.end.id] : [])

  return (
    <svg className="puzzle-map" viewBox={`0 0 ${width.toFixed(0)} ${height.toFixed(0)}`} role="group" aria-label="미항 퍼즐 지도. 지역마다 육각 퍼즐 조각이 모여 있고 지역 사이는 빈 조각입니다.">
      {grid.map((cell) => {
        const zone = zones.find((z) => z.id === zoneAt(cell[0], cell[1]))
        return <path key={`${cell[0]},${cell[1]}`} d={hexPath(cell)} className={zone ? `piece tone-${zone.tone}` : 'piece empty'} />
      })}
      {/* 지역 바깥 경계는 굵은 외곽선으로 강조한다. */}
      {grid.flatMap((cell) => {
        const zone = zoneAt(cell[0], cell[1])
        if (!zone) return []
        return [0, 1, 2, 3, 4, 5]
          .filter((k) => {
            const [nc, nr] = neighbor(cell, k)
            return zoneAt(nc, nr) !== zone
          })
          .map((k) => <path key={`${cell[0]},${cell[1]},${k}`} d={sidePath(cell, k)} className="piece-edge" />)
      })}
      {zones.map((z) => {
        const cells = zoneCells(z.id)
        const [x, y] = center(cells[0])
        return <text key={z.id} x={x - W * 0.5} y={y - R - 4} className="zone-name" textAnchor="start">{zoneName(z.id)}</text>
      })}

      {/* 공항은 지도에 고정된 조각이다. */}
      {(() => {
        const [x, y] = center(AIRPORT.cell)
        return (
          <g className="map-airport" role="img" aria-label="공항">
            <title>공항. 지도에 고정된 위치입니다.</title>
            <path d={hexPath(AIRPORT.cell)} className="piece airport" />
            <path d={hexPath(AIRPORT.cell)} className="piece-edge soft" />
            <text x={x} y={y - 2} textAnchor="middle" dominantBaseline="central" className="map-icon">✈️</text>
            <text x={x} y={y + 17} textAnchor="middle" className="map-name">공항</text>
          </g>
        )
      })()}

      {fixedLodgings.map((l) => {
        const cell = cellOf(l)
        const [x, y] = center(cell)
        const used = homeIds.has(l.id)
        const marks = (stayMarks ?? []).filter((m) => m.lodgingId === l.id)
        const interactive = !!onLodgingClick
        return (
          <g
            key={l.id}
            className={`map-lodging ${used ? 'used' : ''} ${marks.length > 0 ? 'chosen' : ''} ${marks.some((m) => m.selected) ? 'selected' : ''}`}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? `${l.name} 고르기` : undefined}
            onClick={interactive ? () => onLodgingClick(l.id) : undefined}
            onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onLodgingClick(l.id) } } : undefined}
          >
            <title>{`${l.name}. ${l.area === 'downtown' ? '도심지' : '외곽'}`}</title>
            <path d={hexPath(cell)} className="lodging-hex" />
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

      {focusCell && <path d={hexPath(focusCell)} className="piece-focus" />}
      {routes.map((rt) => {
        if (rt.cells.length < 2) return null
        const pts = rt.cells.map((cell) => center(cell).map((v) => v.toFixed(1)).join(',')).join(' ')
        return <polyline key={rt.key} points={pts} className={`route ${rt.mode} ${rt.active ? 'active' : ''}`} />
      })}

      {places.map((p) => {
        const [x, y] = center(cellOf(p))
        const n = order.get(p.id)
        const required = requiredIds.includes(p.id)
        const focus = p.id === focusId
        return (
          <g
            key={p.id}
            className={`map-place ${n !== undefined ? 'placed' : ''} ${focus ? 'focus' : ''} ${required ? 'required' : ''}`}
            onClick={onPlaceClick ? () => onPlaceClick(p.id) : undefined}
            role={onPlaceClick ? 'button' : undefined}
            aria-label={onPlaceClick ? `${p.name}${n !== undefined ? `, ${n}번째` : ''}${required ? ', 손님 필수 장소' : ''}` : undefined}
          >
            <title>{`${required ? '★ ' : ''}${p.name}, ${zoneName(p.zoneId)}`}</title>
            {/* 임시 이미지는 장소의 이모지이다. */}
            <path d={hexPath(cellOf(p))} className="place-hit" />
            <text x={x} y={y - 5} textAnchor="middle" dominantBaseline="central" className="map-icon">{p.icon}</text>
            <Label text={p.name} x={x} y={y + 13} className="map-name" />
            {n !== undefined && (
              <g className="map-badge">
                <circle cx={x - 15} cy={y - 18} r={8} />
                <text x={x - 15} y={y - 18} textAnchor="middle" dominantBaseline="central">{n}</text>
              </g>
            )}
            {required && <text x={x + 16} y={y - 18} textAnchor="middle" dominantBaseline="central" className="map-star">★</text>}
          </g>
        )
      })}
    </svg>
  )
}
