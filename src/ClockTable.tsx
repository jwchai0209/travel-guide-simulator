import { useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import {
  TRAVEL_MINUTES, assemblyRange, checkSpan, endMinute, extensionMinutes, findSlot, formatMinute, isInBestHours, resizeSpan, snap, travelSegments,
} from './game/itinerary'
import type { DayPlan, PlaceCheck, Placement } from './game/itinerary'
import type { Guest, Place } from './data/types'

const C = 230
const R_GUEST = [186, 198] as const
const R_DAY = [172, 184] as const
const R_BLOCK = [60, 168] as const
const R_TICK = 212
// 끝단 핸들은 둥근 손잡이이다. 시작 손잡이는 안쪽, 종료 손잡이는 바깥쪽 가장자리에 두어 이웃 블록의 손잡이와 겹치지 않게 한다.
const KNOB_R_START = 84
const KNOB_R_END = 144
const KNOB_SIZE = 8
const KNOB_HIT = 14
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

// 반지름 방향으로 읽히는 글자의 위치와 회전각. 왼쪽 반은 뒤집어 읽기 쉽게 한다.
function radialLabel(fromMin: number, toMin: number) {
  const mid = toDeg((fromMin + toMin) / 2)
  const [x, y] = pt((R_BLOCK[0] + R_BLOCK[1]) / 2, mid)
  return { x, y, rot: mid <= 180 ? mid - 90 : mid + 90 }
}

type Mode = 'move' | 'start' | 'end' | 'preview'
type Span = { startMinute: number; durationMinutes: number }

interface Drag {
  placeId: string
  mode: Mode
  pointerMinute: number
  origStart: number
  x: number
  y: number
  moved: boolean
  cur: Span
  reason: PlaceCheck
}

interface Props {
  day: DayPlan
  guest: Guest
  places: Place[]
  picked: Place | null
  checkNew: (placeId: string, startMinute: number) => PlaceCheck
  onPlace: (startMinute: number) => void
  onRemove: (placeId: string) => void
  onUpdate: (placeId: string, span: Span) => void
  onInvalid: (reason: PlaceCheck) => void
}

export default function ClockTable({ day, guest, places, picked, checkNew, onPlace, onRemove, onUpdate, onInvalid }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const suppressClick = useRef(false)
  const [override, setOverride] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  // 누른 위치를 0시 기준 분으로 바꾼다. 0시가 위쪽이고 시계 방향이다.
  const minuteAt = (e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current!.getBoundingClientRect()
    const dx = e.clientX - (rect.left + rect.width / 2)
    const dy = e.clientY - (rect.top + rect.height / 2)
    return ((((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360) / 360) * 1440
  }
  const snapStart = (e: { clientX: number; clientY: number }) => snap(minuteAt(e)) % 1440

  // 미리보기 위치. 끌고 있으면 끄는 위치, 마우스를 움직였으면 그 위치, 아니면 적합 시간대의 가장 이른 빈 자리이다.
  const previewStart = picked
    ? drag?.mode === 'preview' && drag.moved ? drag.cur.startMinute : override ?? findSlot(day, picked, guest)
    : null

  const startDrag = (e: PointerEvent, placeId: string, mode: Mode, span: Span) => {
    svgRef.current!.setPointerCapture(e.pointerId)
    setDrag({
      placeId, mode, pointerMinute: minuteAt(e), origStart: span.startMinute, x: e.clientX, y: e.clientY, moved: false, cur: span, reason: 'ok',
    })
  }

  const handleMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) {
      if (picked && e.pointerType === 'mouse') setOverride(snapStart(e))
      return
    }
    const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PIXELS
    if (!moved) return
    const delta = ((((minuteAt(e) - drag.pointerMinute + 720) % 1440) + 1440) % 1440) - 720
    if (drag.mode === 'preview') {
      const start = snap(drag.origStart + delta)
      return setDrag({ ...drag, moved, cur: { startMinute: start, durationMinutes: picked?.stayMinutes ?? 0 }, reason: checkNew(drag.placeId, start) })
    }
    const orig = day.placements.find((p) => p.placeId === drag.placeId)
    if (!orig) return
    let cur: Span
    if (drag.mode === 'move') cur = { startMinute: snap(orig.startMinute + delta), durationMinutes: orig.durationMinutes }
    else if (drag.mode === 'end') cur = resizeSpan(day, drag.placeId, 'end', endMinute(orig) + delta, places)
    else cur = resizeSpan(day, drag.placeId, 'start', orig.startMinute + delta, places)
    setDrag({ ...drag, moved, cur, reason: checkSpan(day, drag.placeId, cur.startMinute, cur.startMinute + cur.durationMinutes) })
  }

  const finishDrag = () => {
    if (!drag) return
    suppressClick.current = true
    if (drag.mode === 'preview') {
      const start = drag.moved ? drag.cur.startMinute : previewStart
      if (start !== null) {
        setOverride(start)
        onPlace(start)
      }
    } else if (!drag.moved) {
      if (drag.mode === 'move') onRemove(drag.placeId)
    } else if (drag.reason === 'ok') {
      onUpdate(drag.placeId, drag.cur)
    } else {
      onInvalid(drag.reason)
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

  // 화면에 그리는 배치. 끌고 있는 블록은 끄는 위치로 바꿔서 그린다.
  const shown: Placement[] = day.placements.map((pl) =>
    drag && drag.moved && drag.mode !== 'preview' && drag.placeId === pl.placeId ? { ...pl, ...drag.cur } : pl,
  )
  const range = assemblyRange(shown)

  // 가운데에 미리보기나 드래그 중인 배치의 시각을 보여 준다.
  let info: string[] = []
  if (drag?.moved && drag.mode !== 'preview') {
    const pl = shown.find((p) => p.placeId === drag.placeId)!
    const ext = extensionMinutes(pl, places)
    info = [places.find((x) => x.id === pl.placeId)?.name ?? '', `${formatMinute(pl.startMinute)}부터`, `${formatMinute(endMinute(pl))}까지`, ...(ext > 0 ? [`연장 ${ext}분`] : [])]
  } else if (picked && previewStart !== null) {
    info = [picked.name, `${formatMinute(previewStart)}부터`, `${formatMinute(previewStart + picked.stayMinutes)}까지`]
  }

  const preview = (() => {
    if (!picked || previewStart === null) return null
    const pl: Placement = { placeId: picked.id, startMinute: previewStart, durationMinutes: picked.stayMinutes }
    return { pl, cls: checkNew(picked.id, previewStart) !== 'ok' ? 'bad' : isInBestHours(pl, places) ? '' : 'off' }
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
      onClick={handleClick}
    >
      <circle cx={C} cy={C} r={R_BLOCK[1] + 2} className="clock-face" />
      <path d={arc(R_GUEST, guest.earliestStart * 60, guest.latestEnd * 60)} className="clock-guest" />
      {range && <path d={arc(R_DAY, range.start, range.end)} className="clock-day" />}
      {Array.from({ length: 24 }, (_, h) => {
        const [x1, y1] = pt(R_BLOCK[1] + 2, toDeg(h * 60))
        const [x2, y2] = pt(h % 3 === 0 ? R_BLOCK[1] - 6 : R_BLOCK[1] - 2, toDeg(h * 60))
        return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} className="clock-tick" />
      })}
      {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => {
        const [x, y] = pt(R_TICK + 10, toDeg(h * 60))
        return <text key={h} x={x} y={y} className="clock-hour" textAnchor="middle" dominantBaseline="middle">{h}시</text>
      })}
      {travelSegments(shown).map((seg) => {
        const { x, y, rot } = radialLabel(seg.from, seg.to)
        return (
          <g key={seg.from} className="clock-travel">
            <path d={arc(R_BLOCK, seg.from, seg.to)} />
            <text x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle">이동 {TRAVEL_MINUTES}분</text>
          </g>
        )
      })}
      {shown.map((pl) => {
        const p = places.find((x) => x.id === pl.placeId)
        if (!p) return null
        const end = endMinute(pl)
        const dragging = drag?.moved && drag.mode !== 'preview' && drag.placeId === pl.placeId
        const cls = dragging && drag.reason !== 'ok' ? 'bad' : isInBestHours(pl, places) ? '' : 'off'
        const ext = extensionMinutes(pl, places)
        const { x, y, rot } = radialLabel(pl.startMinute, end)
        const origin = day.placements.find((o) => o.placeId === pl.placeId)!
        const [sx, sy] = pt(KNOB_R_START, toDeg(pl.startMinute))
        const [ex, ey] = pt(KNOB_R_END, toDeg(end))
        return (
          <g
            key={pl.placeId}
            className={`clock-block ${cls} ${dragging ? 'dragging' : ''}`}
            role="button"
            aria-label={`${p.name}, ${formatMinute(pl.startMinute)}부터 ${formatMinute(end)}까지${ext > 0 ? `, 연장 ${ext}분` : ''}${cls === 'off' ? ', 시간대 감점' : ''}. 짧게 누르면 제거하고 끌면 옮깁니다.`}
            onPointerDown={(e) => startDrag(e, pl.placeId, 'move', { startMinute: origin.startMinute, durationMinutes: origin.durationMinutes })}
          >
            <path d={arc(R_BLOCK, pl.startMinute, end)} />
            <text x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle">{p.name}</text>
            <g className="clock-knob" onPointerDown={(e) => { e.stopPropagation(); startDrag(e, pl.placeId, 'start', origin) }}>
              <circle cx={sx} cy={sy} r={KNOB_HIT} className="hit" />
              <circle cx={sx} cy={sy} r={KNOB_SIZE} />
            </g>
            <g className="clock-knob" onPointerDown={(e) => { e.stopPropagation(); startDrag(e, pl.placeId, 'end', origin) }}>
              <circle cx={ex} cy={ey} r={KNOB_HIT} className="hit" />
              <circle cx={ex} cy={ey} r={KNOB_SIZE} />
            </g>
          </g>
        )
      })}
      {preview && picked && (
        <g
          className={`clock-preview ${preview.cls}`}
          onPointerDown={(e) => startDrag(e, picked.id, 'preview', { startMinute: preview.pl.startMinute, durationMinutes: picked.stayMinutes })}
        >
          <path d={arc(R_BLOCK, preview.pl.startMinute, endMinute(preview.pl))} />
        </g>
      )}
      {info.map((line, i) => (
        <text key={i} x={C} y={C + (i - (info.length - 1) / 2) * 15} className="clock-info" textAnchor="middle" dominantBaseline="middle">{line}</text>
      ))}
    </svg>
  )
}
