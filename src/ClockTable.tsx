import { useRef, useState } from 'react'
import type { MouseEvent, PointerEvent, RefObject } from 'react'
import { C, R_BLOCK, R_DAY, R_FACE, R_GUEST, R_LABEL, arc, minuteFromPoint, pt, radialLabel, toDeg } from './clockGeometry'
import { modeById } from './data/transport'
import {
  assemblyRange, checkSpan, endMinute, extensionMinutes, formatMinute, isInBestHours, modeOf, resizeSpan, snap, travelSegments,
} from './game/itinerary'
import type { DayPlan, PlaceCheck, Placement } from './game/itinerary'
import type { Guest, Place } from './data/types'

// 끝단 핸들은 둥근 손잡이이다. 시작 손잡이는 안쪽, 종료 손잡이는 바깥쪽 가장자리에 두어 이웃 블록의 손잡이와 겹치지 않게 한다.
const KNOB_R_START = 84
const KNOB_R_END = 144
const KNOB_SIZE = 8
const KNOB_HIT = 14
const DRAG_PIXELS = 5
// 밤 구간은 23시부터 6시까지이다. 자정을 지나므로 두 조각으로 그린다.
const NIGHT = [[23 * 60, 24 * 60], [0, 6 * 60]] as const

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
  reason: PlaceCheck
}

interface Props {
  day: DayPlan
  guest: Guest
  places: Place[]
  svgRef: RefObject<SVGSVGElement | null>
  ghost: { place: Place; start: number } | null
  marker: number | null
  checkNew: (placeId: string, startMinute: number) => PlaceCheck
  onEmptyClick: (startMinute: number) => void
  onLegClick: (toPlaceId: string) => void
  onRemove: (placeId: string) => void
  onUpdate: (placeId: string, span: Span) => void
  onInvalid: (reason: PlaceCheck) => void
}

export default function ClockTable({ day, guest, places, svgRef, ghost, marker, checkNew, onEmptyClick, onLegClick, onRemove, onUpdate, onInvalid }: Props) {
  const suppressClick = useRef(false)
  const [drag, setDrag] = useState<Drag | null>(null)

  const pointAt = (e: { clientX: number; clientY: number }) => minuteFromPoint(svgRef.current!.getBoundingClientRect(), e.clientX, e.clientY)

  const startDrag = (e: PointerEvent, placeId: string, mode: Mode, span: Span) => {
    svgRef.current!.setPointerCapture(e.pointerId)
    setDrag({ placeId, mode, pointerMinute: pointAt(e).minute, x: e.clientX, y: e.clientY, moved: false, cur: span, reason: 'ok' })
  }

  const handleMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) return
    const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PIXELS
    if (!moved) return
    const orig = day.placements.find((p) => p.placeId === drag.placeId)
    if (!orig) return
    const delta = ((((pointAt(e).minute - drag.pointerMinute + 720) % 1440) + 1440) % 1440) - 720
    let cur: Span
    if (drag.mode === 'move') cur = { startMinute: snap(orig.startMinute + delta), durationMinutes: orig.durationMinutes }
    else if (drag.mode === 'end') cur = resizeSpan(day, drag.placeId, 'end', endMinute(orig) + delta, places)
    else cur = resizeSpan(day, drag.placeId, 'start', orig.startMinute + delta, places)
    const reason = checkSpan(day, drag.placeId, drag.placeId, cur.startMinute, cur.startMinute + cur.durationMinutes, places, modeOf(orig))
    setDrag({ ...drag, moved, cur, reason })
  }

  const finishDrag = () => {
    if (!drag) return
    suppressClick.current = true
    if (!drag.moved) {
      if (drag.mode === 'move') onRemove(drag.placeId)
    } else if (drag.reason === 'ok') {
      onUpdate(drag.placeId, drag.cur)
    } else {
      onInvalid(drag.reason)
    }
    setDrag(null)
  }

  // 블록이 아닌 곳을 누르면 그 시각의 추천 목록을 연다.
  const handleClick = (e: MouseEvent<SVGSVGElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    const p = pointAt(e)
    if (p.inside) onEmptyClick(snap(p.minute) % 1440)
  }

  // 화면에 그리는 배치. 끌고 있는 블록은 끄는 위치로 바꿔서 그린다.
  const shown: Placement[] = day.placements.map((pl) => (drag && drag.moved && drag.placeId === pl.placeId ? { ...pl, ...drag.cur } : pl))
  const range = assemblyRange(shown)
  const segments = travelSegments(shown, places)

  // 가운데에 끌고 있는 배치나 카드 미리보기의 시각을 보여 준다.
  let info: string[] = []
  if (drag?.moved) {
    const pl = shown.find((p) => p.placeId === drag.placeId)!
    const ext = extensionMinutes(pl, places)
    info = [places.find((x) => x.id === pl.placeId)?.name ?? '', `${formatMinute(pl.startMinute)}부터`, `${formatMinute(endMinute(pl))}까지`, ...(ext > 0 ? [`연장 ${ext}분`] : [])]
  } else if (ghost) {
    info = [ghost.place.name, `${formatMinute(ghost.start)}부터`, `${formatMinute(ghost.start + ghost.place.stayMinutes)}까지`]
  }

  const preview = (() => {
    if (!ghost) return null
    const pl: Placement = { placeId: ghost.place.id, startMinute: ghost.start, durationMinutes: ghost.place.stayMinutes }
    return { pl, cls: checkNew(ghost.place.id, ghost.start) !== 'ok' ? 'bad' : isInBestHours(pl, places) ? '' : 'off' }
  })()

  return (
    <svg
      ref={svgRef}
      className="clock"
      viewBox={`0 0 ${C * 2} ${C * 2}`}
      role="img"
      aria-label="하루 24시간 원형 시간표. 0시가 위쪽이고 12시가 아래쪽이며 시계 방향으로 흐릅니다. 23시부터 6시까지는 어둡게 표시합니다."
      onPointerDownCapture={() => { suppressClick.current = false }}
      onPointerMove={handleMove}
      onPointerUp={finishDrag}
      onPointerCancel={() => setDrag(null)}
      onClick={handleClick}
    >
      <circle cx={C} cy={C} r={R_FACE} className="clock-face" />
      {NIGHT.map(([from, to]) => <path key={from} d={arc([R_BLOCK[0], R_FACE], from, to)} className="clock-night" />)}
      <path d={arc(R_GUEST, guest.earliestStart * 60, guest.latestEnd * 60)} className="clock-guest" />
      {range && <path d={arc(R_DAY, range.start, range.end)} className="clock-day" />}
      {Array.from({ length: 24 }, (_, h) => {
        const [x1, y1] = pt(R_FACE, toDeg(h * 60))
        const [x2, y2] = pt(h % 2 === 0 ? R_FACE - 9 : R_FACE - 5, toDeg(h * 60))
        return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} className="clock-tick" />
      })}
      {Array.from({ length: 12 }, (_, i) => i * 2).map((h) => {
        const [x, y] = pt(R_LABEL, toDeg(h * 60))
        return <text key={h} x={x} y={y} className="clock-hour" textAnchor="middle" dominantBaseline="middle">{h}시</text>
      })}
      {segments.map((seg) => (
        <g
          key={seg.toPlaceId}
          className="clock-travel"
          role="button"
          aria-label={`${modeById(seg.mode).name}로 ${seg.minutes}분 이동. 누르면 이동 수단을 고릅니다.`}
          onClick={(e) => { e.stopPropagation(); onLegClick(seg.toPlaceId) }}
        >
          <path d={arc(R_BLOCK, seg.from, seg.to)} />
        </g>
      ))}
      {shown.map((pl) => {
        const p = places.find((x) => x.id === pl.placeId)
        if (!p) return null
        const end = endMinute(pl)
        const dragging = drag?.moved && drag.placeId === pl.placeId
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
      {segments.map((seg) => {
        const { x, y, rot } = radialLabel(seg.from, seg.to)
        return (
          <text key={`label-${seg.toPlaceId}`} className="clock-travel-label" x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle">
            {modeById(seg.mode).name} {seg.minutes}분
          </text>
        )
      })}
      {marker !== null && (() => {
        const [x1, y1] = pt(R_BLOCK[0], toDeg(marker))
        const [x2, y2] = pt(R_FACE, toDeg(marker))
        return <line x1={x1} y1={y1} x2={x2} y2={y2} className="clock-marker" />
      })()}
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
