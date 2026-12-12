import type { MouseEvent } from 'react'
import { SNAP_MINUTES, endMinute, formatMinute, isInBestHours } from './game/itinerary'
import type { DayPlan } from './game/itinerary'
import type { Guest, Place } from './data/types'

const C = 230
const R_GUEST = [186, 198] as const
const R_DAY = [172, 184] as const
const R_BLOCK = [60, 168] as const
const R_TICK = 212

const toDeg = (minute: number) => (minute / 1440) * 360
const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180
  return [C + r * Math.sin(a), C - r * Math.cos(a)] as const
}

function arc([r0, r1]: readonly [number, number], fromMin: number, toMin: number): string {
  const a1 = toDeg(fromMin)
  const a2 = Math.min(toDeg(toMin), a1 + 359.99)
  const large = a2 - a1 > 180 ? 1 : 0
  const [x1, y1] = pt(r1, a1)
  const [x2, y2] = pt(r1, a2)
  const [x3, y3] = pt(r0, a2)
  const [x4, y4] = pt(r0, a1)
  return `M ${x1} ${y1} A ${r1} ${r1} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${r0} ${r0} 0 ${large} 0 ${x4} ${y4} Z`
}

interface Props {
  day: DayPlan
  guest: Guest
  places: Place[]
  canPlace: boolean
  onPlace: (startMinute: number) => void
  onRemove: (placeId: string) => void
}

export default function ClockTable({ day, guest, places, canPlace, onPlace, onRemove }: Props) {
  const handleClick = (e: MouseEvent<SVGSVGElement>) => {
    if (!canPlace) return
    const rect = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - (rect.left + rect.width / 2)
    const dy = e.clientY - (rect.top + rect.height / 2)
    const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
    onPlace((Math.round(((deg / 360) * 1440) / SNAP_MINUTES) * SNAP_MINUTES) % 1440)
  }

  return (
    <svg
      className={canPlace ? 'clock can-place' : 'clock'}
      viewBox={`0 0 ${C * 2} ${C * 2}`}
      role="img"
      aria-label="하루 24시간 원형 시간표. 0시가 위쪽이고 시계 방향으로 흐릅니다."
      onClick={handleClick}
    >
      <circle cx={C} cy={C} r={R_BLOCK[1] + 2} className="clock-face" />
      <path d={arc(R_GUEST, guest.earliestStart * 60, guest.latestEnd * 60)} className="clock-guest" />
      {day.end > day.start && <path d={arc(R_DAY, day.start * 60, day.end * 60)} className="clock-day" />}
      {Array.from({ length: 24 }, (_, h) => {
        const [x1, y1] = pt(R_BLOCK[1] + 2, toDeg(h * 60))
        const [x2, y2] = pt(h % 3 === 0 ? R_BLOCK[1] - 6 : R_BLOCK[1] - 2, toDeg(h * 60))
        return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} className="clock-tick" />
      })}
      {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => {
        const [x, y] = pt(R_TICK + 10, toDeg(h * 60))
        return <text key={h} x={x} y={y} className="clock-hour" textAnchor="middle" dominantBaseline="middle">{h}시</text>
      })}
      {day.placements.map((pl) => {
        const p = places.find((x) => x.id === pl.placeId)
        if (!p) return null
        const end = endMinute(pl, places)
        const fit = isInBestHours(pl, places)
        const mid = toDeg((pl.startMinute + end) / 2)
        const [tx, ty] = pt((R_BLOCK[0] + R_BLOCK[1]) / 2, mid)
        const rot = mid <= 180 ? mid - 90 : mid + 90
        return (
          <g
            key={pl.placeId}
            className={fit ? 'clock-block' : 'clock-block off'}
            onClick={(e) => { e.stopPropagation(); onRemove(pl.placeId) }}
            role="button"
            aria-label={`${p.name}, ${formatMinute(pl.startMinute)}부터 ${formatMinute(end)}까지${fit ? '' : ', 시간대 감점'}. 누르면 제거합니다.`}
          >
            <path d={arc(R_BLOCK, pl.startMinute, end)} />
            <text x={tx} y={ty} transform={`rotate(${rot} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="middle">{p.name}</text>
          </g>
        )
      })}
    </svg>
  )
}
