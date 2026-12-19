import { useEffect, useRef, useState } from 'react'
import { endMinute, formatMinute, isInBestHours, sortedPlacements, SLOT_MINUTES } from './game/itinerary'
import type { DayBounds, Leg, Placement } from './game/itinerary'
import type { Place } from './data/types'
import { DAY_BANDS, bestHoursText } from './data/dayParts'
import { modeIcons } from './ui/transportIcons'
import { pickableModes, RENTAL_MODE, modeById } from './data/transport'
import { t } from './strings'

// 이 거리 이상 움직이면 탭이 아니라 끌기로 본다.
const DRAG_TOLERANCE = 8

// 끌고 있는 카드가 스크롤 영역 위아래 끝에서 이 거리 안에 들어오면 화면이 스크롤된다.
const EDGE_ZONE = 72
const EDGE_SPEED = 14

const shortName = (name: string) => name.replace(/^미항 /, '')

interface Props {
  placements: Placement[]
  // 시간표에 아직 놓지 않은 후보 장소 id이다.
  candidates: string[]
  places: Place[]
  legs: Leg[]
  bounds: DayBounds
  arrivalMinute: number | null
  requiredIds: string[]
  activeId: string | null
  rental: boolean
  checkIn: { name: string; time: number; early: boolean; options: number[] } | null
  onCheckIn: (minute: number) => void
  onSelect: (placeId: string | null) => void
  // 카드를 시간대에 놓는다. 시작 시각은 화면 밖에서 정한다.
  onDrop: (placeId: string, band: { from: number; to: number }) => void
  onSpan: (placeId: string, span: { startMinute: number; durationMinutes: number }) => void
  onMode: (legKey: string, modeId: string) => void
  onRental: () => void
  onUnplace: (placeId: string) => void
}

export default function DayTimeline({ placements, candidates, places, legs, bounds, arrivalMinute, requiredIds, activeId, rental, checkIn, onCheckIn, onSelect, onDrop, onSpan, onMode, onRental, onUnplace }: Props) {
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null)
  const origin = useRef<{ x: number; y: number; id: string; moved: boolean } | null>(null)
  const pointer = useRef({ x: 0, y: 0 })
  // 카드를 끄는 동안 화면 위아래 끝에 닿으면 스크롤 영역을 움직인다. 가까울수록 빠르다.
  const dragging = drag !== null
  useEffect(() => {
    if (!dragging) return
    const scroller = document.querySelector<HTMLElement>('.planner-body')
    if (!scroller) return
    let raf = 0
    const step = () => {
      const r = scroller.getBoundingClientRect()
      const y = pointer.current.y
      const top = Math.max(r.top, 0)
      const bottom = Math.min(r.bottom, window.innerHeight)
      if (y < top + EDGE_ZONE) scroller.scrollTop -= EDGE_SPEED * Math.min(1, (top + EDGE_ZONE - y) / EDGE_ZONE)
      else if (y > bottom - EDGE_ZONE) scroller.scrollTop += EDGE_SPEED * Math.min(1, (y - (bottom - EDGE_ZONE)) / EDGE_ZONE)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [dragging])
  const placed = sortedPlacements({ placements })
  const placeOf = (id: string) => places.find((p) => p.id === id)
  const activePlaced = placements.find((pl) => pl.placeId === activeId) ?? null

  const bandEnabled = (b: { from: number; to: number }) => b.to * 60 > bounds.from && b.from * 60 < bounds.to

  const bandAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-band]')
    if (!el || el.dataset.enabled !== 'true') return null
    const idx = Number(el.dataset.band)
    const b = DAY_BANDS[idx]
    return { from: b.from * 60, to: b.to * 60 }
  }

  const onDown = (e: React.PointerEvent<HTMLElement>, id: string) => {
    origin.current = { x: e.clientX, y: e.clientY, id, moved: false }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* 포인터가 이미 끝난 경우이다 */ }
  }
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const o = origin.current
    if (!o) return
    if (!o.moved && Math.hypot(e.clientX - o.x, e.clientY - o.y) > DRAG_TOLERANCE) o.moved = true
    pointer.current = { x: e.clientX, y: e.clientY }
    if (o.moved) setDrag({ id: o.id, x: e.clientX, y: e.clientY })
  }
  const onUp = (e: React.PointerEvent<HTMLElement>) => {
    const o = origin.current
    origin.current = null
    setDrag(null)
    if (!o) return
    if (!o.moved) return onSelect(o.id === activeId ? null : o.id)
    // 배치 후보 칸에 놓으면 시간표에서 빼 후보로 돌려보낸다.
    if (placements.some((pl) => pl.placeId === o.id) && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-tray]')) return onUnplace(o.id)
    const band = bandAt(e.clientX, e.clientY)
    if (band) onDrop(o.id, band)
  }

  const card = (id: string, pl?: Placement) => {
    const p = placeOf(id)
    if (!p) return null
    const fit = pl ? isInBestHours(pl, places) : null
    // 다음 장소까지의 이동이다. 마지막 장소는 숙소로 돌아가는 이동이다.
    const next = pl ? legs.find((l) => l.from?.placeId === id) : undefined
    const nextMode = next ? modeById(rental ? RENTAL_MODE : next.mode) : null
    return (
      <div
        key={id}
        role="button"
        tabIndex={0}
        data-card={id}
        className={`tl-card ${pl ? 'placed' : 'candidate'} ${id === activeId ? 'active' : ''} ${drag?.id === id ? 'lifted' : ''}`}
        aria-pressed={id === activeId}
        aria-label={pl ? t('ui.planner.tl_card_placed_aria', { name: p.name, start: formatMinute(pl.startMinute), end: formatMinute(endMinute(pl)) }) : t('ui.planner.tl_card_aria', { name: p.name })}
        onPointerDown={(e) => onDown(e, id)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => { origin.current = null; setDrag(null) }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id === activeId ? null : id) } }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="tl-card-main">
        <strong>{requiredIds.includes(id) && <span className="star">★ </span>}{shortName(p.name)}</strong>
        {pl ? (
          <span className="tl-time">
            {formatMinute(pl.startMinute)} ~ {formatMinute(endMinute(pl))}
            <span className={fit ? 'fit' : 'unfit'} role="img" aria-label={fit ? t('ui.planner.table_fit_label') : t('ui.planner.table_unfit_label')}>{fit ? t('ui.planner.table_fit') : t('ui.planner.table_unfit')}</span>
          </span>
        ) : (
          <span className="tl-time">{bestHoursText(p.bestStartHour, p.bestEndHour)}</span>
        )}
        </div>
        {next && nextMode && (
          <div className="tl-next" aria-label={t('ui.planner.tl_next_aria', { minutes: next.minutes, mode: nextMode.name })}>
            <span className="tl-next-min">{t('ui.planner.tl_next_minutes', { minutes: next.minutes })}</span>
            <img src={modeIcons[nextMode.id]} alt="" title={nextMode.name} />
          </div>
        )}
        {pl && id === activeId && (
          <button type="button" className="tl-card-x" aria-label={t('ui.planner.tl_unplace_aria', { name: p.name })} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onUnplace(id) }}>×</button>
        )}
      </div>
    )
  }

  const activePlace = activeId ? placeOf(activeId) : null
  const activeLeg = activeId ? legs.find((l) => l.to?.placeId === activeId) : undefined
  const armed = !!activeId && !activePlaced

  const detail = activePlace && activePlaced && (
    <section className="tl-detail" aria-label={t('ui.planner.tl_detail_aria', { name: activePlace.name })}>
      <h3>{activePlace.name}</h3>
      <div className="tl-row">
        <span className="field-title">{t('ui.planner.tl_stay')}</span>
        <button type="button" className="ghost small" aria-label={t('ui.planner.table_shorter', { name: activePlace.name })} disabled={activePlaced.durationMinutes - SLOT_MINUTES < activePlace.stayMinutes} onClick={() => onSpan(activePlace.id, { startMinute: activePlaced.startMinute, durationMinutes: activePlaced.durationMinutes - SLOT_MINUTES })}>-</button>
        <span className="slots">{t('ui.planner.table_minutes', { minutes: activePlaced.durationMinutes })}</span>
        <button type="button" className="ghost small" aria-label={t('ui.planner.table_longer', { name: activePlace.name })} disabled={activePlaced.durationMinutes + SLOT_MINUTES > activePlace.maxStayMinutes} onClick={() => onSpan(activePlace.id, { startMinute: activePlaced.startMinute, durationMinutes: activePlaced.durationMinutes + SLOT_MINUTES })}>+</button>
      </div>
      {activeLeg && (
        <div className="tl-row">
          <span className="field-title">{t('ui.planner.tl_mode')}</span>
          <div className="mode-icons" role="radiogroup" aria-label={t('ui.planner.table_mode_aria', { name: activePlace.name })}>
            {pickableModes.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={!rental && activeLeg.mode === m.id} aria-label={m.name} title={m.name} disabled={rental} className={`mode-icon ${!rental && activeLeg.mode === m.id ? 'on' : ''}`} onClick={() => onMode(activeLeg.key, m.id)}>
                <img src={modeIcons[m.id]} alt="" /><span>{m.name}</span>
              </button>
            ))}
            <button type="button" role="radio" aria-checked={rental} aria-label={modeById(RENTAL_MODE).name} title={modeById(RENTAL_MODE).name} className={`mode-icon ${rental ? 'on' : ''}`} onClick={onRental}>
              <img src={modeIcons[RENTAL_MODE]} alt="" /><span>{modeById(RENTAL_MODE).name}</span>
            </button>
          </div>
          <span className="to">{t('ui.planner.table_leg_minutes', { minutes: activeLeg.minutes })}</span>
        </div>
      )}
      {rental && <p className="field-note">{t('ui.planner.tl_rental_locked')}</p>}
      <button type="button" className="ghost small" onClick={() => onUnplace(activePlace.id)}>{t('ui.planner.tl_unplace')}</button>
    </section>
  )

  return (
    <div className={`timeline ${drag ? 'dragging' : ''}`}>
      <section className="tl-tray" data-tray="true" aria-label={t('ui.planner.tl_tray')}>
        <h3>{t('ui.planner.tl_tray')}</h3>
        <div className="tl-tray-cards">
          {candidates.length === 0 ? <p className="chip-empty">{t('ui.planner.tl_tray_empty')}</p> : candidates.map((id) => card(id))}
        </div>
        {armed && <p className="map-hint">{t('ui.planner.tl_armed', { name: placeOf(activeId!)?.name ?? '' })}</p>}
      </section>
      {arrivalMinute !== null && (
        <div className="tl-fixed" aria-label={t('ui.proposal.row_arrival')}>
          <strong>{formatMinute(arrivalMinute)}</strong> {t('ui.proposal.row_arrival')}
        </div>
      )}
      <div className="tl-axis">
        {DAY_BANDS.map((b, i) => {
          const enabled = bandEnabled(b)
          const from = b.from * 60
          const to = b.to * 60
          const inBand = placed.filter((pl) => pl.startMinute >= from && pl.startMinute < to)
          const checkInHere = checkIn && checkIn.time >= from && checkIn.time < to
          return (
            <section
              key={b.key}
              data-band={i}
              data-enabled={enabled}
              className={`tl-band ${enabled ? '' : 'off'} ${armed && enabled ? 'target' : ''}`}
              aria-label={t('ui.planner.tl_band_aria', { name: t(b.key), from: formatMinute(from), to: formatMinute(to) })}
              onClick={() => { if (armed && enabled) onDrop(activeId!, { from, to }) }}
            >
              <header>
                <strong>{t(b.key)}</strong>
                <span>{formatMinute(from)} ~ {formatMinute(to)}</span>
              </header>
              {!enabled && <p className="field-note">{t('ui.planner.tl_band_off')}</p>}
              {inBand.map((pl) => card(pl.placeId, pl))}
              {checkInHere && checkIn && (
                <div className="tl-checkin">
                  <span>{t('ui.planner.checkin_row', { name: checkIn.name })}{checkIn.early && <span className="best-hours">{t('ui.planner.checkin_row_early')}</span>}</span>
                  <select aria-label={t('ui.planner.checkin_time_aria', { name: checkIn.name })} value={checkIn.time} onChange={(e) => onCheckIn(Number(e.target.value))}>
                    {checkIn.options.map((m) => <option key={m} value={m}>{formatMinute(m)}</option>)}
                  </select>
                </div>
              )}
            </section>
          )
        })}
      </div>
      {detail}
      {drag && placeOf(drag.id) && <div className="tl-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{shortName(placeOf(drag.id)!.name)}</div>}
    </div>
  )
}
