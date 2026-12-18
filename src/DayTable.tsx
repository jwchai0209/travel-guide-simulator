import { useEffect, useRef, useState } from 'react'
import { endMinute, formatMinute, isInBestHours, sortedPlacements, SNAP_MINUTES, SLOT_MINUTES } from './game/itinerary'
import type { DayBounds, Leg, Placement } from './game/itinerary'
import type { Place } from './data/types'
import { bestHoursText } from './data/dayParts'
import { t } from './strings'

// 이 시간 이상 누르고 있으면 카드를 옮길 수 있다.
export const LONG_PRESS_MS = 500
// 누르는 동안 이만큼 움직이면 스크롤로 보고 꾹 누르기를 취소한다.
const MOVE_TOLERANCE = 8

const shortName = (name: string) => name.replace(/^미항 /, '')

interface Props {
  placements: Placement[]
  places: Place[]
  legs: Leg[]
  bounds: DayBounds
  requiredIds: string[]
  activeId: string | null
  modeButton: (leg: Leg) => React.ReactNode
  // 이동 수단 드롭다운 항목과 선택 처리이다. modeFixed이면 렌터카처럼 바꿀 수 없어 modeButton의 표시를 쓴다.
  modeOptions: { id: string; name: string }[]
  modeFixed: boolean
  onMode: (legKey: string, modeId: string) => void
  // 새 숙소에 들어가는 날 시간 순서에 맞게 끼어드는 체크인 항목이다. 시간은 고를 수 있다.
  checkIn: { name: string; time: number; early: boolean; options: number[] } | null
  onCheckIn: (minute: number) => void
  onSelect: (placeId: string | null) => void
  onSpan: (placeId: string, span: { startMinute: number; durationMinutes: number }) => void
  onReorder: (orderIds: string[]) => void
}

export default function DayTable({ placements, places, legs, bounds, requiredIds, activeId, modeButton, modeOptions, modeFixed, onMode, checkIn, onCheckIn, onSelect, onSpan, onReorder }: Props) {
  const sorted = sortedPlacements({ placements })
  const sortedIds = sorted.map((pl) => pl.placeId)
  // 이동 아이콘을 눌러 순서를 바꾸는 중인 장소이다.
  const [moveId, setMoveId] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [order, setOrder] = useState<string[]>(sortedIds)
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const orderRef = useRef<string[]>(sortedIds)
  const dragRef = useRef<string | null>(null)
  const dragged = useRef(false)

  const shown = dragId ? order : sortedIds
  const byId = new Map(placements.map((pl) => [pl.placeId, pl]))

  const clearTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
  }

  // 카드를 옮기는 동안에는 화면이 스크롤되지 않게 막는다.
  useEffect(() => {
    if (!dragId) return
    const stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault() }
    document.addEventListener('touchmove', stop, { passive: false })
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('touchmove', stop)
      document.body.style.overflow = prev
    }
  }, [dragId])

  useEffect(() => clearTimer, [])

  const finish = (commit: boolean) => {
    clearTimer()
    origin.current = null
    const id = dragRef.current
    dragRef.current = null
    if (id) dragged.current = true
    setDragId(null)
    if (id && commit && orderRef.current.join() !== sortedIds.join()) onReorder(orderRef.current)
  }

  const onDown = (e: React.PointerEvent<HTMLTableRowElement>, id: string) => {
    if ((e.target as HTMLElement).closest('button, select, input')) return
    origin.current = { x: e.clientX, y: e.clientY }
    const target = e.currentTarget
    const pointerId = e.pointerId
    clearTimer()
    timer.current = window.setTimeout(() => {
      timer.current = null
      orderRef.current = sortedIds
      dragRef.current = id
      setOrder(sortedIds)
      setDragId(id)
      try { target.setPointerCapture(pointerId) } catch { /* 포인터가 이미 끝난 경우이다 */ }
    }, LONG_PRESS_MS)
  }

  const onMove = (e: React.PointerEvent<HTMLTableRowElement>) => {
    if (!dragRef.current) {
      const o = origin.current
      if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) > MOVE_TOLERANCE) clearTimer()
      return
    }
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-pid]')
    const over = row?.dataset.pid
    if (!over || over === dragRef.current) return
    const next = orderRef.current.filter((x) => x !== dragRef.current)
    next.splice(orderRef.current.indexOf(over), 0, dragRef.current)
    orderRef.current = next
    setOrder(next)
  }

  // 위나 아래로 한 칸 옮긴다.
  const shift = (id: string, by: -1 | 1) => {
    const at = sortedIds.indexOf(id)
    const to = at + by
    if (to < 0 || to >= sortedIds.length) return
    const next = [...sortedIds]
    next.splice(at, 1)
    next.splice(to, 0, id)
    onReorder(next)
  }

  const startOptions = (pl: Placement) => {
    const out: number[] = []
    const from = Math.ceil(bounds.from / SNAP_MINUTES) * SNAP_MINUTES
    for (let m = from; m + pl.durationMinutes <= bounds.to; m += SNAP_MINUTES) out.push(m)
    if (!out.includes(pl.startMinute)) out.push(pl.startMinute)
    return out.sort((a, b) => a - b)
  }

  // 체크인 항목이 들어갈 자리이다. 시작 시각이 체크인 시각보다 이른 장소 수만큼 뒤에 둔다.
  const checkInAt = checkIn ? sortedIds.filter((id) => (byId.get(id)?.startMinute ?? 0) <= checkIn.time).length : 0
  const checkInRow = (no: number) => checkIn && (
    <tr key="checkin" className="checkin-row">
      <td className="no">{no}</td>
      <td />
      <td className="name">{t('ui.planner.checkin_row', { name: checkIn.name })}{checkIn.early && <span className="best-hours">{t('ui.planner.checkin_row_early')}</span>}</td>
      <td colSpan={3}>
        <select aria-label={t('ui.planner.checkin_time_aria', { name: checkIn.name })} value={checkIn.time} onChange={(e) => onCheckIn(Number(e.target.value))}>
          {checkIn.options.map((m) => <option key={m} value={m}>{formatMinute(m)}</option>)}
        </select>
      </td>
    </tr>
  )


  if (sorted.length === 0 && !checkIn) return <p className="chip-empty">{t('ui.planner.no_places')}</p>

  return (
    <div className={`day-table-wrap ${dragId ? 'dragging' : ''}`}>
      <table className="day-table">
        <thead>
          <tr>
            <th>{t('ui.planner.table_no')}</th>
            <th className="move-col">{t('ui.planner.table_reorder')}</th>
            <th>{t('ui.planner.table_place')}</th>
            <th>{t('ui.planner.table_start')}</th>
            <th>{t('ui.planner.table_stay')}</th>
            <th>{t('ui.planner.table_move')}</th>
          </tr>
        </thead>
        <tbody>
          {shown.flatMap((id, i) => {
            const rows: React.ReactNode[] = []
            if (checkIn && i === checkInAt) rows.push(checkInRow(i + 1))
            const no = i + 1 + (checkIn && i >= checkInAt ? 1 : 0)
            const pl = byId.get(id)
            const p = places.find((x) => x.id === id)
            if (!pl || !p) return rows
            const leg = legs.find((l) => l.to?.placeId === id)
            const fit = isInBestHours(pl, places)
            const min = p.stayMinutes
            const max = p.maxStayMinutes
            rows.push(
              <tr
                key={id}
                data-pid={id}
                className={`${id === activeId ? 'active' : ''} ${id === dragId ? 'lifted' : ''}`}
                onPointerDown={(e) => onDown(e, id)}
                onPointerMove={onMove}
                onPointerUp={() => finish(true)}
                onPointerCancel={() => finish(false)}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => { if (dragged.current) { dragged.current = false; return } onSelect(id === activeId ? null : id) }}
              >
                <td className="no">{no}</td>
                <td className="move-col">
                  <button type="button" className={`ghost small move-btn ${moveId === id ? 'on' : ''}`} aria-pressed={moveId === id} aria-label={t('ui.planner.table_reorder_aria', { name: p.name })} onClick={() => setMoveId(moveId === id ? null : id)}>↕</button>
                  {moveId === id && (
                    <span className="move-arrows">
                      <button type="button" className="ghost small" aria-label={t('ui.planner.table_up', { name: p.name })} disabled={i === 0} onClick={() => shift(id, -1)}>▲</button>
                      <button type="button" className="ghost small" aria-label={t('ui.planner.table_down', { name: p.name })} disabled={i === shown.length - 1} onClick={() => shift(id, 1)}>▼</button>
                    </span>
                  )}
                </td>
                <td className="name">
                  {requiredIds.includes(id) && <span className="star">★ </span>}{shortName(p.name)}
                  <span className={fit ? 'fit' : 'unfit'} role="img" aria-label={fit ? t('ui.planner.table_fit_label') : t('ui.planner.table_unfit_label')}>{fit ? t('ui.planner.table_fit') : t('ui.planner.table_unfit')}</span>
                  <span className="best-hours">{bestHoursText(p.bestStartHour, p.bestEndHour)}</span>
                </td>
                <td>
                  <select aria-label={t('ui.planner.table_start_aria', { name: p.name })} value={pl.startMinute} onChange={(e) => onSpan(id, { startMinute: Number(e.target.value), durationMinutes: pl.durationMinutes })}>
                    {startOptions(pl).map((m) => <option key={m} value={m}>{formatMinute(m)}</option>)}
                  </select>
                  <span className="to"> ~ {formatMinute(endMinute(pl))}</span>
                </td>
                <td>
                  <button type="button" className="ghost small" aria-label={t('ui.planner.table_shorter', { name: p.name })} disabled={pl.durationMinutes - SLOT_MINUTES < min} onClick={() => onSpan(id, { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes - SLOT_MINUTES })}>-</button>
                  <span className="slots">{t('ui.planner.table_minutes', { minutes: pl.durationMinutes })}</span>
                  <button type="button" className="ghost small" aria-label={t('ui.planner.table_longer', { name: p.name })} disabled={pl.durationMinutes + SLOT_MINUTES > max} onClick={() => onSpan(id, { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes + SLOT_MINUTES })}>+</button>
                </td>
                <td>
                  {leg && (modeFixed ? modeButton(leg) : (
                    <select aria-label={t('ui.planner.table_mode_aria', { name: p.name })} value={leg.mode} onChange={(e) => onMode(leg.key, e.target.value)}>
                      {modeOptions.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  ))}
                  {leg && !modeFixed && <span className="to"> {t('ui.planner.table_leg_minutes', { minutes: leg.minutes })}</span>}
                </td>
              </tr>,
            )
            if (checkIn && i === shown.length - 1 && checkInAt >= shown.length) rows.push(checkInRow(no + 1))
            return rows
          })}
          {shown.length === 0 && checkIn && checkInRow(1)}
        </tbody>
      </table>
    </div>
  )
}
