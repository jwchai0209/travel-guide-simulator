import { useRef, useState } from 'react'
import type { MouseEvent, PointerEvent, RefObject } from 'react'
import { C, R_BLOCK, R_DAY, R_FACE, R_GUEST, R_LABEL, arc, minuteFromPoint, pt, radialLabel, toDeg } from './clockGeometry'
import { modeById } from './data/transport'
import { zoneTone } from './data/zones'
import {
  assemblyRange, buildLegs, checkSpan, dayBounds, endMinute, extensionMinutes, formatMinute, isInBestHours, lodgingOf, modeOf, previewLegs, resizeSpan, snap,
  travelSegments,
} from './game/itinerary'
import type { Itinerary, PlaceCheck, Placement } from './game/itinerary'
import type { Guest, Place } from './data/types'

// 끝단 핸들은 둥근 손잡이이다. 시작 손잡이는 안쪽, 종료 손잡이는 바깥쪽 가장자리에 두어 이웃 블록의 손잡이와 겹치지 않게 한다.
const KNOB_R_START = 84
const KNOB_R_END = 144
const KNOB_SIZE = 8
const KNOB_HIT = 14
const DRAG_PIXELS = 5
// 밤 구간은 23시부터 6시까지이다. 자정을 지나므로 두 조각으로 그린다.
const NIGHT = [[23 * 60, 24 * 60], [0, 6 * 60]] as const

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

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
  itinerary: Itinerary
  dayIndex: number
  guest: Guest
  places: Place[]
  svgRef: RefObject<SVGSVGElement | null>
  // 가운데에 보여 줄 날짜 이름과 그날 시간대 감점 합계이다.
  dayLabel: string
  penalty: number
  ghost: { place: Place; start: number } | null
  marker: number | null
  checkNew: (placeId: string, startMinute: number) => PlaceCheck
  // 빈 구간을 누르면 누른 시각과 누른 화면 좌표를 알린다.
  onEmptyClick: (startMinute: number, clientX: number, clientY: number) => void
  onLegClick: (legKey: string) => void
  onRemove: (placeId: string) => void
  onUpdate: (placeId: string, span: Span) => void
  onInvalid: (reason: PlaceCheck) => void
}

export default function ClockTable({
  itinerary, dayIndex, guest, places, svgRef, dayLabel, penalty, ghost, marker, checkNew, onEmptyClick, onLegClick, onRemove, onUpdate, onInvalid,
}: Props) {
  const suppressClick = useRef(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const day = itinerary.days[dayIndex]
  const lodging = lodgingOf(itinerary)
  const bounds = dayBounds(itinerary, dayIndex)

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
    else if (drag.mode === 'end') cur = resizeSpan(itinerary, dayIndex, drag.placeId, 'end', endMinute(orig) + delta, places)
    else cur = resizeSpan(itinerary, dayIndex, drag.placeId, 'start', orig.startMinute + delta, places)
    const reason = checkSpan(itinerary, dayIndex, drag.placeId, drag.placeId, cur.startMinute, cur.startMinute + cur.durationMinutes, places, modeOf(orig))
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

  // 블록이 아닌 곳을 누르면 그 시각의 추천을 연다.
  const handleClick = (e: MouseEvent<SVGSVGElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    const p = pointAt(e)
    if (p.inside) onEmptyClick(snap(p.minute) % 1440, e.clientX, e.clientY)
  }

  // 화면에 그리는 배치. 끌고 있는 블록은 끄는 위치로 바꿔서 그린다.
  const shown: Placement[] = day.placements.map((pl) => (drag && drag.moved && drag.placeId === pl.placeId ? { ...pl, ...drag.cur } : pl))
  const range = assemblyRange(shown, day.returnMode, lodging, places)
  const legs = buildLegs(shown, day.returnMode, lodging, places)
  const segments = travelSegments(legs)
  const ghostLegs = ghost ? previewLegs(itinerary, dayIndex, ghost.place.id, ghost.start, ghost.place.stayMinutes, places) : { before: null, after: null }
  const legText = (l: { mode: string; minutes: number }) => `${modeById(l.mode).name} ${l.minutes}분`

  // 가운데 글자. 끌고 있으면 끄는 배치, 미리보기가 있으면 미리보기, 아니면 날짜와 집결 해산과 감점이다.
  let info: string[]
  if (drag?.moved) {
    const pl = shown.find((p) => p.placeId === drag.placeId)!
    const ext = extensionMinutes(pl, places)
    info = [places.find((x) => x.id === pl.placeId)?.name ?? '', `${formatMinute(pl.startMinute)}부터`, `${formatMinute(endMinute(pl))}까지`, ...(ext > 0 ? [`연장 ${ext}분`] : [])]
  } else if (ghost) {
    info = [
      ghost.place.name,
      `${formatMinute(ghost.start)}부터`,
      `${formatMinute(ghost.start + ghost.place.stayMinutes)}까지`,
      ...(ghostLegs.before ? [`앞 ${legText(ghostLegs.before)}`] : []),
      ...(ghostLegs.after ? [`뒤 ${legText(ghostLegs.after)}`] : []),
    ]
  } else {
    info = [dayLabel, range ? `집결 ${formatMinute(range.start)}` : '배치 없음', ...(range ? [`해산 ${formatMinute(range.end)}`] : []), `감점 ${penalty}점`]
  }

  const preview = (() => {
    if (!ghost) return null
    const pl: Placement = { placeId: ghost.place.id, startMinute: ghost.start, durationMinutes: ghost.place.stayMinutes }
    return { pl, cls: checkNew(ghost.place.id, ghost.start) !== 'ok' ? 'bad' : isInBestHours(pl, places) ? '' : 'off' }
  })()

  // 비행기 블록. 첫날은 0시부터 공항에서 숙소까지 도착하는 시각까지, 마지막날은 숙소 출발 시각부터 하루 끝까지이다.
  const planes: { key: string; from: number; to: number; label: string }[] = []
  if (bounds.arrivalEnd !== null) planes.push({ key: 'arrival', from: 0, to: bounds.arrivalEnd, label: `비행기 도착 ${clock(itinerary.arrival)}` })
  if (bounds.departureStart !== null) planes.push({ key: 'departure', from: bounds.departureStart, to: 1440, label: `비행기 출발 ${clock(itinerary.departure)}` })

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
      <defs>
        <pattern id="hatch-off" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" className="hatch-line" />
        </pattern>
        <pattern id="hatch-bad" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 0L8 8M8 0L0 8" className="hatch-line bad" />
        </pattern>
        <pattern id="hatch-plane" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="10" className="hatch-line plane" />
        </pattern>
      </defs>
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
      {planes.map((p) => (
        <g key={p.key} className={`clock-plane ${p.key}`} role="img" aria-label={`${p.label}. 이 시간에는 장소를 배치할 수 없습니다.`}>
          <path className="fill" d={arc(R_BLOCK, p.from, p.to)} />
          <path d={arc(R_BLOCK, p.from, p.to)} fill="url(#hatch-plane)" className="hatch" />
        </g>
      ))}
      {segments.map((seg, i) => (
        <g
          key={seg.key}
          className="clock-travel"
          role="button"
          aria-label={`${legs[i].fromPlace.name}에서 ${legs[i].toPlace.name}으로 ${modeById(seg.mode).name}로 ${seg.minutes}분 이동. 누르면 이동 수단을 고릅니다.`}
          onClick={(e) => { e.stopPropagation(); onLegClick(seg.key) }}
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
        const origin = day.placements.find((o) => o.placeId === pl.placeId)!
        const [sx, sy] = pt(KNOB_R_START, toDeg(pl.startMinute))
        const [ex, ey] = pt(KNOB_R_END, toDeg(end))
        return (
          <g
            key={pl.placeId}
            className={`clock-block tone-${zoneTone(p.zoneId)} ${cls} ${dragging ? 'dragging' : ''}`}
            role="button"
            aria-label={`${p.name}, ${formatMinute(pl.startMinute)}부터 ${formatMinute(end)}까지${ext > 0 ? `, 연장 ${ext}분` : ''}${cls === 'off' ? ', 시간대 감점' : ''}. 짧게 누르면 제거하고 끌면 옮깁니다.`}
            onPointerDown={(e) => startDrag(e, pl.placeId, 'move', { startMinute: origin.startMinute, durationMinutes: origin.durationMinutes })}
          >
            <path className="fill" d={arc(R_BLOCK, pl.startMinute, end)} />
            {cls !== '' && <path className="hatch" d={arc(R_BLOCK, pl.startMinute, end)} fill={cls === 'off' ? 'url(#hatch-off)' : 'url(#hatch-bad)'} />}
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
      {/* 블록 이름은 모든 블록과 손잡이보다 위층에 그려서 손잡이에 가려지지 않게 한다. */}
      {shown.map((pl) => {
        const p = places.find((x) => x.id === pl.placeId)
        if (!p) return null
        const { x, y, rot } = radialLabel(pl.startMinute, endMinute(pl))
        return <text key={`name-${pl.placeId}`} className="clock-name" x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle" aria-hidden="true">{p.name}</text>
      })}
      {planes.map((p) => {
        const { x, y, rot } = radialLabel(p.from, p.to)
        return <text key={`plane-${p.key}`} className="clock-plane-label" x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle" aria-hidden="true">✈ {p.label}</text>
      })}
      {ghost && [ghostLegs.before, ghostLegs.after].map((l) => l && (
        <g key={`ghost-leg-${l.from}`} className="clock-travel ghost">
          <path d={arc(R_BLOCK, l.from, l.from + l.minutes)} />
        </g>
      ))}
      {preview && ghost && (
        <g className={`clock-preview tone-${zoneTone(ghost.place.zoneId)} ${preview.cls}`}>
          <path className="fill" d={arc(R_BLOCK, preview.pl.startMinute, endMinute(preview.pl))} />
          {preview.cls !== '' && <path className="hatch" d={arc(R_BLOCK, preview.pl.startMinute, endMinute(preview.pl))} fill={preview.cls === 'off' ? 'url(#hatch-off)' : 'url(#hatch-bad)'} />}
        </g>
      )}
      {segments.map((seg) => {
        const { x, y, rot } = radialLabel(seg.from, seg.to)
        return (
          <text key={`label-${seg.key}`} className="clock-travel-label" x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle">
            {modeById(seg.mode).name} {seg.minutes}분
          </text>
        )
      })}
      {ghost && [ghostLegs.before, ghostLegs.after].map((l) => {
        if (!l) return null
        const { x, y, rot } = radialLabel(l.from, l.from + l.minutes)
        return (
          <text key={`ghost-label-${l.from}`} className="clock-travel-label ghost" x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle">
            {legText(l)}
          </text>
        )
      })}
      {marker !== null && (() => {
        const [x1, y1] = pt(R_BLOCK[0], toDeg(marker))
        const [x2, y2] = pt(R_FACE, toDeg(marker))
        return <line x1={x1} y1={y1} x2={x2} y2={y2} className="clock-marker" />
      })()}
      {info.map((line, i) => (
        <text key={i} x={C} y={C + (i - (info.length - 1) / 2) * 16} className={i === 0 ? 'clock-info head' : 'clock-info'} textAnchor="middle" dominantBaseline="middle">{line}</text>
      ))}
    </svg>
  )
}
