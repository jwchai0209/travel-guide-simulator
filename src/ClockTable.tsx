import { useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { checkPlacement, checkSpan, endMinute, extensionMinutes, formatMinute, isInBestHours, resizeSpan, snap } from './game/itinerary'
import type { DayPlan, Placement } from './game/itinerary'
import type { Guest, Place } from './data/types'

const C = 230
const R_GUEST = [186, 198] as const
const R_DAY = [172, 184] as const
const R_BLOCK = [60, 168] as const
const R_TICK = 212
const HANDLE_MINUTES = 8
const DRAG_PIXELS = 5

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

type Mode = 'move' | 'start' | 'end'
type Span = { startMinute: number; durationMinutes: number }

interface Drag {
  placeId: string
  mode: Mode
  pointerMinute: number
  x: number
  y: number
  moved: boolean
  cur: Span
  valid: boolean
}

interface Props {
  day: DayPlan
  guest: Guest
  places: Place[]
  picked: Place | null
  onPlace: (startMinute: number) => void
  onRemove: (placeId: string) => void
  onUpdate: (placeId: string, span: Span) => void
}

export default function ClockTable({ day, guest, places, picked, onPlace, onRemove, onUpdate }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const suppressClick = useRef(false)
  const [hover, setHover] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  // 누른 위치를 0시 기준 분으로 바꾼다. 0시가 위쪽이고 시계 방향이다.
  const minuteAt = (e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current!.getBoundingClientRect()
    const dx = e.clientX - (rect.left + rect.width / 2)
    const dy = e.clientY - (rect.top + rect.height / 2)
    return ((((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360) / 360) * 1440
  }
  const snapStart = (e: { clientX: number; clientY: number }) => snap(minuteAt(e)) % 1440

  const startDrag = (e: PointerEvent, pl: Placement, mode: Mode) => {
    svgRef.current!.setPointerCapture(e.pointerId)
    setDrag({
      placeId: pl.placeId, mode, pointerMinute: minuteAt(e), x: e.clientX, y: e.clientY, moved: false,
      cur: { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes }, valid: true,
    })
  }

  const handleMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) {
      if (picked) setHover(snapStart(e))
      return
    }
    const orig = day.placements.find((p) => p.placeId === drag.placeId)
    if (!orig) return
    const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PIXELS
    if (!moved) return
    const delta = ((((minuteAt(e) - drag.pointerMinute + 720) % 1440) + 1440) % 1440) - 720
    let cur: Span
    if (drag.mode === 'move') cur = { startMinute: snap(orig.startMinute + delta), durationMinutes: orig.durationMinutes }
    else if (drag.mode === 'end') cur = resizeSpan(day, drag.placeId, 'end', endMinute(orig) + delta, places)
    else cur = resizeSpan(day, drag.placeId, 'start', orig.startMinute + delta, places)
    const valid = checkSpan(day, drag.placeId, cur.startMinute, cur.startMinute + cur.durationMinutes) === 'ok'
    setDrag({ ...drag, moved, cur, valid })
  }

  const finishDrag = () => {
    if (!drag) return
    suppressClick.current = true
    if (!drag.moved) {
      if (drag.mode === 'move') onRemove(drag.placeId)
    } else if (drag.valid) {
      onUpdate(drag.placeId, drag.cur)
    }
    setDrag(null)
  }

  const handleClick = (e: MouseEvent<SVGSVGElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    if (picked) onPlace(snapStart(e))
  }

  const spanOf = (pl: Placement): Span =>
    drag && drag.placeId === pl.placeId && drag.moved ? drag.cur : { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes }

  // 가운데에 미리보기나 드래그 중인 배치의 시각을 보여 준다.
  let info: string[] = []
  if (drag?.moved) {
    const pl = day.placements.find((p) => p.placeId === drag.placeId)!
    const p = places.find((x) => x.id === pl.placeId)
    const ext = extensionMinutes({ ...pl, ...drag.cur }, places)
    info = [p?.name ?? '', `${formatMinute(drag.cur.startMinute)}부터`, `${formatMinute(drag.cur.startMinute + drag.cur.durationMinutes)}까지`, ...(ext > 0 ? [`연장 ${ext}분`] : [])]
  } else if (picked && hover !== null) {
    info = [picked.name, `${formatMinute(hover)}부터`, `${formatMinute(hover + picked.stayMinutes)}까지`]
  }

  const preview = (() => {
    if (!picked || hover === null || drag) return null
    const pl: Placement = { placeId: picked.id, startMinute: hover, durationMinutes: picked.stayMinutes }
    const check = checkPlacement(day, picked.id, hover, places)
    return { pl, cls: check !== 'ok' ? 'bad' : isInBestHours(pl, places) ? '' : 'off' }
  })()

  return (
    <svg
      ref={svgRef}
      className={picked ? 'clock can-place' : 'clock'}
      viewBox={`0 0 ${C * 2} ${C * 2}`}
      role="img"
      aria-label="하루 24시간 원형 시간표. 0시가 위쪽이고 시계 방향으로 흐릅니다."
      onPointerDownCapture={() => { suppressClick.current = false }}
      onPointerMove={handleMove}
      onPointerUp={finishDrag}
      onPointerCancel={() => setDrag(null)}
      onPointerLeave={() => { if (!drag) setHover(null) }}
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
      {day.placements.map((orig) => {
        const p = places.find((x) => x.id === orig.placeId)
        if (!p) return null
        const span = spanOf(orig)
        const pl: Placement = { placeId: orig.placeId, ...span }
        const end = endMinute(pl)
        const dragging = drag?.moved && drag.placeId === orig.placeId
        const cls = dragging && !drag.valid ? 'bad' : isInBestHours(pl, places) ? '' : 'off'
        const ext = extensionMinutes(pl, places)
        const mid = toDeg((pl.startMinute + end) / 2)
        const [tx, ty] = pt((R_BLOCK[0] + R_BLOCK[1]) / 2, mid)
        const rot = mid <= 180 ? mid - 90 : mid + 90
        return (
          <g
            key={orig.placeId}
            className={`clock-block ${cls} ${dragging ? 'dragging' : ''}`}
            role="button"
            aria-label={`${p.name}, ${formatMinute(pl.startMinute)}부터 ${formatMinute(end)}까지${ext > 0 ? `, 연장 ${ext}분` : ''}${cls === 'off' ? ', 시간대 감점' : ''}. 짧게 누르면 제거하고 끌면 옮깁니다.`}
            onPointerDown={(e) => startDrag(e, orig, 'move')}
          >
            <path d={arc(R_BLOCK, pl.startMinute, end)} />
            <text x={tx} y={ty} transform={`rotate(${rot} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="middle">{p.name}</text>
            <path
              d={arc(R_BLOCK, pl.startMinute, pl.startMinute + HANDLE_MINUTES)}
              className="clock-handle"
              onPointerDown={(e) => { e.stopPropagation(); startDrag(e, orig, 'start') }}
            />
            <path
              d={arc(R_BLOCK, end - HANDLE_MINUTES, end)}
              className="clock-handle"
              onPointerDown={(e) => { e.stopPropagation(); startDrag(e, orig, 'end') }}
            />
          </g>
        )
      })}
      {preview && (
        <g className={`clock-preview ${preview.cls}`}>
          <path d={arc(R_BLOCK, preview.pl.startMinute, endMinute(preview.pl))} />
        </g>
      )}
      {info.map((line, i) => (
        <text key={i} x={C} y={C + (i - (info.length - 1) / 2) * 15} className="clock-info" textAnchor="middle" dominantBaseline="middle">{line}</text>
      ))}
    </svg>
  )
}
