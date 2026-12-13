import { MAP_COLS, MAP_ROWS, zoneAt, zoneCells, zoneName, zones } from './data/zones'
import { cellOf } from './data/puzzleMap'
import type { Cell, Lodging, Place } from './data/types'

// 퍼즐 지도. 지역마다 퍼즐 조각 모양의 칸 몇 개로 이루어지고, 지역 사이의 빈 조각이 거리를 만든다.
// 실제로 퍼즐을 채우는 놀이는 아니다. 조각 모양은 보기용이고 이동 시간은 건너는 조각 수로 계산한다.
const S = 44
const PAD = 18

type Side = 'top' | 'right' | 'bottom' | 'left'
const SIDES: Side[] = ['top', 'right', 'bottom', 'left']

// 조각 사이 모서리의 돌기 방향. 1이면 위나 왼쪽 조각 쪽으로, -1이면 아래나 오른쪽 조각 쪽으로 튀어나온다.
const hv = (c: number, r: number) => ((c + r) % 2 === 0 ? 1 : -1)
const vv = (c: number, r: number) => ((c + r) % 2 === 0 ? -1 : 1)

// 조각 바깥쪽으로 튀어나오는 정도. 1은 바깥으로 돌기, -1은 안쪽으로 홈, 0은 지도 가장자리의 평평한 변이다.
function bump(c: number, r: number, side: Side): number {
  if (side === 'top') return r === 0 ? 0 : hv(c, r)
  if (side === 'bottom') return r === MAP_ROWS - 1 ? 0 : -hv(c, r + 1)
  if (side === 'left') return c === 0 ? 0 : vv(c, r)
  return c === MAP_COLS - 1 ? 0 : -vv(c + 1, r)
}

const origin = (c: number, r: number) => ({ x: PAD + c * S, y: PAD + r * S })

// 시계 방향으로 도는 한 변. 시작점, 방향, 바깥쪽 법선이다.
function frame(c: number, r: number, side: Side) {
  const { x, y } = origin(c, r)
  if (side === 'top') return { p: [x, y], d: [1, 0], n: [0, -1] }
  if (side === 'right') return { p: [x + S, y], d: [0, 1], n: [1, 0] }
  if (side === 'bottom') return { p: [x + S, y + S], d: [-1, 0], n: [0, 1] }
  return { p: [x, y + S], d: [0, -1], n: [-1, 0] }
}

// 한 변의 선분 명령. 시작점에서 끝점까지 가며 돌기나 홈을 그린다.
function edge(c: number, r: number, side: Side): { start: string; cmds: string } {
  const { p, d, n } = frame(c, r, side)
  const b = bump(c, r, side)
  const at = (u: number, w: number) => `${(p[0] + d[0] * S * u + n[0] * S * w * b).toFixed(1)} ${(p[1] + d[1] * S * u + n[1] * S * w * b).toFixed(1)}`
  const end = at(1, 0)
  const start = `${p[0]} ${p[1]}`
  if (b === 0) return { start, cmds: `L ${end}` }
  const cmds = `L ${at(0.38, 0)} C ${at(0.38, 0.1)} ${at(0.3, 0.12)} ${at(0.3, 0.22)} C ${at(0.3, 0.34)} ${at(0.7, 0.34)} ${at(0.7, 0.22)} C ${at(0.7, 0.12)} ${at(0.62, 0.1)} ${at(0.62, 0)} L ${end}`
  return { start, cmds }
}

const cellPath = (c: number, r: number) => `M ${edge(c, r, 'top').start} ${SIDES.map((s) => edge(c, r, s).cmds).join(' ')} Z`
const sidePath = (c: number, r: number, s: Side) => {
  const e = edge(c, r, s)
  return `M ${e.start} ${e.cmds}`
}
const NEIGHBOR: Record<Side, Cell> = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] }

const center = ([c, r]: Cell): [number, number] => [PAD + c * S + S / 2, PAD + r * S + S / 2]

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
  // 그날 나서는 숙소와 돌아오는 숙소이다. 없으면 숙소 표시가 없다.
  homes: { start: Lodging; end: Lodging } | null
  // 숙소 단계에서 박마다 고른 지역이다.
  stayMarks?: { night: number; zoneId: string; selected: boolean }[]
  onZoneClick?: (zoneId: string) => void
  onPlaceClick?: (placeId: string) => void
}

export default function PuzzleMap({ places, focusId, markers, requiredIds, routes, homes, stayMarks, onZoneClick, onPlaceClick }: Props) {
  const width = MAP_COLS * S + PAD * 2
  const height = MAP_ROWS * S + PAD * 2
  const grid: [number, number][] = []
  for (let r = 0; r < MAP_ROWS; r++) for (let c = 0; c < MAP_COLS; c++) grid.push([c, r])
  const order = new Map(markers.map((m) => [m.placeId, m.order]))
  const focusCell = (() => {
    const p = places.find((x) => x.id === focusId)
    return p ? cellOf(p) : null
  })()

  return (
    <svg className="puzzle-map" viewBox={`0 0 ${width} ${height}`} role="group" aria-label="미항 퍼즐 지도. 지역마다 퍼즐 조각이 모여 있고 지역 사이는 빈 조각입니다.">
      {grid.map(([c, r]) => {
        const zone = zoneAt(c, r)
        const z = zones.find((x) => x.id === zone)
        return <path key={`${c},${r}`} d={cellPath(c, r)} className={z ? `piece tone-${z.tone}` : 'piece empty'} />
      })}
      {/* 지역 바깥 경계는 굵은 외곽선으로 강조한다. */}
      {grid.flatMap(([c, r]) => {
        const zone = zoneAt(c, r)
        if (!zone) return []
        return SIDES.filter((s) => {
          const [dc, dr] = NEIGHBOR[s]
          return zoneAt(c + dc, r + dr) !== zone
        }).map((s) => <path key={`${c},${r},${s}`} d={sidePath(c, r, s)} className="piece-edge" />)
      })}
      {zones.map((z) => {
        const cells = zoneCells(z.id)
        const cx = cells.reduce((sum, [c]) => sum + c, 0) / cells.length
        const cy = cells.reduce((sum, [, r]) => sum + r, 0) / cells.length
        const [x, y] = center([cx, cy])
        return (
          <g key={z.id}>
            {onZoneClick && (
              <g className="zone-hit" role="button" tabIndex={0} aria-label={`${z.name} 지역 고르기`} onClick={() => onZoneClick(z.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onZoneClick(z.id) } }}>
                {cells.map(([c, r]) => <path key={`${c},${r}`} d={cellPath(c, r)} className="hit" />)}
              </g>
            )}
            <text x={x} y={y - S * 0.62} className="zone-name" textAnchor="middle" dominantBaseline="middle">{z.name}</text>
          </g>
        )
      })}
      {focusCell && <path d={cellPath(focusCell[0], focusCell[1])} className="piece-focus" />}
      {routes.map((rt) => {
        if (rt.cells.length < 2) return null
        const pts = rt.cells.map((cell) => center(cell).join(',')).join(' ')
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
            <circle cx={x} cy={y} r={n !== undefined ? 11 : 5} />
            {n !== undefined && <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="map-order">{n}</text>}
            {required && <text x={x + 9} y={y - 9} textAnchor="middle" dominantBaseline="central" className="map-star">★</text>}
          </g>
        )
      })}
      {homes && (
        <g className="map-home" aria-hidden="true">
          {(() => {
            const [sx, sy] = center(cellOf(homes.start))
            const [ex, ey] = center(cellOf(homes.end))
            const same = homes.start.id === homes.end.id
            return (
              <>
                <text x={sx - 12} y={sy - 12} textAnchor="middle" dominantBaseline="central">{homes.start.icon}</text>
                {!same && <text x={ex - 12} y={ey - 12} textAnchor="middle" dominantBaseline="central">{homes.end.icon}</text>}
              </>
            )
          })()}
        </g>
      )}
      {stayMarks && (
        <g className="map-stays">
          {stayMarks.map((m, i) => {
            const [x, y] = center(zoneCells(m.zoneId)[0])
            const same = stayMarks.slice(0, i).filter((o) => o.zoneId === m.zoneId).length
            return (
              <g key={m.night} className={m.selected ? 'selected' : ''}>
                <circle cx={x - 14 + same * 15} cy={y + 14} r={8} />
                <text x={x - 14 + same * 15} y={y + 14} textAnchor="middle" dominantBaseline="central">{m.night}</text>
              </g>
            )
          })}
        </g>
      )}
    </svg>
  )
}
