import { useEffect, useRef, useState } from 'react'
import { endMinute, formatMinute, isInBestHours, slotCount, sortedPlacements, SNAP_MINUTES, SLOT_MINUTES } from './game/itinerary'
import type { DayBounds, Leg, Placement } from './game/itinerary'
import type { Place } from './data/types'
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
  onSelect: (placeId: string | null) => void
  onSpan: (placeId: string, span: { startMinute: number; durationMinutes: number }) => void
  onReorder: (orderIds: string[]) => void
}

export default function DayTable({ placements, places, legs, bounds, requiredIds, activeId, modeButton, onSelect, onSpan, onReorder }: Props) {
  const sorted = sortedPlacements({ placements })
  const sortedIds = sorted.map((pl) => pl.placeId)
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

  const startOptions = (pl: Placement) => {
    const out: number[] = []
    const from = Math.ceil(bounds.from / SNAP_MINUTES) * SNAP_MINUTES
    for (let m = from; m + pl.durationMinutes <= bounds.to; m += SNAP_MINUTES) out.push(m)
    if (!out.includes(pl.startMinute)) out.push(pl.startMinute)
    return out.sort((a, b) => a - b)
  }

  if (sorted.length === 0) return <p className="chip-empty">{t('ui.planner.no_places')}</p>

  return (
    <div className={`day-table-wrap ${dragId ? 'dragging' : ''}`}>
      <table className="day-table">
        <thead>
          <tr>
            <th>{t('ui.planner.table_no')}</th>
            <th>{t('ui.planner.table_place')}</th>
            <th>{t('ui.planner.table_start')}</th>
            <th>{t('ui.planner.table_stay')}</th>
            <th>{t('ui.planner.table_move')}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((id, i) => {
            const pl = byId.get(id)
            const p = places.find((x) => x.id === id)
            if (!pl || !p) return null
            const leg = legs.find((l) => l.to?.placeId === id)
            const fit = isInBestHours(pl, places)
            const min = p.stayMinutes
            const max = p.maxStayMinutes
            return (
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
                <td className="no">{i + 1}</td>
                <td className="name">
                  {requiredIds.includes(id) && <span className="star">★ </span>}{shortName(p.name)}
                  <span className={fit ? 'fit' : 'unfit'}>{fit ? t('ui.planner.table_fit') : t('ui.planner.table_unfit')}</span>
                </td>
                <td>
                  <select aria-label={t('ui.planner.table_start_aria', { name: p.name })} value={pl.startMinute} onChange={(e) => onSpan(id, { startMinute: Number(e.target.value), durationMinutes: pl.durationMinutes })}>
                    {startOptions(pl).map((m) => <option key={m} value={m}>{formatMinute(m)}</option>)}
                  </select>
                  <span className="to"> ~ {formatMinute(endMinute(pl))}</span>
                </td>
                <td>
                  <button type="button" className="ghost small" aria-label={t('ui.planner.table_shorter', { name: p.name })} disabled={pl.durationMinutes - SLOT_MINUTES < min} onClick={() => onSpan(id, { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes - SLOT_MINUTES })}>-</button>
                  <span className="slots">{t('ui.planner.table_slots', { slots: slotCount(pl.durationMinutes) })}</span>
                  <button type="button" className="ghost small" aria-label={t('ui.planner.table_longer', { name: p.name })} disabled={pl.durationMinutes + SLOT_MINUTES > max} onClick={() => onSpan(id, { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes + SLOT_MINUTES })}>+</button>
                </td>
                <td>{leg ? modeButton(leg) : null}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
