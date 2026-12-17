import { useRef, useState } from 'react'
import type { MouseEvent, PointerEvent, RefObject } from 'react'
import { C, R_BLOCK, R_GUEST, R_DAY, R_FACE, R_LABEL, arc, minuteFromPoint, pt, radialLabel, toDeg } from './clockGeometry'
import { modeById } from './data/transport'
import { zoneTone } from './data/zones'
import {
  assemblyRange, buildLegs, checkSpan, dayBounds, endMinute, extensionMinutes, formatMinute, SNAP_MINUTES, OUT_OF_HOURS_PENALTY, IN_BEST_HOURS_BONUS, pushSpan, slotCount, homeEnd, homeStart, isInBestHours, isRentalDay, resizeSpan, snap, ticketOf,
  travelSegments,
} from './game/itinerary'
import type { Itinerary, PlaceCheck, Placement } from './game/itinerary'
import type { Place } from './data/types'
import { t } from './strings'

// 끝단 핸들은 둥근 손잡이이다. 시작 손잡이는 안쪽, 종료 손잡이는 바깥쪽 가장자리에 두어 이웃 블록의 손잡이와 겹치지 않게 한다.
const KNOB_R_START = 84
const KNOB_R_END = 144
const KNOB_SIZE = 8
const KNOB_HIT = 14
const DRAG_PIXELS = 5
// 밤 구간은 23시부터 6시까지이다. 자정을 지나므로 두 조각으로 그린다.
// 이동 구간은 눌리는 영역을 위아래와 앞뒤로 넓힌다. 이웃 블록이 위에 그려지므로 블록은 그대로 눌린다.
const HIT_RADII = [R_BLOCK[0] - 8, R_BLOCK[1] + 12] as const
const HIT_PAD_MINUTES = 8
const NIGHT = [[23 * 60, 24 * 60], [0, 6 * 60]] as const

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

type Mode = 'move' | 'start' | 'end'
type Span = { startMinute: number; durationMinutes: number }

interface Drag {
  placeId: string
  // 누르기 시작할 때 이미 활성화된 블록이었는지이다. 활성화된 블록만 끌어서 옮긴다.
  wasActive: boolean
  mode: Mode
  pointerMinute: number
  x: number
  y: number
  moved: boolean
  cur: Span
  reason: PlaceCheck
  // 길이를 조절할 때 뒤 일정을 민 결과이다. 옮기기에서는 null이다.
  pushed: Placement[] | null
}

interface Props {
  itinerary: Itinerary
  dayIndex: number
  places: Place[]
  svgRef: RefObject<SVGSVGElement | null>
  // 가운데에 보여 줄 날짜 이름과 그날 시간대 감점 합계이다.
  dayLabel: string
  penalty: number
  bonus: number
  marker: number | null
  // 활성화한 배치. 활성화한 블록만 끌어서 옮기고 양 끝 손잡이로 길이를 조절할 수 있다.
  activeId: string | null
  // 손님 필수 장소. 이름 앞에 별을 붙인다.
  requiredIds: string[]
  onActivate: (placeId: string | null) => void
  // 빈 구간을 누르면 누른 시각과 누른 화면 좌표를 알린다.
  onEmptyClick: (startMinute: number, clientX: number, clientY: number) => void
  onLegClick: (legKey: string) => void
  onUpdate: (placeId: string, span: Span) => void
  onInvalid: (reason: PlaceCheck) => void
}

export default function ClockTable({
  itinerary, dayIndex, places, svgRef, dayLabel, penalty, bonus, marker, activeId, requiredIds, onActivate, onEmptyClick, onLegClick, onUpdate, onInvalid,
}: Props) {
  const suppressClick = useRef(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const day = itinerary.days[dayIndex]
  const startHome = homeStart(itinerary, dayIndex)
  const endHome = homeEnd(itinerary, dayIndex)
  const rental = isRentalDay(itinerary, dayIndex)
  const bounds = dayBounds(itinerary, dayIndex)

  const pointAt = (e: { clientX: number; clientY: number }) => minuteFromPoint(svgRef.current!.getBoundingClientRect(), e.clientX, e.clientY)

  const startDrag = (e: PointerEvent, placeId: string, mode: Mode, span: Span) => {
    // 끌 때 글자나 블록이 범위로 선택되지 않게 기본 동작을 막는다.
    e.preventDefault()
    window.getSelection()?.removeAllRanges()
    svgRef.current!.setPointerCapture(e.pointerId)
    setDrag({ placeId, wasActive: placeId === activeId, mode, pointerMinute: pointAt(e).minute, x: e.clientX, y: e.clientY, moved: false, cur: span, reason: 'ok', pushed: null })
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
    if (drag.mode === 'move') {
      const check = (start: number) => checkSpan(itinerary, dayIndex, drag.placeId, drag.placeId, start, start + cur.durationMinutes, places, orig.travelMode)
      let reason = check(cur.startMinute)
      // 이동 시간 때문에 경계에 붙은 카드(6시 등)가 막히지 않도록 끄는 쪽에서 가장 가까운 가능한 칸까지 붙여 준다.
      if (reason !== 'ok') {
        const dir = Math.sign(orig.startMinute - cur.startMinute)
        // 가장 이른 배치는 시작 시각이 10분 칸에 맞지 않을 수 있다. 칸을 모두 지나 원래 자리까지 막히면 원래 시작 시각으로 되돌려 멈추지 않게 한다.
        const found = dir === 0 ? undefined : [
          ...Array.from({ length: Math.max(0, Math.floor(Math.abs(orig.startMinute - cur.startMinute) / SNAP_MINUTES)) }, (_, i) => cur.startMinute + dir * (i + 1) * SNAP_MINUTES),
          orig.startMinute,
        ].find((s) => (s - orig.startMinute) * dir <= 0 && check(s) === 'ok')
        if (found !== undefined) {
          cur = { ...cur, startMinute: found }
          reason = 'ok'
        }
      }
      setDrag({ ...drag, moved, cur, reason, pushed: null })
    } else {
      const res = pushSpan(itinerary, dayIndex, drag.placeId, cur, places)
      setDrag({ ...drag, moved, cur, reason: res.reason, pushed: res.reason === 'ok' ? res.itinerary.days[dayIndex].placements : null })
    }
  }

  const finishDrag = () => {
    if (!drag) return
    suppressClick.current = true
    if (!drag.moved) {
      if (drag.mode === 'move') onActivate(drag.placeId)
    } else if (drag.reason === 'ok') {
      onActivate(drag.placeId)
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
    onActivate(null)
    if (p.inside) onEmptyClick(snap(p.minute) % 1440, e.clientX, e.clientY)
  }

  // 화면에 그리는 배치. 끌고 있는 블록은 끄는 위치로 바꿔서 그린다.
  const shown: Placement[] = drag && drag.moved && drag.pushed ? drag.pushed : day.placements.map((pl) => (drag && drag.moved && drag.placeId === pl.placeId ? { ...pl, ...drag.cur } : pl))
  const range = assemblyRange(shown, day.returnMode, startHome, endHome, places, rental)
  const legs = buildLegs(shown, day.returnMode, startHome, endHome, places, rental)
  const segments = travelSegments(legs)

  // 가운데 글자. 끌고 있으면 끄는 배치, 아니면 날짜와 집결 해산과 감점이다.
  let info: string[]
  if (drag?.moved) {
    const pl = shown.find((p) => p.placeId === drag.placeId)!
    const ext = extensionMinutes(pl, places)
    info = [`${requiredIds.includes(pl.placeId) ? '★ ' : ''}${places.find((x) => x.id === pl.placeId)?.name ?? ''}`, t('ui.clock.from', { time: formatMinute(pl.startMinute) }), t('ui.clock.to', { time: formatMinute(endMinute(pl)) }), isInBestHours(pl, places) ? t('ui.clock.best_bonus', { points: IN_BEST_HOURS_BONUS }) : t('ui.clock.off_penalty', { points: OUT_OF_HOURS_PENALTY }), t('ui.clock.slots', { count: slotCount(pl.durationMinutes) }), ...(ext > 0 ? [t('ui.clock.extend', { minutes: ext })] : [])]
  } else {
    info = [dayLabel, range ? t('ui.clock.assemble', { time: formatMinute(range.start) }) : t('ui.clock.no_placement'), ...(range ? [t('ui.clock.disperse', { time: formatMinute(range.end) })] : []), t('ui.clock.score', { bonus, penalty })]
  }

  // 비행기 블록과 공항 이동 블록은 구분한다. 비행기 블록은 비행기 시간이고 공항 이동 블록은 숙소와 공항 사이를 오가는 시간이다.
  // 첫날은 0시부터 도착 시각까지가 비행기이고 도착부터 숙소 출발 가능 시각까지가 공항 이동이다.
  // 마지막날은 숙소 출발 시각부터 공항 이동이고 공항 도착부터 하루 끝까지가 비행기이다. 도착과 출발 시각에는 시간 라벨을 붙인다.
  const ticket = ticketOf(itinerary)
  const transfer = bounds.transferMinutes ?? 0
  const planes: { key: string; kind: 'plane' | 'transfer'; from: number; to: number; label: string }[] = []
  const stamps: { key: string; minute: number; label: string }[] = []
  if (bounds.arrivalEnd !== null) {
    planes.push({ key: 'arrival', kind: 'plane', from: 0, to: ticket.arrivalMinute, label: t('ui.clock.plane_arrival', { time: clock(ticket.arrivalMinute) }) })
    planes.push({ key: 'arrival-transfer', kind: 'transfer', from: ticket.arrivalMinute, to: bounds.arrivalEnd, label: t('ui.clock.airport_to_lodging', { minutes: transfer }) })
    stamps.push({ key: 'arrival', minute: ticket.arrivalMinute, label: t('ui.clock.stamp_arrival', { time: clock(ticket.arrivalMinute) }) })
  }
  if (bounds.departureStart !== null) {
    planes.push({ key: 'departure-transfer', kind: 'transfer', from: bounds.departureStart, to: bounds.departureStart + transfer, label: t('ui.clock.lodging_to_airport', { minutes: transfer }) })
    planes.push({ key: 'departure', kind: 'plane', from: bounds.departureStart + transfer, to: 1440, label: t('ui.clock.plane_departure', { time: clock(ticket.departureMinute) }) })
    stamps.push({ key: 'departure', minute: ticket.departureMinute, label: t('ui.clock.stamp_departure', { time: clock(ticket.departureMinute) }) })
  }

  return (
    <svg
      ref={svgRef}
      className="clock"
      viewBox={`0 0 ${C * 2} ${C * 2}`}
      role="img"
      aria-label={t('ui.clock.aria')}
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
      {range && <path d={arc(R_DAY, range.start, range.end)} className="clock-day" />}
      {Array.from({ length: 24 }, (_, h) => {
        const [x1, y1] = pt(R_FACE, toDeg(h * 60))
        const [x2, y2] = pt(h % 2 === 0 ? R_FACE - 9 : R_FACE - 5, toDeg(h * 60))
        return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} className="clock-tick" />
      })}
      {Array.from({ length: 12 }, (_, i) => i * 2).map((h) => {
        const [x, y] = pt(R_LABEL, toDeg(h * 60))
        return <text key={h} x={x} y={y} className="clock-hour" textAnchor="middle" dominantBaseline="middle">{t('ui.clock.hour', { hour: h })}</text>
      })}
      {(() => {
        const focus = shown.find((pl) => pl.placeId === (drag?.moved ? drag.placeId : activeId))
        const fp = focus && places.find((x) => x.id === focus.placeId)
        if (!fp) return null
        return <path className={`clock-best ${isInBestHours(focus, places) ? 'fit' : 'unfit'}`} d={arc(R_GUEST, fp.bestStartHour * 60, fp.bestEndHour * 60)} aria-hidden="true" />
      })()}
      {planes.map((p) => (
        <g key={p.key} className={`clock-plane ${p.kind}`} role="img" aria-label={t('ui.clock.plane_aria', { label: p.label })}>
          <path className="fill" d={arc(R_BLOCK, p.from, p.to)} />
          {p.kind === 'plane' && <path d={arc(R_BLOCK, p.from, p.to)} fill="url(#hatch-plane)" className="hatch" />}
        </g>
      ))}
      {segments.map((seg, i) => (
        <g
          key={seg.key}
          className="clock-travel"
          role="button"
          aria-label={t('ui.clock.leg_aria', { from: legs[i].fromPlace.name, to: legs[i].toPlace.name, mode: modeById(seg.mode).name, minutes: seg.minutes })}
          onClick={(e) => { e.stopPropagation(); onLegClick(seg.key) }}
        >
          <path className="hit" d={arc(HIT_RADII, seg.from - HIT_PAD_MINUTES, seg.to + HIT_PAD_MINUTES)} />
          <path d={arc(R_BLOCK, seg.from, seg.to)} />
        </g>
      ))}
      {shown.map((pl) => {
        const p = places.find((x) => x.id === pl.placeId)
        if (!p) return null
        const end = endMinute(pl)
        const dragging = drag?.moved && drag.placeId === pl.placeId
        const active = pl.placeId === activeId
        const cls = dragging && drag.reason !== 'ok' ? 'bad' : isInBestHours(pl, places) ? '' : 'off'
        const ext = extensionMinutes(pl, places)
        const origin = day.placements.find((o) => o.placeId === pl.placeId)!
        const [sx, sy] = pt(KNOB_R_START, toDeg(pl.startMinute))
        const [ex, ey] = pt(KNOB_R_END, toDeg(end))
        return (
          <g
            key={pl.placeId}
            className={`clock-block tone-${zoneTone(p.zoneId)} ${cls} ${dragging ? 'dragging' : ''} ${active ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            aria-label={`${requiredIds.includes(p.id) ? t('ui.clock.block_required') : ''}${t('ui.clock.block_aria', { name: p.name, start: formatMinute(pl.startMinute), end: formatMinute(end) })}${ext > 0 ? t('ui.clock.block_extend', { minutes: ext }) : ''}${cls === 'off' ? t('ui.clock.block_off') : ''}${t('ui.clock.block_help')}`}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(pl.placeId) } }}
            onPointerDown={(e) => startDrag(e, pl.placeId, 'move', { startMinute: origin.startMinute, durationMinutes: origin.durationMinutes })}
          >
            <path className="fill" d={arc(R_BLOCK, pl.startMinute, end)} />
            {cls !== '' && <path className="hatch" d={arc(R_BLOCK, pl.startMinute, end)} fill={cls === 'off' ? 'url(#hatch-off)' : 'url(#hatch-bad)'} />}
            {active && (
              <>
                <g className="clock-knob" onPointerDown={(e) => { e.stopPropagation(); startDrag(e, pl.placeId, 'start', origin) }}>
                  <circle cx={sx} cy={sy} r={KNOB_HIT} className="hit" />
                  <circle cx={sx} cy={sy} r={KNOB_SIZE} />
                </g>
                <g className="clock-knob" onPointerDown={(e) => { e.stopPropagation(); startDrag(e, pl.placeId, 'end', origin) }}>
                  <circle cx={ex} cy={ey} r={KNOB_HIT} className="hit" />
                  <circle cx={ex} cy={ey} r={KNOB_SIZE} />
                </g>
              </>
            )}
          </g>
        )
      })}
      {/* 블록 이름은 모든 블록과 손잡이보다 위층에 그려서 손잡이에 가려지지 않게 한다. */}
      {shown.map((pl) => {
        const p = places.find((x) => x.id === pl.placeId)
        if (!p) return null
        const { x, y, rot } = radialLabel(pl.startMinute, endMinute(pl))
        return <text key={`name-${pl.placeId}`} className="clock-name" x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle" aria-hidden="true">{requiredIds.includes(p.id) ? '★ ' : ''}{p.name}</text>
      })}
      {planes.map((p) => {
        const { x, y, rot } = radialLabel(p.from, p.to)
        return <text key={`plane-${p.key}`} className="clock-plane-label" x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle" aria-hidden="true">{p.kind === 'plane' ? '✈ ' : '🚐 '}{p.label}</text>
      })}
      {stamps.map((st) => {
        const [x1, y1] = pt(R_BLOCK[0] - 4, toDeg(st.minute))
        const [x2, y2] = pt(R_BLOCK[1] + 4, toDeg(st.minute))
        const [tx, ty] = pt(R_BLOCK[0] - 16, toDeg(st.minute))
        return (
          <g key={`stamp-${st.key}`} className="clock-stamp" aria-hidden="true">
            <line x1={x1} y1={y1} x2={x2} y2={y2} />
            <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle">{st.label}</text>
          </g>
        )
      })}
      {segments.map((seg) => {
        const { x, y, rot } = radialLabel(seg.from, seg.to)
        return (
          <text key={`label-${seg.key}`} className="clock-travel-label" onClick={(e) => { e.stopPropagation(); onLegClick(seg.key) }} x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle">
            {t('ui.clock.travel_label', { mode: modeById(seg.mode).name, minutes: seg.minutes })}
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
